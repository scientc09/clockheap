// Rooms over the internet. Browsers talk to each other directly (WebRTC); the free public PeerJS service only introduces them.
// The host runs the real game. Everybody else sends key presses, predicts, and corrects from the host's snapshots.
import { ROUTES } from './relay.js';
import { DT, MAX, MAX_AGE, Sim, freshPlayer, parseRoom } from './sim.js';
import { LEVELS, forGroup, isMix, levelOf, mixOf } from './levels.js';
import { AWARDS, Tally } from './awards.js';
import { HATS } from './hats.js';

export const VERSION = 5, TOYS = 16, MAX_PICS = 24;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O: easy to read out loud
export const REST = 9000; // how long the results stay before the next level starts by itself
export const COUNT = 1500; // three, two, one after a pause
const PREFIX = 'clockheap-v1-';
export const cleanCode = text => String(text || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join('');
const token = localStorage.token ||= crypto.randomUUID();
const round = (_, v) => typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v;
const idle = () => Array.from({ length: MAX }, () => ({ move: 0, jump: false, age: 0 }));
const isPicture = d => typeof d === 'string' && d.length < 200000 && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(d);

export const FIRST = [15, 7, 6, 8, 11, 12, 14, 9, 13, 4]; // who you are until you choose: no two alike
// Toys travel as short lists; empty seats as 0
const BLANK = freshPlayer(), KEYS = Object.keys(BLANK);
const pack = s => ({ ...s, players: s.players.map(p => p.roster || p.present ? KEYS.map(k => p[k]) : 0) });
const unpack = s => ({ ...s, players: s.players.map(p => p ? Object.fromEntries(KEYS.map((k, i) => [k, p[i]])) : { ...BLANK }) });

export class Game {
	constructor({ changed, problem }) {
		this.changed = changed; this.problem = problem;
		this.seats = Array.from({ length: MAX }, () => ({ taken: false, here: false, ready: false, skin: 0, hat: 0, deaths: 0 }));
		this.streak = 0; // levels cleared since anybody last died
		this.deaths = 0; this.deathsOf = new Map(); // since the room opened; by person, so somebody who comes back keeps their number
		this.awards = []; this.tally = new Tally();
		this.phase = 'off'; this.seat = -1; this.room = 0; this.code = ''; this.host = false;
		this.pics = new Map(); // id -> { name, data }: characters people in this room brought along
		this.size = 2; const first = forGroup(0, 2); this.tip = first.tip; this.acts = first.acts; this.sim = new Sim(parseRoom(first.text));
		this.party = 2; this.menu = { chapter: -1, likes: {} }; // how many are expected; what the picture menu shows and who likes what (seat -> card)
		this.guests = []; this.pending = []; this.seq = 0; this.time = 0; this.clearedAt = 0;
		this.paused = -1; this.resumeAt = 0; // who stopped the clock, and when it starts again
		this.stats = { fixes: 0, sum: 0, most: 0 };
		this.lag = 0; this.loss = 0; // for tests
		this.from = this.sim.s.players.map(p => ({ x: p.x, y: p.y })); this.off = this.from.map(() => ({ x: 0, y: 0 })); this.travelFrom = [];
	}
	// Every level has its own version for every number of friends
	load(room, size) { const l = forGroup(room, size); this.room = room; this.size = size; this.tip = l.tip; this.acts = l.acts; this.sim = new Sim(parseRoom(l.text), this.sim.s.attempt); }
	here() { return Math.max(2, this.seats.filter(s => s.here).length); }

	// ---- Meeting up
	openPeer(id) {
		return new Promise((done, fail) => {
			if (!window.Peer) { fail(Error('Could not load the online part of the game. Check the internet connection and reload.')); return; }
			const peer = new Peer(id, { config: { iceServers: ROUTES } });
			// The introduction service sometimes does not answer: give up quickly so the caller can try again
			const timer = setTimeout(() => { peer.destroy(); fail(Object.assign(Error('no answer'), { type: 'slow' })); }, 7000);
			peer.on('open', () => { clearTimeout(timer); done(peer); });
			peer.on('error', e => { clearTimeout(timer); if (!peer.open) peer.destroy(); fail(e); this.peerError?.(e); });
			peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
			this.peer = peer;
		});
	}
	async startHosting(code) {
		this.code = code || newCode();
		for (let tries = 0; ; ++tries) {
			try { await this.openPeer(PREFIX + this.code); break; }
			catch (e) {
				if (tries < 3 && ['slow', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) continue;
				if (e.type !== 'unavailable-id' || tries > 8) throw Error('Could not open a room. Check the internet connection and try again.');
				if (code && tries < 6) await new Promise(r => setTimeout(r, 1500)); // our own old room is still being let go after a reload
				else this.code = newCode();
			}
		}
		this.host = true; this.phase = 'lobby';
		this.sit(0, token);
		this.seat = 0;
		this.peer.on('connection', c => this.greet(c));
		this.changed();
	}
	async joinRoom(code) {
		this.code = code;
		for (let tries = 0; !this.peer || this.peer.destroyed; ++tries) try { await this.openPeer(); } catch { if (tries > 2) throw Error('Could not reach the online service. Check the internet connection and try again.'); }
		return new Promise((done, fail) => {
			const give = text => { clearTimeout(timer); this.peerError = null; fail(Error(text)); };
			const blocked = 'The room is there, but your two networks block each other. Try a phone hotspot or another Wi-Fi on one side.';
			const timer = setTimeout(() => give(this.link?.peerConnection?.remoteDescription ? blocked : 'No answer from that room. The host needs to have the game open.'), 20000); // an answer means the host is there and only the route is missing
			this.peerError = e => { if (e.type === 'peer-unavailable') give('There is no room with that code right now. Check the letters with your friend.'); };
			const c = this.link = this.peer.connect(PREFIX + code, { serialization: 'raw', reliable: false });
			c.on('open', () => this.send(c, { t: 'hello', v: VERSION, token }));
			c.on('data', d => this.later(() => {
				const m = this.read(d);
				if (!m || c !== this.link) return;
				if (m.t === 'no') { this.link = null; const old = /out of date/.test(m.why); if (old && m.v > VERSION) this.outdated?.(); give(old && !(m.v > VERSION) ? 'The host has an older page open. Ask them to reload it, then join again.' : m.why); this.phase = 'off'; this.changed(); return; }
				if (m.t === 'lobby') { clearTimeout(timer); this.peerError = null; done(); }
				this.fromHost(m);
			}));
			c.on('close', () => { if (c === this.link) this.lost(); });
			c.on('iceStateChanged', s => { if (s === 'failed' && c === this.link) { give(blocked); this.lost(); } });
		});
	}
	lost() {
		this.link?.close(); this.link = null;
		if (this.phase === 'off') return;
		this.phase = 'lost'; this.changed();
		const again = async (n = 0) => {
			if (this.phase !== 'lost') return;
			try { await this.joinRoom(this.code); }
			catch { n < 10 ? setTimeout(() => again(n + 1), 2500) : (this.phase = 'off', this.problem('The room is gone. The host may have closed the game.')); }
		};
		again();
	}
	leave() { this.phase = 'off'; this.link?.close(); this.peer?.destroy(); }

	send(c, m) { if (c?.open) try { c.send(JSON.stringify(m, round)); } catch { /* the close event follows */ } }
	read(d) { try { const m = JSON.parse(d); return m && typeof m === 'object' ? m : null; } catch { return null; } }
	later(f) { if (Math.random() < this.loss) setTimeout(f, this.lag * 3); else if (this.lag) setTimeout(f, this.lag); else f(); }

	// Pictures travel in small pieces, which every browser accepts
	sendPic(c, id) {
		const { name, data } = this.pics.get(id), size = 12000, n = Math.ceil(data.length / size);
		for (let i = 0; i < n; ++i) this.send(c, { t: 'pic', id, name, i, n, d: data.slice(i * size, (i + 1) * size) });
	}
	takePic(c, m) {
		if (typeof m.id !== 'string' || m.id.length > 40 || !(m.n > 0 && m.n <= 20) || !(m.i >= 0 && m.i < m.n) || typeof m.d !== 'string' || m.d.length > 12000 || this.pics.has(m.id)) return;
		const parts = (c.parts ||= {})[m.id] ||= [];
		parts[m.i] = m.d;
		if (Object.keys(c.parts).length > MAX_PICS * 2 || parts.filter(p => p !== undefined).length < m.n) return;
		delete c.parts[m.id];
		if (this.addPic(m.id, m.name, parts.join('')) && this.host) for (const g of this.guests) if (g !== c) this.sendPic(g, m.id);
	}
	addPic(id, name, data) {
		if (this.pics.has(id) || this.pics.size >= MAX_PICS || !isPicture(data)) return false;
		this.pics.set(id, { name: String(name || 'My character').slice(0, 24), data });
		this.changed();
		return true;
	}
	sharePic(id, name, data) {
		if (this.addPic(id, name, data)) for (const c of this.host ? this.guests : [this.link]) if (c) this.sendPic(c, id);
	}

	// ---- Host
	greet(c) {
		c.on('data', d => this.later(() => { const m = this.read(d); if (m) this.fromGuest(c, m); }));
		c.on('close', () => this.gone(c));
		c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') this.gone(c); });
	}
	fromGuest(c, m) {
		c.heard = performance.now();
		if (m.t === 'hello') {
			if (m.v !== VERSION) { this.send(c, { t: 'no', v: VERSION, why: 'Your page is out of date. Reload it and join again.' }); return; }
			if (this.guests.includes(c)) return;
			if (this.guests.length >= MAX - 1) { this.send(c, { t: 'no', why: 'This room is full.' }); return; }
			c.token = String(m.token).slice(0, 40); c.seat = -1; c.newest = 0;
			this.forget(c);
			this.guests.push(c);
			this.seatGuest(c);
			for (const id of this.pics.keys()) this.sendPic(c, id);
			this.share();
			return;
		}
		if (!this.guests.includes(c)) return;
		if (m.t === 'pic') this.takePic(c, m);
		if (m.t === 'skin') this.setSkin(c.seat, m.skin);
		if (m.t === 'hat') this.setHat(c.seat, m.hat);
		if (m.t === 'ready') this.setReady(c.seat, !!m.ready);
		if (m.t === 'like') this.like(m.at, c.seat);
		if (m.t === 'pause' && c.seat >= 0) this.pause(!!m.on, c.seat);
		if (m.t === 'restart' && c.seat >= 0) this.restart(false);
		if (m.t === 'say' && c.seat >= 0 && [0, 1, 2, 3].includes(m.k) && performance.now() - (c.said || 0) > 250) { c.said = performance.now(); this.spread(c.seat, m.k); }
		if (m.t === 'in' && this.phase === 'playing' && m.a === this.sim.s.attempt && m.r === this.room && Array.isArray(m.c)) for (const k of m.c.slice(0, 10)) {
			if (Array.isArray(k) && k.every(Number.isFinite) && k[0] > c.newest) { c.newest = k[0]; c.queue.push({ seq: k[0], move: Math.sign(k[1]), jump: !!k[2], stamp: k[3], act: !!k[4] }); }
		}
	}
	forget(c) { c.queue = []; c.last = { seq: 0, move: 0 }; c.filling = true; }
	seatGuest(c) {
		// A disconnected friend gets the same place back; new friends sit down between rooms
		let i = this.seats.findIndex(s => s.taken && !s.here && s.token === c.token);
		if (i < 0 && this.open()) i = this.seats.findIndex(s => !s.taken);
		if (i >= 0) { c.seat = i; this.sit(i, c.token); }
	}
	open() { return this.phase === 'lobby' || this.phase === 'menu'; }
	sit(i, who) {
		const s = this.seats[i];
		if (!s.taken) { const mine = [...this.pics.keys()]; Object.assign(s, { skin: mine.length ? mine[i % mine.length] : FIRST[i], ready: false }); }
		Object.assign(s, { taken: true, here: true, token: who, deaths: this.deathsOf.get(who) || 0 });
		this.sim.join(i);
	}
	gone(c) {
		if (!this.guests.includes(c)) return;
		this.guests = this.guests.filter(g => g !== c);
		c.close();
		if (c.seat >= 0) {
			this.seats[c.seat].here = false;
			this.sim.leave(c.seat);
			if (this.open()) this.free(c.seat);
			delete this.menu.likes[c.seat];
		}
		this.share();
	}
	free(i) { Object.assign(this.seats[i], { taken: false, here: false, ready: false, skin: 0, hat: 0, deaths: 0, token: '' }); this.sim.s.players[i].roster = 0; }
	say(k) { // little call-outs, so two players can team up without a voice call
		if (!Number.isInteger(k) || k < 0 || k > 3 || this.seat < 0) return;
		if (this.host) this.spread(0, k); else { this.send(this.link, { t: 'say', k }); this.heard?.(this.seat, k); }
	}
	spread(i, k) { this.heard?.(i, k); for (const c of this.guests) if (c.seat !== i) this.send(c, { t: 'say', i, k }); }
	setSkin(i, skin) {
		if (this.phase === 'lobby' && this.seats[i] && ((Number.isInteger(skin) && skin >= 0 && skin < TOYS) || this.pics.has(skin))) { this.seats[i].skin = skin; this.share(); }
	}
	setHat(i, hat) { if (this.phase !== 'playing' && this.seats[i] && Number.isInteger(hat) && hat >= 0 && hat < HATS.length) { this.seats[i].hat = hat; this.share(); } }
	setReady(i, ready) { if (this.phase === 'lobby' && this.seats[i]) { this.seats[i].ready = ready; this.share(); } }
	share() {
		if (!this.host) return;
		const seats = this.seats.map(({ taken, here, ready, skin, hat, deaths }) => ({ taken, here, ready, skin, hat, deaths }));
		for (const c of this.guests) this.send(c, { t: 'lobby', n: this.version = (this.version || 0) + 1, seats, seat: c.seat, phase: this.phase, room: this.room, size: this.size, party: this.party, menu: this.menu, awards: this.awards, hold: this.hold(), streak: this.streak, deaths: this.deaths, s: pack(this.sim.s) });
		this.changed();
	}
	setParty(n) { if (this.host && this.phase === 'lobby') { this.party = Math.max(2, Math.min(MAX, n)); this.share(); } }
	canStart() { const here = this.seats.filter(s => s.here); return this.phase === 'lobby' && here.length > 1 && here.every((s, i) => s.ready || s === this.seats[0]); }
	begin(room, phase) {
		this.paused = -1; this.resumeAt = 0;
		for (let i = 0; i < MAX; ++i) if (this.seats[i].taken && !this.seats[i].here) this.free(i);
		if (phase === 'lobby') for (const s of this.seats) s.ready = false;
		const now = phase; this.phase = 'lobby'; // friends who came mid-room sit down now
		for (const c of this.guests) if (c.seat < 0) this.seatGuest(c);
		this.phase = now;
		this.load(room, this.here()); this.tally = new Tally(); this.awards = [];
		this.seats.forEach((s, i) => { if (s.here) this.sim.join(i); });
		this.restart(true, true);
	}
	start() { if (this.canStart()) this.toMenu(-1); }
	// The picture menu: everybody sees it, everybody can point at a card, the host opens it. chapter -1 shows all chapters
	toMenu(chapter) { if (!this.host) return; this.menu = { chapter, likes: {}, mixes: this.menu.mixes };
		// The level of the day is the same for everybody; the others are new every time you come back
		if (chapter < 0) { const day = new Date(), any = () => 1e5 + Math.floor(Math.random() * 9e5); this.menu.mixes = [mixOf(Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5), 1), mixOf(any(), 0), mixOf(any(), 1), mixOf(any(), 2)]; } if (this.phase === 'menu') this.share(); else this.begin(this.room, 'menu'); }
	enter(room) { if (this.host && this.phase === 'menu' && levelOf(room) && this.seats.filter(s => s.here).length > 1) this.begin(room, 'playing'); }
	like(at, seat = this.seat) {
		if (!this.host) { this.send(this.link, { t: 'like', at }); return; }
		if (this.phase !== 'menu' || !(seat >= 0) || !Number.isInteger(at) || !levelOf(at)) return;
		if (this.menu.likes[seat] === at) delete this.menu.likes[seat]; else this.menu.likes[seat] = at;
		this.share();
	}
	again() { if (this.host && this.phase === 'cleared') this.begin(this.room, 'playing'); }
	next() { if (isMix(this.room)) this.toMenu(-1); else if (this.room + 1 < LEVELS.length) this.begin(this.room + 1, 'playing'); else this.toMenu(-1); }
	// Anybody can stop the clock and anybody can start it again. It stands still for the whole room
	pause(on, seat = this.seat) {
		if (!this.host) { this.send(this.link, { t: 'pause', on }); return; }
		if (this.phase !== 'playing' || seat < 0 || (on ? this.paused >= 0 && !this.resumeAt : this.paused < 0 || this.resumeAt)) return;
		if (on) { this.paused = seat; this.resumeAt = 0; } else this.resumeAt = performance.now() + COUNT;
		for (const c of this.guests) this.send(c, { t: 'pause', hold: this.hold() });
		this.changed();
	}
	hold() { return [this.paused, this.resumeAt ? Math.max(1, Math.round(this.resumeAt - performance.now())) : 0]; } // who, and how many ms until it goes on
	held() {
		if (this.paused < 0) return false;
		if (!this.resumeAt || performance.now() < this.resumeAt) return true;
		this.paused = -1; this.resumeAt = 0; this.pending = []; this.snapTime = performance.now(); for (const c of this.guests) this.forget(c);
		this.changed(); return false;
	}
	takeHold(q) { const [who, ms] = Array.isArray(q) ? q : [-1, 0]; this.paused = Number.isInteger(who) && this.seats[who] ? who : -1; this.resumeAt = this.paused >= 0 && ms > 0 ? performance.now() + Math.min(COUNT, ms) : 0; }
	part() { return this.paused < 0 ? this.time / DT : 0; } // how far between two steps the picture is
	// Everybody's curtain falls at the same moment
	cue() { if (this.host) { this.curtain?.(); for (const c of this.guests) this.send(c, { t: 'cue' }); } }
	toLobby() { if (this.host) this.begin(this.room, 'lobby'); }
	restart(dropAbsent, always) {
		if (!this.host) { this.send(this.link, { t: 'restart' }); return; }
		if (this.phase !== 'playing' && !always) return;
		if (dropAbsent && !always && this.here() !== this.size) { this.begin(this.room, 'playing'); return; } // somebody left: the version for those who stayed
		if (this.paused >= 0 && !this.resumeAt) this.resumeAt = performance.now() + COUNT;
		this.sim.restart(dropAbsent);
		for (const c of this.guests) this.forget(c);
		this.share();
	}
	nextInput(c) {
		// Presses arrive in clumps. Running dry means guessing, so keep a reserve of 3 ticks (50 ms).
		let jump = false, act = false, stamp = this.sim.s.tick;
		if (!c.queue.length) c.filling = true;
		if (c.queue.length >= 3) c.filling = false;
		if (c.queue.length && !c.filling) do {
			c.last = c.queue.shift();
			if (c.last.jump && !jump) stamp = c.last.stamp;
			jump = jump || c.last.jump; act = act || c.last.act;
		} while (c.queue.length > 9);
		return { move: c.last.move, jump, act, age: Math.max(0, Math.min(MAX_AGE, this.sim.s.tick - stamp)) };
	}

	// ---- Everybody else
	fromHost(m) {
		if (m.t === 'pic') this.takePic(this.link, m);
		if (m.t === 'pause') { this.takeHold(m.hold); this.changed(); }
		if (m.t === 'cue') this.curtain?.();
		if (m.t === 'say' && Number.isInteger(m.i) && Number.isInteger(m.k)) this.heard?.(m.i, m.k);
		if (m.t === 'lobby' && Array.isArray(m.seats) && m.seats.length === MAX && levelOf(m.room) && Number.isInteger(m.size) && m.size > 1 && m.size <= MAX) {
			if (m.n <= (this.link.version || 0)) return; // an older one that arrived late
			if (!this.link.version) for (const id of this.pics.keys()) this.sendPic(this.link, id);
			this.link.version = m.n;
			if (m.room !== this.room || m.size !== this.size) this.load(m.room, m.size);
			m.s = unpack(m.s);
			this.seats = m.seats; this.seat = m.seat; this.phase = m.phase; this.takeHold(m.hold); this.streak = +m.streak || 0; this.party = +m.party || 2; this.deaths = +m.deaths || 0; this.menu = m.menu?.likes ? m.menu : { chapter: -1, likes: {} };
			this.menu.mixes = (Array.isArray(this.menu.mixes) ? this.menu.mixes : []).filter(isMix).slice(0, 4);
			this.awards = (Array.isArray(m.awards) ? m.awards : []).filter(a => this.seats[a?.[0]] && AWARDS[a[1]]);
			this.sim.s = m.s; this.snapTick = m.s.tick; this.snapTime = performance.now(); this.pending = [];
			this.changed();
		}
		if (m.t === 's' && m.r === this.room && this.phase === 'playing') {
			m.s = unpack(m.s);
			const old = this.sim.s;
			if (m.s.attempt < old.attempt || (m.s.attempt === old.attempt && m.s.tick <= this.snapTick)) return;
			const before = this.seat >= 0 ? old.players[this.seat].x : 0, seen = old.players.map(p => ({ x: p.x, y: p.y }));
			const settle = () => this.sim.s.players.forEach((p, i) => {
				// shift the drawing start by the same amount and let the difference fade
				const dx = seen[i].x - p.x, dy = seen[i].y - p.y, o = this.off[i], f = this.from[i];
				if (m.s.attempt !== old.attempt || Math.hypot(dx, dy) > 2) { o.x = o.y = 0; return; }
				o.x += dx; o.y += dy; f.x -= dx; f.y -= dy;
			});
			if (m.s.attempt !== old.attempt) this.pending = [];
			this.sim.s = m.s; this.snapTick = m.s.tick; this.snapTime = performance.now();
			if (this.seat < 0) { settle(); return; }
			this.pending = this.pending.filter(c => c.seq > m.s.ack[this.seat]);
			for (const c of this.pending) this.predict(c);
			settle();
			if (m.s.attempt === old.attempt) { const fix = Math.abs(this.sim.s.players[this.seat].x - before), q = this.stats; ++q.fixes; q.sum += fix; q.most = Math.max(q.most, fix); }
		}
	}
	predict(command) {
		const inputs = idle();
		this.sim.s.players.forEach((p, i) => { inputs[i].move = p.vx > 1 ? 1 : p.vx < -1 ? -1 : 0; }); // others are assumed to keep going
		inputs[this.seat] = { move: command.move, jump: command.jump, act: command.act, age: 0 };
		this.sim.step(inputs, false);
	}

	// ---- 60 times a second. keys() gives { move, jump }.
	run(seconds, keys) {
		this.time = Math.min(this.time + seconds, 0.25);
		for (; this.time >= DT; this.time -= DT) {
			this.sim.s.players.forEach((p, i) => { this.from[i] = { x: p.x, y: p.y }; });
			this.travelFrom = this.sim.s.travel.slice();
			this.tickFrom = this.sim.s.attempt;
			this.host ? this.hostTick(keys) : this.guestTick(keys);
		}
		const fade = Math.exp(-seconds * 14);
		for (const o of this.off) { o.x *= fade; o.y *= fade; }
	}
	// Where to draw a toy: between the last two steps, so it glides on any screen, plus what is left of a correction
	at(i) {
		const p = this.sim.s.players[i], f = this.from[i], o = this.off[i], t = this.time / DT;
		if (this.tickFrom !== this.sim.s.attempt || Math.hypot(p.x - f.x, p.y - f.y) > 1.5) return { x: p.x + o.x, y: p.y + o.y };
		return { x: f.x + (p.x - f.x) * t + o.x, y: f.y + (p.y - f.y) * t + o.y };
	}
	travelAt(i) { const now = this.sim.s.travel[i], f = this.tickFrom === this.sim.s.attempt ? this.travelFrom[i] ?? now : now; return f + (now - f) * (this.time / DT); }
	hostTick(keys) {
		if (this.phase === 'cleared' && performance.now() - this.clearedAt > REST) this.next();
		for (const c of this.guests) if (performance.now() - c.heard > 12000) this.gone(c);
		if (this.phase !== 'playing' || this.held()) return;
		const inputs = idle(), s = this.sim.s;
		inputs[0] = this.bot ? this.bot(this.sim, 0) : keys();
		for (const c of this.guests) if (c.seat >= 0) { inputs[c.seat] = this.nextInput(c); s.ack[c.seat] = c.last.seq; }
		const event = this.sim.step(inputs); this.tally.look(this.sim);
		if (event === 'failed') { this.streak = 0; for (const i of this.sim.lost) { const q = this.seats[i]; ++this.deaths; this.deathsOf.set(q.token, ++q.deaths); } for (const c of this.guests) this.forget(c); this.share(); }
		if (event === 'cleared') { ++this.streak; this.phase = 'cleared'; this.awards = this.tally.result(this.seats.flatMap((q, i) => q.here ? [i] : [])); this.clearedAt = performance.now(); (this.times ||= []).push([this.room + 1, this.sim.s.total / 60]); this.share(); }
		if (this.sim.s.tick % (this.guests.length > 4 ? 3 : 2) === 0) { const now = { t: 's', r: this.room, s: pack(this.sim.s) }; for (const c of this.guests) this.send(c, now); }
	}
	guestTick(keys) {
		if (this.link && ++this.seq % 60 === 0) this.send(this.link, { t: 'alive' });
		if (this.phase !== 'playing' || this.held() || this.seat < 0) return;
		const k = this.bot ? this.bot(this.sim, this.seat) : keys();
		// Where the host's clock is right now, so a group jump is judged by when it was pressed
		const command = { seq: this.seq, move: k.move, jump: k.jump, act: !!k.act, stamp: this.snapTick + Math.round((Math.min(500, performance.now() - this.snapTime) + this.trip()) / 1000 / DT) };
		this.pending.push(command);
		if (this.pending.length > 90) this.pending.shift();
		this.predict(command);
		if (this.seq % 2 === 0 || k.jump || k.act) this.send(this.link, { t: 'in', a: this.sim.s.attempt, r: this.room, c: this.pending.slice(-8).map(c => [c.seq, c.move, +c.jump, c.stamp, +c.act]) });
	}
	trip() {
		if (this.link?.peerConnection && performance.now() - (this.asked || 0) > 2000) {
			this.asked = performance.now();
			this.link.peerConnection.getStats().then(all => all.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime) this.half = r.currentRoundTripTime * 500; })).catch(() => {});
		}
		return (this.half || 0) + this.lag;
	}
}
