// The rules of Clockheap for the browser: a port of Source/ClockheapCore, checked by tests/web_sim.mjs.
// Units are tiles, y points up, a player's x is the middle and y the feet.
export const MAX = 10, DT = 1 / 60, W = 0.7, H = 0.9, JUMP_WINDOW = 12, MAX_AGE = 15, FLIGHT = 1.1;
const RUN = 7, GRAVITY = 36, JUMP = 12, MAX_FALL = 20, GROUND = 70, AIR = 45, BUFFER = 0.1, COYOTE = 0.07, THROW_X = 10, THROW_Y = 14, STRETCH = 2.5, PULL = 60, SLING = 17, SKIN = 0.001, REACH = 0.15;
export const NONE = -1, PLATFORM = 1, PLAYER = 32; // what a toy stands on; 0 is terrain
export const WAITING = 0, CARRIED = 1, FLYING = 2, LANDED = 3; // the relay item

const overlaps = (a, b) => a.x + a.w > b.x + SKIN && b.x + b.w > a.x + SKIN && a.y + a.h > b.y + SKIN && b.y + b.h > a.y + SKIN;
const approach = (from, to, step) => from < to ? Math.min(from + step, to) : Math.max(from - step, to);
export const SLOTS = [...Array(MAX).keys()];

export function parseRoom(text) {
	const r = { name: '', spawns: [], terrain: [], hazards: [], mats: [], platforms: [], triggers: [], raft: -1, ribbon: 0, relay: null, sweepers: [], flags: [], cogs: [], seesaws: [], belts: [], jellies: [], gums: [], tints: [], fans: [], chases: [], dark: false };
	text.split('\n').forEach((line, i) => {
		const words = line.split('#')[0].trim().split(/\s+/), word = words.shift();
		if (!word) return;
		if (word === 'name') { r.name = line.trim().slice(5).trim(); return; }
		const num = () => { const n = Number(words.shift()); if (!Number.isFinite(n)) throw Error(`line ${i + 1}: ${line}`); return n; };
		const box = () => ({ x: num(), y: num(), w: num(), h: num() });
		const target = name => [...r.belts, ...r.jellies, ...r.gums, ...r.tints, ...r.fans].some(b => b.name === name) ? name : name === 'item' || name === 'tray' || name === 'light' ? name : r.platforms.findIndex(p => p.name === name);
		if (word === 'bounds' || word === 'item' || word === 'exit') r[word] = box();
		else if (word === 'terrain') r.terrain.push(box());
		else if (word === 'hazard') r.hazards.push(box());
		else if (word === 'dark') r.dark = true;
		else if (word === 'cog') r.cogs.push({ x: num() - 0.3, y: num() - 0.3, w: 0.6, h: 0.6 });
		else if (word === 'seesaw') r.seesaws.push({ stomp: box(), pad: box(), speed: num() });
		else if (word === 'flag') r.flags.push(box());
		else if (word === 'sweeper') r.sweepers.push({ box: box(), dx: num(), dy: num(), seconds: num() });
		else if (word === 'spawn') r.spawns.push({ x: num(), y: num() });
		else if (word === 'mat') r.mats.push({ x: num(), y: num(), w: num() });
		else if (word === 'ribbon') r.ribbon = num();
		else if (word === 'platform' || word === 'gate')
			r.platforms.push({ name: words.shift(), box: box(), dx: num(), dy: num(), speed: num(), delay: word === 'gate' ? num() : 0, steps: 0 });
		else if (word === 'belt') r.belts.push({ name: words.shift(), x: num(), y: num(), w: num(), speed: num() });
		else if (word === 'jelly' || word === 'gum') r[word === 'gum' ? 'gums' : 'jellies'].push({ name: words.shift(), x: num(), y: num(), w: num() });
		else if (word === 'tint') r.tints.push({ name: words.shift(), ...box(), team: num() });
		else if (word === 'fan') r.fans.push({ name: words.shift(), ...box() });
		else if (word === 'chase') r.chases.push({ x: num(), to: num(), line: num(), speed: num() });
		else if (word === 'raft') {
			const p = { name: words.shift(), box: box(), dx: 0, steps: num(), dy: num(), speed: num(), delay: 0 };
			p.dy *= p.steps; r.raft = r.platforms.length; r.platforms.push(p);
		}
		else if (word === 'recall' || word === 'arm') r.triggers.push({ kind: word, box: box(), platform: r.raft });
		else if (word === 'plate' || word === 'latch' || word === 'crowd') r.triggers.push({ kind: word, box: box(), platform: target(words.shift()), way: words[0] === 'left' ? (words.shift(), -1) : 1 });
		else if (word === 'heavy') { const b = box(), need = num(); r.triggers.push({ kind: word, box: b, need, platform: target(words.shift()) }); }
		else if (word === 'rafttop') r.triggers.push({ kind: word, platform: target(words.shift()) });
		else if (word === 'relay') r.relay = { toss: box(), tunnel: box(), pocket: { x: num(), y: num() }, chute: { x: num(), y: num() } };
		else throw Error(`line ${i + 1}: ${line}`);
		if (words.length || r.triggers.at(-1)?.platform === -1) throw Error(`line ${i + 1}: ${line}`);
	});
	if (!r.bounds || !r.item || !r.exit || r.spawns.length < 2) throw Error('a room needs bounds, item, exit and spawns');
	return r;
}

export const freshPlayer = () => ({ x: 0, y: 0, vx: 0, vy: 0, coyote: 0, buffer: 0, support: NONE, facing: 1, roster: 0, present: 0, inExit: 0, exitLock: 0, fromMate: 0, thrown: 0, five: 0 });

export class Sim {
	constructor(room, attempt = 0) {
		this.r = room;
		this.s = this.fresh(attempt);
	}
	fresh(attempt) {
		const n = this.r.platforms.length;
		return { attempt, tick: 0, total: 0, ack: Array(MAX).fill(0), travel: Array(n).fill(0), hold: Array(n).fill(0), active: 0, flag: 0, cogs: 0, throws: 0, fives: 0, launches: 0, slings: 0, collected: 0, cleared: 0, vote: Array(MAX).fill(0), chase: Array(this.r.chases.length).fill(0),
			board: 0, raftLevel: 0, raftPending: 0, raftArmed: 0, relay: WAITING, carrier: -1, relayTime: 0, players: SLOTS.map(freshPlayer) };
	}
	openPart(i) { const p = this.r.platforms[i]; return this.s.travel[i] / Math.hypot(p.dx, p.dy); }
	platformBox(i) { const p = this.r.platforms[i], t = this.openPart(i); return { x: p.box.x + p.dx * t, y: p.box.y + p.dy * t, w: p.box.w, h: p.box.h }; }
	box(i) { const p = this.s.players[i]; return { x: p.x - W / 2, y: p.y, w: W, h: H }; }
	solid(i) { const p = this.s.players[i]; return p.present && !p.inExit; }
	rosterCount() { return this.s.players.filter(p => p.roster).length; }
	exitCount() { return this.s.players.filter(p => p.roster && p.inExit).length; }
	votesNeeded() { return Math.max(1, Math.floor((this.s.players.filter(p => p.roster && p.present).length * 3 + 3) / 4)); }
	// Dangers that swing back and forth
	sweeperBox(n, tick = this.s.tick) { const w = this.r.sweepers[n], t = 0.5 - 0.5 * Math.cos(tick * DT / w.seconds * 2 * Math.PI); return { ...w.box, x: w.box.x + w.dx * t, y: w.box.y + w.dy * t }; }
	weight(t) { return SLOTS.filter(i => this.solid(i) && overlaps(this.box(i), t.box)).length; } // how many stand on a heavy pad
	on(t) { return this.s.active >> t & 1; }

	// Every other friend is a star (0), the rest are moons (1). A tinted block is solid for one of the two; its switch turns that round
	team(i) { let n = 0; for (let j = 0; j < i; ++j) n += this.s.players[j].roster ? 1 : 0; return n % 2; }
	tintTeam(t) { return this.switched(t.name) ? 1 - t.team : t.team; }
	// The dust bunny: starts when everybody has come and somebody runs, and goes to sleep at the end of its way
	chaserAt(n, tick = this.s.tick) { const c = this.r.chases[n], x = this.s.chase[n] ? c.x + c.speed * (tick - this.s.chase[n]) * DT : c.to; return x < c.to ? x : null; }
	updateChase() {
		const here = this.s.players.filter((_, i) => this.solid(i));
		this.r.chases.forEach((c, n) => { if (!this.s.chase[n] && here.length && here.every(p => p.x > c.x + 1) && here.some(p => p.x > c.line && p.x < c.to)) this.s.chase[n] = this.s.tick; });
	}
	caught(a) { return this.r.chases.some((c, n) => { const x = this.chaserAt(n); return x !== null && a.x < x && a.x + a.w > c.x - 3; }); }

	blocked(i) {
		const a = this.box(i);
		return this.r.terrain.some(t => overlaps(a, t)) || this.r.tints.some(t => this.tintTeam(t) === this.team(i) && overlaps(a, t)) || this.r.platforms.some((_, n) => overlaps(a, this.platformBox(n)))
			|| SLOTS.some(j => j !== i && this.solid(j) && overlaps(a, this.box(j)));
	}
	place(i) {
		const { roster, present } = this.s.players[i], f = this.r.flags[this.s.flag - 1];
		const at = f ? { x: f.x + 0.45 + SLOTS.filter(j => j < i && this.s.players[j].roster).length * Math.min(0.85, (f.w - 0.9) / Math.max(1, this.rosterCount() - 1)), y: f.y } : this.r.spawns[i % this.r.spawns.length];
		this.s.players[i] = { ...freshPlayer(), roster, present, x: at.x, y: at.y };
	}
	// Everybody goes back together, to the last flag the whole team reached. dropAbsent: stop waiting for disconnected toys.
	restart(dropAbsent) {
		const { players, flag, cogs, total } = this.s;
		this.s = { ...this.fresh(this.s.attempt + 1), players, flag, cogs, total: flag ? total : 0 }; // the clock runs on from a checkpoint
		for (const i of SLOTS) {
			if (dropAbsent) players[i].roster = players[i].present;
			this.place(i);
		}
	}
	join(i) {
		const p = this.s.players[i];
		p.roster = p.present = 1;
		this.place(i);
		this.s.ack[i] = 0;
		for (let n = 0; n < MAX * 2 && this.blocked(i); ++n) this.s.players[i].y += H;
	}
	leave(i) { const p = this.s.players[i]; p.present = p.inExit = 0; this.s.vote[i] = 0; }

	clamp(i, axisX, d, players, hit) {
		const a = this.box(i);
		const test = (b, id) => {
			if (axisX ? a.y + a.h <= b.y + SKIN || b.y + b.h <= a.y + SKIN : a.x + a.w <= b.x + SKIN || b.x + b.w <= a.x + SKIN) return;
			const aLow = axisX ? a.x : a.y, aHigh = aLow + (axisX ? a.w : a.h), bLow = axisX ? b.x : b.y, bHigh = bLow + (axisX ? b.w : b.h);
			let limit = d;
			if (d > 0 && bLow >= aHigh - SKIN) limit = Math.max(0, bLow - aHigh);
			else if (d < 0 && bHigh <= aLow + SKIN) limit = Math.min(0, bHigh - aLow);
			if (Math.abs(limit) < Math.abs(d)) { d = limit; if (hit) hit.id = id; }
		};
		for (const t of this.r.terrain) test(t, 0);
		for (const t of this.r.tints) if (this.tintTeam(t) === this.team(i)) test(t, 0);
		this.r.platforms.forEach((_, n) => test(this.platformBox(n), PLATFORM + n));
		if (players) for (const j of SLOTS) if (j !== i && this.solid(j)) test(this.box(j), PLAYER + j);
		const b = this.r.bounds;
		return axisX ? Math.max(b.x - a.x, Math.min(b.x + b.w - a.x - a.w, d)) : d;
	}
	moveX(i, d, depth = 0) {
		const all = this.s.players;
		d = this.clamp(i, true, d, true);
		all[i].x += d;
		if (d === 0 || depth >= MAX) return d;
		// Riders at the front move first, so side by side riders do not block each other
		SLOTS.filter(j => j !== i && this.solid(j) && all[j].support === PLAYER + i)
			.sort((a, b) => d > 0 ? all[b].x - all[a].x : all[a].x - all[b].x)
			.forEach(j => this.moveX(j, d, depth + 1));
		return d;
	}
	lift(i, d, depth = 0) {
		d = this.clamp(i, false, d, false);
		if (depth < MAX) {
			const a = this.box(i);
			for (const j of SLOTS) {
				const b = this.box(j), gap = b.y - (a.y + a.h);
				if (j !== i && this.solid(j) && a.x + a.w > b.x + SKIN && b.x + b.w > a.x + SKIN && gap >= -SKIN && gap < d)
					d = Math.min(d, Math.max(0, gap) + this.lift(j, d - Math.max(0, gap), depth + 1));
			}
		}
		this.s.players[i].y += d;
		return d;
	}

	movePlatforms() {
		const s = this.s, r = this.r;
		r.platforms.forEach((def, p) => {
			let on = r.triggers.some((t, n) => t.platform === p && this.on(n));
			s.hold[p] = on ? def.delay : Math.max(0, s.hold[p] - DT);
			on = on || s.hold[p] > 0;
			const before = s.travel[p], length = Math.hypot(def.dx, def.dy);
			const after = approach(before, p === r.raft ? length * s.raftLevel / def.steps : on ? length : 0, def.speed * DT);
			if (after === before) return;
			const saved = s.players.map(q => ({ ...q })), old = this.platformBox(p);
			s.travel[p] = after;
			const now = this.platformBox(p), dx = now.x - old.x, dy = now.y - old.y;
			for (const i of SLOTS) if (this.solid(i) && s.players[i].support === PLATFORM + p) {
				if (dy > 0) this.lift(i, dy);
				else if (dy < 0) s.players[i].y += this.clamp(i, false, dy, true);
				if (dx) this.moveX(i, dx);
			}
			// The raft waits for anyone below it to climb out, or it would shut them in
			let stuck = p === r.raft && dy < 0 && SLOTS.some(i => { const a = this.box(i); return this.solid(i) && a.y < now.y && a.x + a.w > now.x && a.x < now.x + now.w; });
			for (const i of SLOTS) {
				const a = this.box(i);
				if (!this.solid(i) || !overlaps(a, now)) continue;
				if (dx) this.moveX(i, dx > 0 ? now.x + now.w - a.x : now.x - a.x - a.w);
				else if (dy > 0) this.lift(i, now.y + now.h - a.y);
				stuck = stuck || overlaps(this.box(i), now);
			}
			if (stuck) { s.players = saved; s.travel[p] = before; } // never move through somebody
		});
	}
	onRaft(i) {
		for (let n = 0; n < MAX; ++n) {
			const on = this.s.players[i].support;
			if (on < PLAYER) return this.r.raft >= 0 && on === PLATFORM + this.r.raft;
			i = on - PLAYER;
		}
		return false;
	}
	updateRaft() {
		const s = this.s, r = this.r;
		if (r.raft < 0) return;
		const def = r.platforms[r.raft], deck = this.platformBox(r.raft);
		let aboard = false, airborne = false;
		for (const i of SLOTS) if (this.solid(i)) {
			const a = this.box(i);
			aboard = aboard || this.onRaft(i);
			airborne = airborne || (s.players[i].support === NONE && a.x + a.w > deck.x && a.x < deck.x + deck.w && a.y > deck.y);
		}
		r.triggers.forEach((t, n) => {
			if (!this.on(n)) return;
			if (t.kind === 'recall' && !aboard && !airborne) s.raftLevel = s.raftPending = s.raftArmed = 0;
			if (t.kind === 'arm' && s.raftLevel === def.steps) s.raftArmed = 1;
		});
		s.board = s.raftArmed && aboard ? s.board + DT : 0;
		if (s.board > 0.8) s.raftLevel = s.raftArmed = 0;
		if (Math.abs(s.travel[r.raft] - def.dy * s.raftLevel / def.steps) > 0.0001 || s.raftLevel >= def.steps) { s.vote.fill(0); return; }
		if (s.raftPending) {
			if (!airborne) { ++s.raftLevel; s.raftPending = 0; }
			return;
		}
		// Every slot has one vote. Votes can arrive late, so compare when they were pressed.
		if (s.vote.some(first => first && s.vote.filter(v => v >= first && v - first <= JUMP_WINDOW).length >= this.votesNeeded())) { s.raftPending = 1; s.vote.fill(0); }
	}
	movePlayer(i, input) {
		const s = this.s, p = s.players[i], move = Math.sign(input.move), grounded = p.support !== NONE, sticky = this.stuck(i);
		p.buffer = input.jump ? BUFFER : Math.max(0, p.buffer - DT);
		p.coyote = grounded ? COYOTE : Math.max(0, p.coyote - DT);
		if (move) p.facing = move;
		if (grounded) p.thrown = 0;
		// A thrown toy keeps its flight unless it steers back
		if (!p.thrown || (move && move !== Math.sign(p.vx))) p.vx = approach(p.vx, move * RUN * (sticky ? 0.35 : 1), (grounded ? GROUND : AIR) * DT);
		const wantX = p.vx * DT;
		if (wantX && Math.abs(this.moveX(i, wantX)) < Math.abs(wantX) - SKIN) p.vx = 0;
		if (input.jump && this.onRaft(i)) s.vote[i] = Math.max(1, s.tick - Math.min(input.age || 0, MAX_AGE));
		if (grounded) p.fromMate = 0;
		if (p.buffer > 0 && p.coyote > 0) {
			p.fromMate = +(p.support >= PLAYER);
			p.vy = sticky ? 5 : JUMP;
			p.buffer = p.coyote = 0;
		}
		else if (input.jump && !grounded && p.coyote <= 0 && this.hanging(i)) { p.vy = SLING; p.buffer = 0; ++s.slings; }
		// Wind from a fan carries you up to its top
		if (this.r.fans.some(f => p.x > f.x && p.x < f.x + f.w && p.y > f.y - 0.1 && p.y < f.y + f.h && this.switched(f.name))) p.vy = Math.max(p.vy, Math.min(8, p.vy + (GRAVITY + 30) * DT));
		const wantY = p.vy * DT - 0.5 * GRAVITY * DT * DT;
		p.vy = Math.max(p.vy - GRAVITY * DT, -MAX_FALL);
		p.support = NONE;
		if (wantY > 0) { if (this.lift(i, wantY) < wantY - SKIN) p.vy = 0; }
		else {
			const hit = { id: NONE }, falling = p.vy;
			p.y += this.clamp(i, false, wantY, true, hit);
			p.support = hit.id;
			if (hit.id !== NONE) p.vy = 0;
			if (hit.id === 0 && falling < -6) this.stomp(i);
			if (hit.id === 0) this.bounce(i);
		}
	}
	// Landing hard on one end of a seesaw launches whoever stands on the other
	stomp(i) {
		for (const w of this.r.seesaws) if (overlaps(this.box(i), w.stomp)) for (const j of SLOTS) {
			const q = this.s.players[j];
			if (j !== i && this.solid(j) && q.support === 0 && overlaps(this.box(j), w.pad)) { Object.assign(q, { vy: w.speed, support: NONE, coyote: 0, buffer: 0 }); ++this.s.launches; }
		}
	}
	// A lever tips the way you push it: past its middle one way is on, back the other way is off
	lever(t, n, was) {
		let on = this.on(n);
		const mid = t.box.x + t.box.w / 2;
		for (const i of SLOTS) if (this.solid(i) && overlaps(this.box(i), t.box)) {
			const now = this.s.players[i].x;
			if (was[i] < mid && now >= mid) on = t.way > 0; else if (was[i] >= mid && now < mid) on = t.way < 0;
		}
		return on;
	}
	// A belt carries whoever stands on it, and runs the other way while one of its switches is on
	switched(name) { return this.r.triggers.some((t, n) => t.platform === name && this.on(n)); }
	beltSpeed(b) { return this.switched(b.name) ? -b.speed : b.speed; }
	// Gum holds your feet until somebody switches it to sugar. Jelly bounces you a little, or two friends together a lot
	under(list, i) { const p = this.s.players[i]; return p.support === 0 ? list.find(b => Math.abs(p.y - b.y) < 0.05 && p.x > b.x && p.x < b.x + b.w) : undefined; }
	stuck(i) { const b = this.under(this.r.gums, i); return !!b && !this.switched(b.name); }
	bounce(i) {
		const b = this.under(this.r.jellies, i); if (!b) return;
		const all = SLOTS.filter(j => { const q = this.s.players[j]; return this.solid(j) && q.x > b.x - 0.3 && q.x < b.x + b.w + 0.3 && q.y > b.y - 0.05 && q.y < b.y + 1.6 && q.vy < 10; }), high = all.length > 1 || this.switched(b.name);
		for (const j of high ? all : [i]) Object.assign(this.s.players[j], { vy: high ? 20 : 8, support: NONE, coyote: 0, buffer: 0 });
		if (high) ++this.s.launches;
	}
	moveBelts() {
		for (const b of this.r.belts) { const d = this.beltSpeed(b) * DT; for (const i of SLOTS) { const p = this.s.players[i]; if (this.solid(i) && p.support === 0 && Math.abs(p.y - b.y) < 0.05 && p.x > b.x && p.x < b.x + b.w) this.moveX(i, d); } }
	}
	// The team move: throw whoever stands on your head, flip the lever in front of you, or offer a high five to a friend beside you
	act(i) {
		const s = this.s, p = s.players[i], riders = SLOTS.filter(j => j !== i && this.solid(j) && s.players[j].support === PLAYER + i);
		for (const j of riders) Object.assign(s.players[j], { vx: p.facing * THROW_X, vy: THROW_Y, facing: p.facing, support: NONE, coyote: 0, buffer: 0, fromMate: 1, thrown: 1 });
		if (riders.length) { ++s.throws; return; }
		const levers = this.r.triggers.map((t, n) => t.kind === 'latch' && overlaps(this.box(i), t.box) ? n : -1).filter(n => n >= 0);
		if (levers.length) { const on = this.on(levers[0]); for (const n of levers) s.active = on ? s.active & ~(1 << n) : s.active | 1 << n; return; }
		p.five = 0.6;
		const j = SLOTS.find(k => k !== i && this.solid(k) && s.players[k].five > 0 && Math.hypot(s.players[k].x - p.x, s.players[k].y - p.y) < 1.4);
		if (j !== undefined) { p.five = s.players[j].five = 0; ++s.fives; }
	}
	lit() { return !this.r.dark || this.r.triggers.some((t, n) => t.platform === 'light' && this.on(n)); }
	neighbour(i) { return this.solid(i) ? SLOTS.find(j => j > i && this.solid(j)) ?? -1 : -1; }
	// On the end of a tight band below a friend who stands firm: jump and it slings you up
	hanging(i) {
		const all = this.s.players, p = all[i];
		return !!this.r.ribbon && SLOTS.some(j => (this.neighbour(j) === i || this.neighbour(i) === j) && all[j].support !== NONE && all[j].y > p.y + 1 && Math.hypot(all[j].x - p.x, all[j].y - p.y) > this.r.ribbon * 0.8);
	}
	// The band stretches like rubber: the further apart, the harder it pulls both ends together
	pullBand() {
		const all = this.s.players, rest = this.r.ribbon;
		if (rest) for (const a of SLOTS) {
			const b = this.neighbour(a);
			if (b < 0) continue;
			const dx = all[b].x - all[a].x, dy = all[b].y - all[a].y, length = Math.hypot(dx, dy);
			if (length <= rest) continue;
			const nx = dx / length, ny = dy / length, apart = (all[b].vx - all[a].vx) * nx + (all[b].vy - all[a].vy) * ny, pull = Math.max(0, PULL * (length - rest) + 1.5 * apart) * DT;
			for (const [i, sign] of [[a, 1], [b, -1]]) { all[i].vx += nx * pull * sign; if (all[i].support === NONE) all[i].vy += ny * pull * sign; }
		}
	}
	// ...and never further than this
	pullRibbon() {
		const all = this.s.players, longest = this.r.ribbon && this.r.ribbon + STRETCH;
		for (let pass = 0; longest && pass < 3; ++pass) for (const a of SLOTS) {
			const b = this.neighbour(a);
			if (b < 0) continue;
			const dx = all[b].x - all[a].x, dy = all[b].y - all[a].y, length = Math.hypot(dx, dy);
			if (length <= longest) continue;
			const tug = Math.min(length - longest, 0.12) / 2 / length;
			for (const [i, sign] of [[a, 1], [b, -1]]) {
				const up = dy * tug * sign;
				this.moveX(i, dx * tug * sign);
				if (all[i].support === NONE) { if (up > 0) this.lift(i, up); else all[i].y += this.clamp(i, false, up, true); }
			}
		}
	}
	itemOpen() {
		const locks = this.r.triggers.map((t, n) => t.platform === 'item' ? n : -1).filter(n => n >= 0);
		return !locks.length || locks.some(n => this.on(n));
	}
	trayHeld() { return this.r.triggers.every((t, n) => t.platform !== 'tray' || this.on(n)); }
	itemAt() {
		const s = this.s, r = this.r, middle = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
		if (s.relay === CARRIED && s.carrier >= 0) return { x: s.players[s.carrier].x, y: s.players[s.carrier].y + 0.65 * H };
		if (s.relay === FLYING) {
			const t = s.relayTime / FLIGHT, first = t < 0.4, leg = first ? t / 0.4 : (t - 0.4) / 0.6;
			const a = first ? middle(r.relay.toss) : r.relay.pocket, b = first ? r.relay.pocket : r.relay.chute;
			return { x: a.x + (b.x - a.x) * leg, y: a.y + (b.y - a.y) * leg };
		}
		return s.relay === LANDED ? r.relay.chute : middle(r.item);
	}
	updateItem(inputs) {
		const s = this.s, r = this.r;
		if (s.collected) return;
		const at = this.itemAt(), box = { x: at.x - r.item.w / 2, y: at.y - r.item.h / 2, w: r.item.w, h: r.item.h };
		if (s.relay === FLYING) {
			s.relayTime += DT;
			if (!this.trayHeld()) s.relay = WAITING;
			else if (s.relayTime >= FLIGHT) s.relay = LANDED;
			return;
		}
		if (s.relay === CARRIED) {
			const i = s.carrier, t = r.relay.toss;
			if (i < 0 || !this.solid(i) || overlaps(this.box(i), r.relay.tunnel)) { s.relay = WAITING; s.carrier = -1; }
			else if (s.players[i].fromMate && inputs[i].move > 0 && at.x >= t.x && at.x <= t.x + t.w && at.y >= t.y && at.y <= t.y + t.h) { s.relay = FLYING; s.relayTime = 0; s.carrier = -1; }
			return;
		}
		if (!this.itemOpen()) return;
		const i = SLOTS.find(j => this.solid(j) && overlaps(this.box(j), box));
		if (i === undefined) return;
		if (r.relay && s.relay === WAITING) { s.relay = CARRIED; s.carrier = i; }
		else s.collected = 1;
	}

	everyoneIn(box) { const here = SLOTS.filter(i => this.solid(i)); return here.length > 0 && here.length === this.rosterCount() && here.every(i => overlaps(this.box(i), box)); }

	// inputs: 8 of { move: -1..1, jump, age }. Clients predict with authority = false, so only the host fails or finishes a room.
	step(inputs, authority = true) {
		const s = this.s, r = this.r;
		if (s.cleared) return '';
		++s.tick; ++s.total;
		const was = s.players.map(p => p.x);
		this.updateRaft();
		this.movePlatforms();
		this.moveBelts();
		for (const i of SLOTS) { const p = s.players[i]; p.five = Math.max(0, p.five - DT); if (inputs[i].act && this.solid(i)) this.act(i); }
		this.pullBand();
		// Lowest first, so a stack moves from the bottom up
		SLOTS.filter(i => this.solid(i)).sort((a, b) => s.players[a].y - s.players[b].y).forEach(i => this.movePlayer(i, inputs[i]));
		this.pullRibbon();
		for (const i of SLOTS) {
			const p = s.players[i];
			if (p.present && p.inExit && inputs[i].jump) {
				Object.assign(p, { inExit: 0, exitLock: 1, vx: 0, vy: 0, support: NONE });
				if (this.blocked(i)) p.inExit = 1;
			}
		}
		let active = 0;
		r.triggers.forEach((t, n) => {
			const touched = () => SLOTS.some(i => this.solid(i) && overlaps(this.box(i), t.box));
			const on = t.kind === 'heavy' ? this.weight(t) >= t.need : t.kind === 'rafttop' ? this.openPart(r.raft) >= 0.999 : t.kind === 'crowd' ? this.everyoneIn(t.box) : t.kind === 'latch' ? this.lever(t, n, was) : touched();
			active |= (on ? 1 : 0) << n;
		});
		s.active = active;
		r.flags.forEach((f, n) => { if (n >= s.flag && this.everyoneIn(f)) s.flag = n + 1; });
		this.updateItem(inputs);
		this.updateChase();
		r.cogs.forEach((c, n) => { const near = { x: c.x - REACH, y: c.y - REACH, w: c.w + REACH * 2, h: c.h + REACH * 2 }; if (!(s.cogs >> n & 1) && SLOTS.some(i => this.solid(i) && overlaps(this.box(i), near))) s.cogs |= 1 << n; });
		const lost = SLOTS.filter(i => { const a = this.box(i); return this.solid(i) && (a.y < r.bounds.y - 3 || this.caught(a) || r.hazards.some(h => overlaps(a, h)) || r.sweepers.some((_, n) => overlaps(a, this.sweeperBox(n)))); });
		if (lost.length) {
			if (!authority) return '';
			this.lost = lost; // who it was, for the death count
			this.restart(false);
			return 'failed';
		}
		for (const i of SLOTS) if (this.solid(i)) {
			const p = s.players[i], atDoor = overlaps(this.box(i), r.exit);
			if (!atDoor) p.exitLock = 0;
			if (atDoor && s.collected && !p.exitLock && p.support !== NONE) { p.inExit = 1; p.vx = p.vy = 0; }
		}
		if (authority && this.rosterCount() && this.exitCount() === this.rosterCount()) { s.cleared = 1; return 'cleared'; }
		return '';
	}
}

// Plays every room for slots 0 and 1. For tests only.
export function testBot(m, slot) {
	const input = { move: 0, jump: false, age: 0 }, s = m.s, r = m.r, p = s.players[slot], climber = s.players[0], base = s.players[1], name = r.name;
	if (slot > 1 || p.inExit) return input;
	const stopsAt = p.x + p.vx * Math.abs(p.vx) / (2 * GROUND);
	const go = x => { input.move = Math.abs(x - stopsAt) < 0.12 ? 0 : x > stopsAt ? 1 : -1; };
	const ground = p.support !== NONE, riding = climber.support === PLAYER + 1, itemX = r.item.x + r.item.w / 2, between = (v, a, b) => v > a && v < b;
	if (name === 'Keep It Open') {
		if (slot === 0) { if (s.collected && base.x < 17) input.move = -1; else go(14); }
		else {
			input.move = s.collected ? -1 : 1;
			input.jump = ground && p.y < 0.1 && (s.collected ? between(p.x, 22.5, 23.4) : between(p.x, 19.8, 20.7));
			if (s.collected && p.x < 16.5 && climber.x > 11 && !climber.inExit) go(16);
		}
		return input;
	}
	if (name === 'Group Jump') {
		if (s.raftLevel === r.platforms[r.raft].steps) input.move = s.active & 1 ? 1 : 0;
		else { go(slot ? 16 : 13.5); input.jump = !input.move && ground && s.tick % 90 < 3; }
		return input;
	}
	if (name === "Don't Pull Yet") {
		const over = base.x > 18.6 && base.support !== NONE;
		if (p.y < -0.1) { input.move = -1; input.jump = ground; return input; }
		if (slot === 1 && p.x > 18.6 && climber.x < 15.5) go(19.3);
		else if (slot === 0 && p.x < 15 && !over) go(14.4);
		else input.move = 1;
		input.jump = ground && input.move > 0 && between(p.x, 14.3, 15.4) && (slot === 1 || over);
		return input;
	}
	if (name === 'Key Relay' && (s.collected || s.relay >= FLYING)) { input.move = slot === 1 && s.relay === FLYING ? 0 : 1; return input; }
	const shelf = r.terrain.find(t => t.y > 1.9 && t.y < 3), ride = name === 'Head Ride', stepX = shelf ? shelf.x - 0.6 : r.relay ? 15.75 : 11.6;
	if (slot === 1) {
		if (s.collected || (r.relay && s.carrier === 1)) input.move = 1;
		else if (ride && riding) go(itemX);
		else if (ride && (climber.x > 11.2 || climber.fromMate)) go(stopsAt);
		else go(stepX);
		input.jump = ground && input.move > 0 && p.y < 1 && ((r.relay && between(p.x, 8.2, 9)) || (ride && between(p.x, 7.9, 9)));
	}
	else if (r.relay && s.relay === WAITING && !s.collected) { go(itemX); input.jump = ground && p.x > base.x; }
	else if (s.collected || (shelf && p.y > 2.49)) input.move = 1;
	else if (ride && p.fromMate) go(itemX);
	else if (ride && ground && !riding && p.x < 11.2) {
		const ready = between(base.x, 11.3, 12) && Math.abs(base.vx) < 0.1;
		if (p.y > 0.5) input.move = +ready; else if (!ready) go(6); else input.move = 1;
		input.jump = input.move > 0 && p.y < 0.1 && between(p.x, 7.7, 9);
	}
	else if (p.support === 0) {
		const past = p.x > base.x;
		go(base.x - 1.5);
		input.jump = past || (!input.move && Math.abs(base.vx) < 0.1 && (ride || Math.abs(base.x - stepX) < 0.15));
	}
	else {
		go(base.x);
		input.jump = riding && Math.abs(base.vx) < 0.1 && m.itemOpen() && Math.abs(p.x - (shelf || r.relay ? stepX : itemX)) < 0.2;
		if (r.relay && p.fromMate) input.move = 1;
	}
	return input;
}
