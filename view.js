// Draws the toy lab: deep calm backgrounds, machines with lights that tell you what they do, and one clear reaction to everything that happens.
import { forGroup, levelOf } from './levels.js';
import { drawHat } from './hats.js';
import { CARRIED, DT, H, MAX, NONE, Sim, parseRoom } from './sim.js';
// Words in the picture sit in the middle by the height of their capitals; browsers disagree about 'middle'
const ruler = document.createElement('canvas').getContext('2d'); ruler.font = '700 100px Fredoka, ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
let CAP = ruler.measureText('H').actualBoundingBoxAscent / 200; const widths = new Map(), wideOf = words => { if (!widths.has(words)) widths.set(words, ruler.measureText(words).width / 100); return widths.get(words); };
document.fonts?.load(ruler.font).then(() => { ruler.font = ruler.font; CAP = ruler.measureText('H').actualBoundingBoxAscent / 200; widths.clear(); }, () => {}); // measured again once the real letters are here
export const COLOURS = ['#ff7a66', '#5db4ff', '#ffd05a', '#7ed67e', '#c795ff', '#ffa552', '#5fe0cf', '#ff9ac4', '#d8b08a', '#b9c6d6'];
export const NAMES = ['Tock the drum', 'Spindle the spool', 'Dindle the bell', 'Whirl the top',
	'Badtz-Maru', 'Chairoikoguma', 'Cinnamoroll', 'Hello Kitty', 'Keroppi', 'Kiiroitori', 'Korilakkuma', 'Kuromi', 'My Melody', 'Pochacco', 'Pompompurin', 'Rilakkuma'];
export const builtIn = skin => `characters/${NAMES[skin].toLowerCase().replace(' ', '-')}.png`; // 0 to 3 are drawn below, the rest are pictures
const SAY = ['Jump!', 'Wait', 'Over here', '♥'];
const OAK = '#b98a5e', PINE = '#e3bd8d', WALNUT = '#6f4a35', BRASS = '#f0b94a', CREAM = '#fff1d6', CORAL = '#f07f6b', INK = '#3a2c36', TEAL = '#73c7bd';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (a, b, dt, speed) => a + (b - a) * (1 - Math.exp(-dt * speed));

const GLASS = '#0c1430e0', WHITE = '#f3f7ff', LIVE = '#6dffb8', DANGER = '#ff5d73', LINE = '#0b0f28', STEEL = '#8fa0c8', HULL = '#141c3a';
const NEON = ['#5fe3ff', '#ffc65c', '#c79bff', '#7dffa8', '#ff9ac8', '#8fb0ff', '#ffe96b', '#ff9d6b']; // machines, so you can match a switch with what it moves

// One look for each chapter: air from top to bottom, far shapes, the floor and its light
const THEMES = [
	{ air: ['#0d2036', '#1c5160'], glow: '#58e0c8', distant: '#3a8f92', body: ['#2c4a66', '#16273f'], edge: '#7df5dc', scene: 'gears' },
	{ air: ['#2a1238', '#7a3560'], glow: '#ff9fbd', distant: '#c4668f', body: ['#5c3560', '#2e1a3d'], edge: '#ffa9c6', scene: 'bands' },
	{ air: ['#1b1642', '#4d3f92'], glow: '#b9a2ff', distant: '#7d6cc9', body: ['#443a7c', '#211c49'], edge: '#cbb8ff', scene: 'doors' },
	{ air: ['#090e2a', '#223a78'], glow: '#7fa6ff', distant: '#2c4486', body: ['#2f3f78', '#161f45'], edge: '#a3bfff', scene: 'night' },
	{ air: ['#17366f', '#6fa6d6'], glow: '#ffe3a8', distant: '#ffffff', body: ['#3a5f92', '#1f3963'], edge: '#a8ecff', scene: 'sky' },
	{ air: ['#1c1a2e', '#5b4326'], glow: '#ffc56b', distant: '#b98a4a', body: ['#4b4256', '#252236'], edge: '#ffd27a', scene: 'wires' },
	{ air: ['#8a0f5c', '#ff5cb0'], glow: '#ffc2e6', distant: '#ffa3d6', body: ['#f0469f', '#a51d6d'], edge: '#ffd3ec', scene: 'gum' },
	{ air: ['#2b1a6b', '#e0709a'], glow: '#ffd9a0', distant: '#ffb38a', body: ['#3f58a8', '#232f6b'], edge: '#ffe08a', scene: 'fair' },
];
const themeOf = room => THEMES[levelOf(room).chapter];
export class View {
	constructor(canvas, game, play) {
		this.c = canvas; this.g = canvas.getContext('2d'); this.game = game; this.play = play;
		this.cam = null; this.bits = []; this.says = []; this.toys = Array.from({ length: MAX }, () => ({ squash: 0, v: 0, turn: 1, step: 0 })); this.images = new Map(); this.levers = []; this.door = 0; this.clock = 0;
		this.words = []; this.tilt = []; this.dark = 0; this.shade = document.createElement('canvas'); this.glows = new Map(); this.fixed = null; this.shake = 0; this.flies = []; this.party = 0;
		game.heard = (i, k) => { this.says = this.says.filter(s => s.i !== i); this.says.push({ i, k, age: 0 }); play('click'); };
	}
	image(id) {
		if (!this.images.has(id)) { const p = this.game.pics.get(id); if (!p && typeof id === 'string') return null; const im = new Image(); im.src = p ? p.data : builtIn(id); this.images.set(id, im); }
		const im = this.images.get(id);
		return im.complete && im.naturalWidth ? im : null;
	}
	// A soft light, drawn from a small picture made once for each colour
	glow(x, y, r, colour, much = 1, ry = r) {
		let im = this.glows.get(colour);
		if (!im) { im = document.createElement('canvas'); im.width = im.height = 64; const d = im.getContext('2d'), l = d.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, colour + 'd0'); l.addColorStop(0.35, colour + '60'); l.addColorStop(1, colour + '00'); d.fillStyle = l; d.fillRect(0, 0, 64, 64); this.glows.set(colour, im); }
		const g = this.g, a = g.globalAlpha; g.globalAlpha = a * much; g.globalCompositeOperation = 'lighter'; g.drawImage(im, x - r, y - ry, r * 2, ry * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
	}
	burst(x, y, n, colours, up = 5) { if (this.bits.length < 220) for (let i = 0; i < n; ++i) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: Math.random() * up + 1, age: 0, life: 0.6 + Math.random() * 0.7, c: colours[i % colours.length], s: 0.08 + Math.random() * 0.1 }); }

	// A short tap in the hand on phones that can
	buzz(ms) { if (!this.steady && document.body.classList.contains('thumbs')) navigator.vibrate?.(ms); }
	// Dust along the floor
	puff(x, y, n) { if (!calm.matches && this.bits.length < 220) for (let i = 0; i < n; ++i) { const way = i % 2 ? 1 : -1; this.bits.push({ x: x + way * 0.2, y: y + 0.05, vx: way * (0.8 + Math.random() * 2.2), vy: 0.4 + Math.random() * 1.2, age: 0, life: 0.3 + Math.random() * 0.25, c: '#e9eeff', s: 0.09 + Math.random() * 0.12, dust: 1 }); } }
	float(words, x, y) { this.words.push({ words, x, y, age: 0 }); }

	// Compares this moment with the last one and answers with a sound and a little movement
	react() {
		const m = this.game.sim, s = m.s, o = this.old;
		if (o && o.room === this.game.room && o.attempt === s.attempt) {
			s.players.forEach((p, i) => {
				const q = o.players[i], t = this.toys[i];
				if (!p.present) return;
				if (p.vy > 8 && q.vy < 5) { this.play('jump', i === this.game.seat ? 1 : 0.4); t.squash = 0.2; this.puff(p.x, p.y, 4); }
				if (p.support !== NONE && q.support === NONE && q.vy < -5) { this.play('land', i === this.game.seat ? 1 : 0.4); t.squash = Math.max(-0.32, q.vy * 0.018); this.puff(p.x, p.y, q.vy < -13 ? 10 : 6); }
				if (p.inExit && !q.inExit) { this.play('door'); this.burst(p.x, p.y + 0.5, 12, [COLOURS[i], CREAM]); }
			});
			if (s.collected && !o.collected) { const a = o.item; this.play('item'); this.burst(a.x, a.y, 26, [BRASS, CREAM, CORAL], 7); }
			if (s.active !== o.active) this.play('click');
			m.r.cogs.forEach((k, n) => { if ((s.cogs & ~o.cogs) >> n & 1) { const have = [0, 1, 2].filter(b => s.cogs >> b & 1).length; this.play('item', 0.8, 0.9 + have * 0.15); this.buzz(15); this.burst(k.x + 0.3, k.y + 0.3, 18, [BRASS, '#ffd777', CREAM], 6); this.flies.push({ x: k.x + 0.3, y: k.y + 0.3, age: 0 }); this.float(`${have} of 3`, k.x + 0.3, k.y + 1); } });
			if (s.throws > o.throws) { this.play('jump', 1, 0.75); s.players.forEach((p, i) => { if (p.thrown && !o.players[i].thrown) { this.toys[i].squash = 0.3; this.burst(p.x, p.y, 10, [CREAM, COLOURS[i]], 3); } }); }
			if (s.launches > o.launches) { this.play('raft', 1, 1.3); s.players.forEach((p, i) => { if (p.vy > 14 && o.players[i].vy < 5) { this.toys[i].squash = 0.35; this.burst(p.x, p.y, 14, [CREAM, COLOURS[i]], 4); } }); }
			if (s.slings > o.slings) { this.play('raft', 1, 1.5); s.players.forEach((p, i) => { if (p.vy > 13 && o.players[i].vy < 8) { this.toys[i].squash = 0.35; this.burst(p.x, p.y, 14, [CORAL, CREAM], 4); this.float('Boing!', p.x, p.y + 1.6); } }); }
			if (s.fives > o.fives) { const hands = s.players.map((p, i) => ({ p, i })).filter(({ i }) => o.players[i].five > 0), a = hands[0]?.p ?? s.players[0]; this.play('item', 1, 1.25); this.buzz(20); this.burst(a.x, a.y + 1, 30, COLOURS, 7); this.float('High five!', a.x, a.y + 2.1); }
			if (s.raftLevel > o.raftLevel) this.play('raft');
			s.chase.forEach((v, n) => { if (v && !o.chase[n]) { this.play('raft', 1, 0.55); const p = s.players.find(q => q.present) ?? s.players[0]; this.float('Run!', p.x, p.y + 2.2); } });
			if (s.flag > o.flag) { const f = m.r.flags[s.flag - 1]; this.play('door'); this.burst(f.x + 0.4, f.y + 2, 24, COLOURS, 6); this.float('Checkpoint!', f.x + 0.5, f.y + 2.7); }
		}
		else if (o && o.room === this.game.room && s.attempt > o.attempt && this.game.phase === 'playing') { // everybody pops where they were, and pops up again at the flag
			this.play('restart'); this.shake = 1; this.buzz(35);
			s.players.forEach((p, i) => { if (!p.present) return; const q = o.players[i]; this.burst(q.x, q.y + 0.5, 10, [COLOURS[i], CREAM], 5); this.puff(p.x, p.y, 5); this.toys[i].squash = 0.4; });
		}
		if (s.cleared && o && !o.cleared) { this.play('clear'); this.party = 1.8; for (const p of s.players) if (p.present) this.burst(m.r.exit.x + 0.7, m.r.exit.y + 1.5, 30, COLOURS, 9); }
		this.old = { room: this.game.room, attempt: s.attempt, players: s.players.map(p => ({ ...p })), collected: s.collected, active: s.active, chase: s.chase, raftLevel: s.raftLevel, flag: s.flag, cogs: s.cogs, throws: s.throws, slings: s.slings, launches: s.launches, fives: s.fives, cleared: s.cleared, item: m.itemAt() };
	}

	draw(dt) {
		const { c, g, game } = this, m = game.sim, r = m.r, s = m.s, dpr = Math.min(devicePixelRatio || 1, 2);
		const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
		if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
		if (!w || !h) return;
		this.clock += dt;
		this.react();
		const here = s.players.map((p, i) => p.present ? { p, i, ...game.at(i) } : null).filter(Boolean);

		// One shared picture: keeps every toy in sight, glides, never shows much outside the room
		const b = r.bounds, xs = here.map(a => a.x), ys = here.map(a => a.y);
		const aspect = w / h, pad = this.inset, upright = pad && w < h;
		const x0 = Math.min(...xs, 1e9), x1 = Math.max(...xs, -1e9), y0 = Math.min(...ys, 1e9), y1 = Math.max(...ys, -1e9);
		// The same camera everywhere. Only a phone held upright, which is much narrower than any computer window, shows a narrower piece
		const near = upright ? 11 : aspect < 1 ? 13 : 17;
		const wide = here.length ? Math.min(Math.max(near, x1 - x0 + (upright ? 4 : 9), (y1 - y0 + 6) * aspect, 7.6 * aspect), Math.max(b.w, b.h * aspect)) : b.w, tall = wide / aspect;
		const keep = (v, low, size, half) => size <= half * 2 ? low + size / 2 : Math.max(low + half, Math.min(low + size - half, v));
		const up = aspect > 2.2 ? 2.2 : 1.6, goal = { x: keep(here.length ? (x0 + x1) / 2 : b.x + b.w / 2, b.x, b.w, wide / 2), y: keep(here.length ? (y0 + y1) / 2 + up : 3, b.y + 0.8, b.h, tall / 2), w: wide };
		const title = game.phase === 'off'; if (title) { goal.w = w < h ? 9 : 17; goal.x = 9.5; goal.y = goal.w / aspect * 0.35; this.cam = { ...goal }; }
		if (!this.cam || this.camRoom !== game.room) { this.cam = { ...goal }; this.camRoom = game.room; }
		if (this.fixed) this.cam = this.fixed; else for (const k of ['x', 'y', 'w']) this.cam[k] = ease(this.cam[k], goal[k], dt, k === 'w' ? 2.5 : 5);
		const cam = this.cam, z = w / cam.w;
		// Touch buttons: the finished picture sits a fixed distance higher in each room, so that the floor is above them. The camera itself knows nothing of it
		const usual = Math.max(near, 7.6 * aspect), floor = Math.min(...r.terrain.map(t => t.y + t.h)), feet = h / 2 + Math.max(up + 0.3, keep(-1e9, b.y + 0.8, b.h, usual / aspect / 2) - floor + 0.3) * w / usual;
		const mid = this.mid = h / 2 - (pad ? Math.max(0, feet - (h - pad.bottom * dpr)) : 0);
		const X = x => (x - cam.x) * z + w / 2, Y = y => mid - (y - cam.y) * z;

		g.setTransform(1, 0, 0, 1, 0, 0);
		const theme = themeOf(game.room), still = calm.matches ? 0 : this.clock;
		const air = g.createLinearGradient(0, 0, 0, h); air.addColorStop(0, theme.air[0]); air.addColorStop(1, theme.air[1]); g.fillStyle = air; g.fillRect(0, 0, w, h);
		// each(9, 0.22, draw): something every 9 tiles that moves at 0.22 of the camera's speed
		const each = (gap, back, draw, drift = 0) => { const at = cam.x * back - drift; for (let n = Math.floor((at - cam.w / 2) / gap) - 1; n <= (at + cam.w / 2) / gap + 1; ++n) draw(n, (n * gap - at) * z + w / 2, cam.y * z * back * 0.45); };
		this.glow(w / 2, h * 0.55, Math.max(w, h) * 0.55, theme.glow, 0.32, h * 0.6);
		this[theme.scene](each, theme, z, w, h, still);
		g.globalAlpha = 1;
		each(3.1, 0.5, (n, x, up) => { const y = h * (0.1 + 0.8 * Math.abs(Math.sin(n * 7.7))) + up + Math.sin(still * 0.4 + n) * z * 0.3; this.glow(x, y, z * (0.12 + 0.1 * Math.abs(Math.sin(n * 3.3))), theme.edge, 0.5); }, still * 0.08); // dust in the light
		// From here on: tiles, y up
		this.shake = ease(this.shake, 0, dt, 9); const jolt = calm.matches || this.steady || this.shake < 0.02 ? 0 : this.shake * 0.13 * z;
		g.setTransform(z, 0, 0, -z, w / 2 - cam.x * z + Math.sin(this.clock * 71) * jolt, mid + cam.y * z + Math.cos(this.clock * 83) * jolt);
		const box = (q, colour, round = 0) => { g.fillStyle = colour; g.beginPath(); g.roundRect(q.x, q.y, q.w, q.h, round); g.fill(); };
		const disc = (x, y, rx, colour, ry = rx) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
		const line = (ax, ay, bx, by, width, colour) => { g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
		const text = (words, x, y, size, colour) => { g.save(); g.translate(x, y); g.scale(1, -1); g.fillStyle = colour; g.font = `700 ${size}px Fredoka, ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(words, 0, size * CAP); g.restore(); };

		const seen = q => q.x < cam.x + cam.w / 2 + 1 && q.x + q.w > cam.x - cam.w / 2 - 1;
		const chip = (words, x, y, size = 0.42, colour = WHITE, rim = '#ffffff30') => { const half = wideOf(words) * size / 2 + 0.25; box({ x: x - half, y: y - size * 0.78, w: half * 2, h: size * 1.56 }, GLASS, size * 0.6); g.strokeStyle = rim; g.lineWidth = 0.04; g.stroke(); text(words, x, y, size, colour); };

		// Checkpoint beacons
		r.flags.forEach((f, n) => {
			if (!seen(f)) return;
			const on = s.flag > n, x = f.x + 0.4, c = on ? LIVE : '#9fb0d8', sway = calm.matches ? 0 : Math.sin(this.clock * 2 + n) * 0.06;
			box({ x: x - 0.22, y: f.y, w: 0.44, h: 0.16 }, STEEL, 0.06); line(x, f.y + 0.1, x, f.y + 2.15, 0.08, STEEL); this.glow(x, f.y + 2.2, on ? 0.9 : 0.4, c, on ? 0.9 : 0.4); disc(x, f.y + 2.2, 0.12, c);
			g.fillStyle = c + (on ? 'd0' : '60'); g.beginPath(); g.moveTo(x + 0.08, f.y + 2.05); g.lineTo(x + 1.05, f.y + 1.75 + sway); g.lineTo(x + 0.08, f.y + 1.42); g.fill();
		});
		// Door
		const e = r.exit;
		this.door = ease(this.door, s.collected ? 1 : 0, dt, 6);
		{ // a gate of light: two shutters slide apart once you have the spring
			const mx = e.x + e.w / 2, my = e.y + e.h / 2, open = this.door; this.glow(mx, my, 2.2, open > 0.5 ? '#ffe9a8' : '#ff9d8a', 0.35 + 0.5 * open);
			box({ x: e.x - 0.2, y: e.y, w: e.w + 0.4, h: e.h + 0.2 }, HULL, 0.3); g.strokeStyle = open > 0.5 ? '#ffe9a8' : CORAL; g.lineWidth = 0.07; g.stroke();
			g.save(); g.beginPath(); g.roundRect(e.x, e.y, e.w, e.h, 0.18); g.clip(); box(e, '#fff3cc');
			for (let k = 0; k < 4; ++k) { const t = (still * 0.35 + k / 4) % 1; g.globalAlpha = (1 - t) * 0.6; g.strokeStyle = '#ffb84d'; g.lineWidth = 0.08; g.beginPath(); g.ellipse(mx, my, e.w * 0.75 * t, e.h * 0.65 * t, 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
			for (const k of [-1, 1]) { const q = { x: k < 0 ? e.x - open * e.w / 2 : mx + open * e.w / 2, y: e.y, w: e.w / 2, h: e.h }; box(q, '#39446f'); box({ x: k < 0 ? q.x + q.w - 0.08 : q.x, y: q.y, w: 0.08, h: q.h }, CORAL); for (let j = 0; j < 4; ++j) box({ x: q.x + 0.1, y: q.y + 0.25 + j * 0.5, w: q.w - 0.25, h: 0.06 }, '#ffffff20'); }
			g.restore(); if (open < 0.4) this.gear(mx, my, 0.3, 8, BRASS, 0, HULL);
			chip(`${m.exitCount()} / ${m.rosterCount()}`, mx, e.y + e.h + 0.62, 0.45, open > 0.5 ? LIVE : WHITE);
		}
		if (r.relay) {
			const { pocket, chute, toss } = r.relay; this.tray = ease(this.tray ?? 0, m.trayHeld() ? 0 : 1, dt, 14);
			line(pocket.x, pocket.y - 0.4, chute.x, chute.y, 0.34, TEAL + '88');
			g.save(); g.translate(pocket.x, pocket.y - 0.35); g.rotate(-1.1 * this.tray); box({ x: -0.8, y: -0.06, w: 1.6, h: 0.12 }, TEAL, 0.05); g.restore();
			box({ x: toss.x + toss.w, y: toss.y, w: 1, h: toss.h }, INK);
		}
		const tint = n => typeof n === 'number' && n >= 0 ? NEON[n % NEON.length] : typeof n === 'string' && /^(belt|jelly|gum|fan|tint)/.test(n) ? n[0] === 'b' ? '#ffc65c' : n[0] === 'f' ? '#9ff0ff' : '#ff9ad6' : '#ffe58a';
		// Machines, between the last two steps like the toys. A dotted outline shows where each one goes
		r.platforms.forEach((p, n) => {
			const goal = { x: p.box.x + p.dx, y: p.box.y + p.dy, w: p.box.w, h: p.box.h }; if (!seen(goal) && !seen(p.box)) return;
			const c = tint(n), t = game.travelAt(n) / Math.hypot(p.dx, p.dy), q = { x: p.box.x + p.dx * t, y: p.box.y + p.dy * t, w: p.box.w, h: p.box.h }, soft = Math.min(0.12, q.h / 3), going = t > 0.001 && t < 0.999;
			if (t < 0.98) { g.globalAlpha = 0.5 * (1 - t); g.strokeStyle = c; g.lineWidth = 0.05; g.setLineDash([0.16, 0.2]); g.lineDashOffset = -still * 0.4; g.beginPath(); g.roundRect(goal.x, goal.y, goal.w, goal.h, soft); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
			const metal = g.createLinearGradient(0, q.y + q.h, 0, q.y); metal.addColorStop(0, '#6f80b3'); metal.addColorStop(Math.min(1, 0.5 / Math.max(0.5, q.h)), '#3c4a7c'); metal.addColorStop(1, '#27315a');
			box({ x: q.x - 0.06, y: q.y - 0.06, w: q.w + 0.12, h: q.h + 0.12 }, LINE, soft + 0.04); box(q, metal, soft); g.strokeStyle = '#0a1028a0'; g.lineWidth = 0.05; g.stroke();
			if (q.h > 1) { g.save(); g.clip(); for (let k = 0.55; k < q.h; k += 0.8) { const y = q.y + q.h - k, x = q.x + q.w / 2, a = Math.min(0.22, q.w * 0.3), up = Math.sign(p.dy || 1); g.globalAlpha = going ? 0.9 : 0.4; line(x - a, y - 0.1 * up, x, y + 0.08 * up, 0.06, c); line(x + a, y - 0.1 * up, x, y + 0.08 * up, 0.06, c); } g.globalAlpha = 1; g.restore(); }
			else if (q.w > 1.4 && q.h >= 0.25) for (const k of [0.18, 0.82]) disc(q.x + q.w * k, q.y + q.h * 0.4, 0.05, '#c7d3f2');
			if (q.w >= q.h) { this.glow(q.x + q.w / 2, q.y + q.h, q.w * 0.6, c, going ? 0.7 : 0.35, 0.35); box({ x: q.x + 0.06, y: q.y + q.h - 0.09, w: q.w - 0.12, h: 0.08 }, c, 0.04); }
			else { this.glow(q.x + q.w / 2, q.y + q.h / 2, 0.7, c, going ? 0.7 : 0.35, q.h * 0.6); box({ x: q.x + 0.05, y: q.y + 0.1, w: 0.07, h: q.h - 0.2 }, c, 0.03); box({ x: q.x + q.w - 0.12, y: q.y + 0.1, w: 0.07, h: q.h - 0.2 }, c, 0.03); }
			for (let i = 0; i < p.steps; ++i) disc(q.x + q.w / 2 + (i - (p.steps - 1) / 2) * 0.6, q.y + q.h / 2, 0.14, i < s.raftLevel ? LIVE : HULL);
		});
		// Star and moon blocks: full of light for the team they hold, only an outline for the other one
		const TEAM = ['#ffd94f', '#8fc4ff'], sign = (team, x, y, size, colour = TEAM[team]) => {
			g.fillStyle = colour; g.beginPath();
			if (team) { g.arc(x, y, size, 0.9, 5.38); g.arc(x + size * 0.62, y, size * 0.78, 4.1, 2.18, true); }
			else for (let i = 0; i < 10; ++i) { const a = Math.PI / 2 + i * Math.PI / 5, d = i & 1 ? size * 0.5 : size * 1.1; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
			g.fill();
		}, mine = game.seat >= 0 ? m.team(game.seat) : -1;
		for (const t of r.tints) if (seen(t)) {
			const team = m.tintTeam(t), c = TEAM[team], solid = mine < 0 || mine === team, flat = t.w > t.h; this.glow(t.x + t.w / 2, t.y + t.h / 2, t.w * 0.6 + 0.5, c, 0.5, t.h * 0.6 + 0.5);
			g.globalAlpha = solid ? 0.85 : 0.25; box(t, team ? '#2f5fae' : '#b07a1c', 0.12); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 0.07; if (!solid) g.setLineDash([0.25, 0.2]); g.beginPath(); g.roundRect(t.x + 0.03, t.y + 0.03, t.w - 0.06, t.h - 0.06, 0.1); g.stroke(); g.setLineDash([]);
			for (let k = 0.45; k < (flat ? t.w : t.h) - 0.2; k += 0.9) sign(team, flat ? t.x + k : t.x + t.w / 2, flat ? t.y + t.h / 2 : t.y + k, 0.17);
		}
		// Fans: a wheel in the floor, and lines of wind while it runs
		for (const f of r.fans) if (seen(f)) {
			const on = m.switched(f.name), x = f.x + f.w / 2; box({ x: f.x, y: f.y - 0.32, w: f.w, h: 0.36 }, HULL, 0.1);
			if (on) { const l = g.createLinearGradient(0, f.y, 0, f.y + f.h); l.addColorStop(0, '#bff4ff66'); l.addColorStop(1, '#bff4ff00'); g.fillStyle = l; g.fillRect(f.x, f.y, f.w, f.h); }
			for (let k = 0; k < 7; ++k) { const u = ((on ? still * 0.9 : 0) + k * 0.37) % 1, sx = f.x + 0.25 + (k * 0.71 % 1) * (f.w - 0.5), y = f.y + u * (f.h - 0.7); if (on) { g.globalAlpha = Math.sin(u * Math.PI) * 0.8; line(sx, y, sx, y + 0.6, 0.06, '#e6fbff'); } } g.globalAlpha = 1;
		}
		for (const real of r.terrain) {
			const t = real.y > b.y ? real : { ...real, y: real.y - 30, h: real.h + 30 }; // a tall phone sees below the room
			if (!seen(t)) continue;
			const low = Math.max(t.y, cam.y - (h - mid) / z - 1), top = t.y + t.h, left = Math.max(t.x, cam.x - cam.w / 2 - 2), right = Math.min(t.x + t.w, cam.x + cam.w / 2 + 2);
			const skin = g.createLinearGradient(0, top, 0, Math.max(t.y, top - 4)); skin.addColorStop(0, theme.body[0]); skin.addColorStop(1, theme.body[1]);
			box({ x: t.x - 0.07, y: t.y - 0.07, w: t.w + 0.14, h: t.h + 0.13 }, LINE, 0.14); box(t, skin, 0.1);
			this.ground(theme, { x: left, y: low, w: right - left, h: top - low }, t, top, still, { box, disc, line });
		}
		// Furniture that belongs to the chapter, only for looks: darker and without lights, so nobody takes it for a switch
		const busy = [...r.triggers.filter(t => t.box).map(t => t.box), ...r.hazards, ...r.belts, ...r.jellies, ...r.gums, ...r.fans, ...r.tints, r.exit, ...r.seesaws.flatMap(w => [w.stomp, w.pad]), ...r.platforms.flatMap(p => [p.box, { x: p.box.x + p.dx, w: p.box.w }]), ...r.flags.map(f => ({ x: f.x, w: 0.8 })), ...r.sweepers.map(w => ({ x: w.box.x, w: w.box.w + w.dx }))];
		for (const t of r.terrain) if (t.w > 3 && seen(t)) for (let n = Math.ceil((t.x + 0.8) / 2.6); n * 2.6 < t.x + t.w - 0.9; ++n) {
			const odd = Math.abs(Math.sin(n * 47.3 + t.y * 3.1)), x = n * 2.6 + odd - 0.5; if (odd < 0.35 || x < cam.x - cam.w / 2 - 1.5 || x > cam.x + cam.w / 2 + 1.5 || x > t.x + t.w - 0.8 || busy.some(b => x > b.x - 0.8 && x < b.x + b.w + 0.8) || r.terrain.some(q => q !== t && q.y > t.y + t.h - 0.1 && q.y < t.y + t.h + 2 && x > q.x - 0.8 && x < q.x + q.w + 0.8)) continue;
			this.prop(theme.scene, Math.floor(odd * 997) % 3, x, t.y + t.h, { box, disc, line }, still);
		}
		for (const f of r.fans) if (seen(f)) { const on = m.switched(f.name), x = f.x + f.w / 2, turn = on ? Math.cos(still * 16) : 0.8; box({ x: f.x - 0.05, y: f.y - 0.36, w: f.w + 0.1, h: 0.4 }, LINE, 0.12); box({ x: f.x + 0.04, y: f.y - 0.3, w: f.w - 0.08, h: 0.28 }, '#2a3a6b', 0.08); for (const k of [-1, 1]) disc(x + k * f.w * 0.21 * Math.abs(turn), f.y - 0.14, f.w * 0.21 * Math.abs(turn) + 0.05, on ? '#9ff0ff' : '#6d7fb0', 0.07); disc(x, f.y - 0.14, 0.09, BRASS); for (let k = 1; k < 8; ++k) box({ x: f.x + f.w * k / 8 - 0.02, y: f.y - 0.05, w: 0.04, h: 0.07 }, '#c7d3f2'); if (on) this.glow(x, f.y, 1.6, '#9ff0ff', 0.6, 0.6); }
		// Jelly wobbles and gum shines; switched to sugar it turns pale and dull
		for (const b of r.jellies) if (seen(b)) {
			const on = m.switched(b.name), near = here.some(({ p }) => p.x > b.x - 0.3 && p.x < b.x + b.w + 0.3 && p.y - b.y < 0.5 && p.y > b.y - 0.1), w = this.wobble = ease(this.wobble ?? 0, near ? 1 : 0, dt, 16), high = 0.34 - 0.2 * w + Math.sin(still * 3) * 0.02;
			this.glow(b.x + b.w / 2, b.y + 0.2, b.w * 0.8, on ? LIVE : '#8fdcff', 0.7, 1); g.fillStyle = LINE; g.beginPath(); g.moveTo(b.x - 0.07, b.y - 0.06); g.bezierCurveTo(b.x, b.y + high * 1.75, b.x + b.w, b.y + high * 1.75, b.x + b.w + 0.07, b.y - 0.06); g.fill();
			g.fillStyle = on ? '#7dffc4' : '#8fdcff'; g.beginPath(); g.moveTo(b.x, b.y); g.bezierCurveTo(b.x + 0.1, b.y + high * 1.6, b.x + b.w - 0.1, b.y + high * 1.6, b.x + b.w, b.y); g.fill(); g.strokeStyle = '#ffffffb0'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(b.x + 0.5, b.y + high * 0.72); g.quadraticCurveTo(b.x + b.w * 0.35, b.y + high * 1.08, b.x + b.w * 0.5, b.y + high * 1.04); g.stroke();
			for (const k of [0.3, 0.7]) { const u = b.y + 1.5 + (still * 0.8 + k) % 1 * 0.5; line(b.x + b.w * k - 0.15, u, b.x + b.w * k, u + 0.15, 0.07, '#ffffff90'); line(b.x + b.w * k + 0.15, u, b.x + b.w * k, u + 0.15, 0.07, '#ffffff90'); }
		}
		for (const b of r.gums) if (seen(b)) {
			const dry = m.switched(b.name), c = dry ? '#ffe9f5' : '#ff2f9e'; box({ x: b.x - 0.05, y: b.y - 0.34, w: b.w + 0.1, h: 0.42 }, LINE, 0.18); box({ x: b.x, y: b.y - 0.3, w: b.w, h: 0.34 }, c, 0.16);
			for (let k = 0; k < b.w * 2; ++k) { const x = b.x + 0.25 + k * 0.5, u = Math.abs(Math.sin(k * 5.3)); if (dry) disc(x, b.y - 0.12 - u * 0.1, 0.035, ['#ff7ac8', '#7fd8ff', '#ffd25e'][k % 3]); else { const pop = (still * 0.5 + u * 3) % 1; disc(x, b.y + 0.02, 0.1 * pop + 0.03, '#ff86c8'); disc(x - 0.02, b.y + 0.05 + 0.04 * pop, 0.03, '#ffffffc0'); } }
			if (!dry) for (const { x, y, p } of here) if (p.support === 0 && Math.abs(y - b.y) < 0.1 && x > b.x && x < b.x + b.w) for (const k of [-0.25, 0.05, 0.28]) line(x + k * 1.5, b.y, x + k * 0.8, b.y + 0.24, 0.07, '#ff5fb4');
		}
		// Moving belts: the arrows run the way you will be carried
		for (const b of r.belts) if (seen(b)) {
			const v = m.beltSpeed(b), c = v === b.speed ? DANGER : LIVE, way = Math.sign(v); box({ x: b.x, y: b.y - 0.3, w: b.w, h: 0.3 }, '#10172f', 0.12); this.glow(b.x + b.w / 2, b.y, b.w * 0.55, c, 0.5, 0.5);
			g.save(); g.beginPath(); g.rect(b.x + 0.1, b.y - 0.3, b.w - 0.2, 0.3); g.clip(); const move = calm.matches ? 0 : ((this.clock * v) % 0.8 + 0.8) % 0.8; for (let x = b.x - 0.8 + move; x < b.x + b.w + 0.8; x += 0.8) { line(x, b.y - 0.24, x + 0.13 * way, b.y - 0.15, 0.07, c); line(x + 0.13 * way, b.y - 0.15, x, b.y - 0.06, 0.07, c); } g.restore(); box({ x: b.x, y: b.y - 0.035, w: b.w, h: 0.035 }, c);
		}
		// Cables: from every switch to the thing it moves. They light up and run while the switch is on
		const placed = new Set();
		r.triggers.forEach((t, n) => {
			if (!t.box) return;
			const belt = [...r.belts, ...r.jellies, ...r.gums, ...r.fans, ...r.tints].find(b => b.name === t.platform), p = belt ? { box: { ...belt, h: 0 } } : r.platforms[t.platform]; if (!p) return;
			const a = t.box.x + t.box.w / 2, z0 = p.box.x + p.box.w / 2, y = t.box.y - 0.42 - (n % 3) * 0.13, on = m.on(n), c = tint(t.platform); if (!seen({ x: Math.min(a, z0), w: Math.abs(a - z0) })) return;
			const end = p.box.y + p.box.h < y ? p.box.y + p.box.h : p.box.y > y ? p.box.y : y, path = () => { g.beginPath(); g.moveTo(a, t.box.y); g.lineTo(a, y); g.lineTo(z0, y); g.lineTo(z0, end); g.stroke(); };
			g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#080d2299'; g.lineWidth = 0.13; path(); g.strokeStyle = c + (on ? 'ff' : '55'); g.lineWidth = 0.05; path();
			if (on) { g.strokeStyle = c + '50'; g.lineWidth = 0.2; path(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.09; g.setLineDash([0.01, 0.9]); g.lineDashOffset = -still * 3; path(); g.setLineDash([]); }
		});
		// Pads and levers, in the colour of the thing they move
		r.triggers.forEach((t, n) => {
			if (!t.box || placed.has(t.box.x + ',' + t.box.y) || !seen(t.box)) return;
			placed.add(t.box.x + ',' + t.box.y);
			const on = m.on(n), q = t.box, c = tint(t.platform), x = q.x + q.w / 2;
			this.levers[n] = ease(this.levers[n] ?? 0, on, dt, 14);
			const k = this.levers[n];
			if (t.kind === 'crowd') { g.globalAlpha = on ? 0.35 : 0.16; box({ ...q, h: Math.min(q.h, 1.6) }, c, 0.2); g.globalAlpha = 1; chip(on ? 'Go!' : 'Everyone here', x, q.y + 2.1, 0.4, on ? LIVE : WHITE); }
			else if (t.kind === 'latch' || t.kind === 'arm') { // leans to the side it was pushed: green light on, red light off
				const way = t.way || 1, lean = (0.62 - 1.24 * k) * way, hx = x - Math.sin(lean) * 0.95, hy = q.y + 0.18 + Math.cos(lean) * 0.95, lit = on ? LIVE : DANGER;
				line(x, q.y + 0.18, hx, hy, 0.13, '#c7d3f2'); this.glow(hx, hy, 0.6, lit, 0.8); disc(hx, hy, 0.19, lit); disc(hx - 0.05, hy + 0.06, 0.06, '#ffffffc0');
				box({ x: x - 0.45, y: q.y, w: 0.9, h: 0.26 }, HULL, 0.1); g.strokeStyle = c; g.lineWidth = 0.05; g.stroke(); disc(x + 0.28 * way, q.y + 0.13, 0.06, on ? LIVE : '#40507d'); disc(x - 0.28 * way, q.y + 0.13, 0.06, on ? '#40507d' : DANGER);
			}
			else {
				if (t.platform === 'light') { const a = q.x + q.w + 0.25, glows = m.lit(); line(a, q.y, a, q.y + 1.5, 0.08, STEEL); if (glows) this.glow(a, q.y + 1.75, 1.5, '#fff0b0'); disc(a, q.y + 1.75, 0.25, glows ? '#fff3b8' : '#5a6791'); g.strokeStyle = STEEL; g.lineWidth = 0.05; g.stroke(); }
				if (t.kind === 'heavy') { const have = Math.min(m.weight(t), t.need); chip(`${have} / ${t.need}`, x, q.y + 2.05, 0.42, have >= t.need ? LIVE : WHITE, have >= t.need ? LIVE : '#ffffff30'); }
				if (k > 0.05) { const l = g.createLinearGradient(0, q.y, 0, q.y + 1.3); l.addColorStop(0, c + '80'); l.addColorStop(1, c + '00'); g.globalAlpha = k; g.fillStyle = l; g.fillRect(q.x, q.y + 0.05, q.w, 1.25); g.globalAlpha = 1; }
				box({ x: q.x - 0.1, y: q.y - 0.02, w: q.w + 0.2, h: 0.1 }, HULL, 0.04); box({ x: q.x, y: q.y + 0.04, w: q.w, h: 0.2 - 0.14 * k }, c, 0.06); box({ x: q.x + 0.1, y: q.y + 0.17 - 0.14 * k, w: q.w - 0.2, h: 0.04 }, '#ffffffb0', 0.02);
			}
		});
		for (const t of r.mats) box({ x: t.x, y: t.y - 0.02, w: t.w, h: 0.08 }, CORAL + '99', 0.04);
		for (const t of r.hazards) if (seen(t)) { // spikes, lit from below
			this.glow(t.x + t.w / 2, t.y + 0.15, t.w * 0.7, DANGER, 0.6, 0.6); box({ x: t.x, y: t.y, w: t.w, h: 0.1 }, DANGER, 0.05);
			for (let n = Math.max(2, Math.round(t.w / 0.32)), i = 0; i < n; ++i) { const x = t.x + (i + 0.5) * t.w / n; g.fillStyle = i % 2 ? '#f0f4ff' : '#c3cee9'; g.beginPath(); g.moveTo(x - 0.1, t.y + 0.08); g.lineTo(x + 0.1, t.y + 0.08); g.lineTo(x, t.y + t.h + 0.06); g.fill(); }
		}
		// Sweeping brushes: jump over
		r.sweepers.forEach((_, n) => {
			const q = m.sweeperBox(n, s.tick + game.part());
			if (!seen(q)) return;
			const w0 = r.sweepers[n]; g.globalAlpha = 0.35; g.setLineDash([0.12, 0.2]); line(w0.box.x, w0.box.y + 0.03, w0.box.x + w0.dx + w0.box.w, w0.box.y + w0.dy + 0.03, 0.05, DANGER); g.setLineDash([]); g.globalAlpha = 1; // how far it goes
			this.glow(q.x + q.w / 2, q.y + 0.4, 1.1, DANGER, 0.7); // a cleaning robot with one watchful eye
			for (let i = 0; i < 6; ++i) line(q.x + 0.1 + i * 0.12, q.y + 0.2, q.x + 0.1 + i * 0.12 + Math.sin(still * 20 + i) * 0.04, q.y + 0.03, 0.05, '#ffd9d0');
			box({ x: q.x, y: q.y + 0.18, w: q.w, h: q.h - 0.22 }, '#e2506a', 0.26); box({ x: q.x + 0.1, y: q.y + 0.46, w: q.w - 0.2, h: 0.3 }, '#1b1230', 0.14); disc(q.x + q.w / 2 + Math.sin(still * 1.6) * 0.14, q.y + 0.61, 0.08, '#fff');
		});
		// Seesaws: the end with the arrow is the one that flies
		r.seesaws.forEach(({ stomp, pad }, n) => {
			const ax = stomp.x + stomp.w / 2, bx = pad.x + pad.w / 2, y = pad.y, down = here.some(({ p }) => p.support === 0 && Math.abs(p.x - ax) < stomp.w / 2 + 0.35 && Math.abs(p.y - y) < 0.1);
			const t = this.tilt[n] = ease(this.tilt[n] ?? 0, down ? 1 : 0, dt, 18), l = 0.06 + 0.2 * (1 - t), k = 0.06 + 0.2 * t;
			this.glow(bx, y + 0.2, pad.w * 0.7, BRASS, 0.6, 0.5); this.glow(ax, y + 0.2, stomp.w * 0.7, CORAL, 0.5, 0.5); g.fillStyle = STEEL; g.beginPath(); g.moveTo((ax + bx) / 2 - 0.35, y); g.lineTo((ax + bx) / 2 + 0.35, y); g.lineTo((ax + bx) / 2, y + 0.24); g.fill();
			line(stomp.x + (ax < bx ? 0 : stomp.w), y + l, pad.x + (ax < bx ? pad.w : 0), y + k, 0.13, '#c7d3f2'); line(stomp.x + 0.1, y + l + 0.03, stomp.x + stomp.w - 0.1, y + l + 0.02, 0.15, CORAL); line(pad.x + 0.1, y + k + 0.02, pad.x + pad.w - 0.1, y + k + 0.03, 0.15, BRASS);
			g.globalAlpha = 0.55; const up = calm.matches ? 0 : (this.clock * 0.8 % 1) * 0.5;
			for (const [x, s, c] of [[bx, 1, BRASS], [ax, -1, CORAL]]) { const m0 = y + 2.1 + up * s; g.fillStyle = c; g.beginPath(); g.moveTo(x - 0.22, m0); g.lineTo(x + 0.22, m0); g.lineTo(x, m0 + 0.3 * s); g.fill(); }
			g.globalAlpha = 1;
		});
		// Hidden cogs
		r.cogs.forEach((k, n) => { const x = k.x + 0.3, y = k.y + 0.3, got = s.cogs >> n & 1, bob = calm.matches ? 0 : Math.sin(this.clock * 2 + n) * 0.06; if (got) return; this.glow(x, y + bob, 0.95, '#ffd25e', 0.7); this.gear(x, y + bob, 0.33, 8, '#ffcf5c', this.clock * 0.8, '#6b4a14'); });
		// The rubber band: hangs when slack, gets thin and red and trembles when stretched
		if (r.ribbon) here.forEach(a => {
			const d = here.find(q => q.i === m.neighbour(a.i));
			if (!d) return;
			const len = Math.hypot(d.x - a.x, d.y - a.y), slack = Math.max(0, 1 - len / r.ribbon), tight = Math.max(0, Math.min(1, (len / r.ribbon - 0.8) / 0.7)), hum = calm.matches ? 0 : Math.sin(this.clock * 55) * 0.05 * tight;
			const curve = (wide, colour) => { g.strokeStyle = colour; g.lineCap = 'round'; g.lineWidth = wide; g.beginPath(); g.moveTo(a.x, a.y + 0.42); g.quadraticCurveTo((a.x + d.x) / 2, Math.min(a.y, d.y) * 0.5 + Math.max(a.y, d.y) * 0.5 + 0.42 - slack * 0.75 + hum, d.x, d.y + 0.42); g.stroke(); };
			const wide = 0.2 - 0.1 * tight; curve(wide + 0.2, '#ff8fa030'); curve(wide + 0.07, '#4a1530a0'); curve(wide, `rgb(${240 - 20 * tight}, ${140 - 70 * tight}, ${120 - 40 * tight})`); curve(wide * 0.3, '#ffffff70');
		});
		r.chases.forEach((k, n) => { const x = m.chaserAt(n, s.tick + game.part()); if (x !== null && x > cam.x - cam.w / 2 - 4) this.bunny(x, here.length ? Math.min(...here.map(a => a.y)) : 0, still, { box, disc, line }); });
		// Toys
		const floorUnder = (x, y) => Math.max(-99, ...r.terrain.filter(t => x > t.x && x < t.x + t.w && t.y + t.h <= y + 0.1).map(t => t.y + t.h), ...r.platforms.map((p, n) => m.platformBox(n)).filter(t => x > t.x && x < t.x + t.w && t.y + t.h <= y + 0.1).map(t => t.y + t.h));
		for (const a of here) if (!a.p.inExit) { // a soft shadow on whatever is below
			const f = floorUnder(a.x, a.y), high = a.y - f; if (high < 6) { g.globalAlpha = Math.max(0.1, 1 - high / 6); disc(a.x, f, 0.42 - high * 0.03, '#04081c80', 0.08); g.globalAlpha = 1; }
			if (a.p.thrown || a.p.vy > 13) { if (Math.random() < dt * 40) this.bits.push({ x: a.x, y: a.y + 0.4, vx: 0, vy: 2, age: 0, life: 0.45, c: COLOURS[a.i], s: 0.13 }); }
		}
		for (const a of here) if (!a.p.inExit) { this.toy(a, dt, { box, disc, line, text }); if (r.tints.length) { const q = m.team(a.i); disc(a.x + 0.42, a.y + 0.16, 0.21, '#141b3d'); sign(q, a.x + 0.42, a.y + 0.16, 0.14); } }
		// Somebody on your head: show where a throw would send them
		const me = here.find(a => a.i === game.seat);
		if (me && !me.p.inExit) {
			const rider = here.find(a => a.p.support === 32 + me.i);
			if (rider) {
				for (let t = 0.08; t < 0.95; t += 0.075) { g.globalAlpha = 0.75 - t * 0.55; disc(rider.x + me.p.facing * 10 * t, rider.y + 0.45 + 14 * t - 18 * t * t, 0.09, '#fff'); }
				g.globalAlpha = 1; chip(matchMedia('(pointer: coarse)').matches ? 'throw' : 'E  throw', me.x, me.y - 0.56, 0.38);
			}
			else if (r.triggers.some(t => t.kind === 'latch' && Math.abs(me.x - t.box.x - t.box.w / 2) < 0.8 && Math.abs(me.y - t.box.y) < 0.6)) chip(matchMedia('(pointer: coarse)').matches ? 'flip' : 'E  flip', me.x, me.y - 0.56, 0.38);
		}
		for (const a of here) if (a.p.five > 0) { const wave = Math.sin(this.clock * 18) * 0.05; line(a.x + a.p.facing * 0.3, a.y + 0.55, a.x + a.p.facing * 0.5, a.y + 1.05 + wave, 0.13, CREAM); disc(a.x + a.p.facing * 0.5, a.y + 1.12 + wave, 0.15, COLOURS[a.i]); }
		// The mainspring
		if (!s.collected) {
			let at = m.itemAt();
			if (s.relay === CARRIED && s.carrier >= 0) { const d = game.at(s.carrier); at = { x: d.x, y: d.y + 0.65 * H }; }
			const bob = calm.matches || s.relay ? 0 : Math.sin(this.clock * 2.5) * 0.07;
			this.glow(at.x, at.y + bob, 1.5, '#ffd25e', 0.8); g.strokeStyle = '#fff0b8b0'; g.lineWidth = 0.05; for (const k of [0, 1]) { g.beginPath(); g.ellipse(at.x, at.y + bob, 0.55, 0.2, still * (k ? -0.9 : 1.2) + k, 0, 7); g.stroke(); }
			for (let i = 0; i < 4; ++i) disc(at.x, at.y + bob - 0.22 + i * 0.15, 0.32 - i * 0.05, i % 2 ? '#ffd777' : BRASS, 0.09);
			if (!m.itemOpen()) for (let i = -2; i <= 2; ++i) line(at.x + i * 0.26, at.y - 0.45, at.x + i * 0.26, at.y + 0.45, 0.06, WALNUT);
		}
		if (title) this.parade(dt, { box, disc, line, text });
		// Confetti and dust
		if (this.party > 0 && s.cleared) { this.party -= dt; if (!calm.matches && this.bits.length < 200) for (let i = 0; i < 2; ++i) this.bits.push({ x: cam.x + (Math.random() - 0.5) * cam.w, y: cam.y + cam.w / aspect * 0.55, vx: (Math.random() - 0.5) * 2, vy: -1, age: 0, life: 2.6, c: COLOURS[Math.random() * 10 | 0], s: 0.13 + Math.random() * 0.1, slow: 1 }); }
		this.bits = this.bits.filter(q => (q.age += dt) < q.life);
		for (const q of this.bits) { q.vy = q.slow ? Math.max(-3.2, q.vy - 5 * dt) : q.vy - (q.dust ? 2 : 14) * dt; if (q.slow) q.x += Math.sin(q.age * 5 + q.s * 90) * dt; q.x += q.vx * dt; q.y += q.vy * dt; g.globalAlpha = (1 - q.age / q.life) * (q.dust ? 0.45 : 1); if (q.dust) disc(q.x, q.y, q.s * (0.6 + q.age / q.life), q.c); else box({ x: q.x, y: q.y, w: q.s, h: q.s * (q.slow ? 0.35 + 0.65 * Math.abs(Math.sin(q.age * 7 + q.s * 50)) : 1) }, q.c, 0.03); }
		g.globalAlpha = 1;
		// Dark rooms: everybody keeps a small glow, and a held lamp lights it all
		this.dark = ease(this.dark, m.lit() ? 0 : 1, dt, m.lit() ? 9 : 5);
		if (r.dark && this.dark > 0.01) {
			const q = this.shade, d = q.getContext('2d'), k = 0.25; if (q.width !== Math.ceil(w * k) || q.height !== Math.ceil(h * k)) { q.width = Math.ceil(w * k); q.height = Math.ceil(h * k); }
			d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, q.width, q.height); d.fillStyle = '#050818f0'; d.fillRect(0, 0, q.width, q.height); d.globalCompositeOperation = 'destination-out';
			const hole = (x, y, size, much) => { const px = X(x) * k, py = Y(y) * k, l = d.createRadialGradient(px, py, 0, px, py, size * z * k); l.addColorStop(0, `rgba(0,0,0,${much})`); l.addColorStop(0.5, `rgba(0,0,0,${much * 0.8})`); l.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = l; d.fillRect(0, 0, q.width, q.height); };
			for (const a of here) hole(a.x, a.y + 0.5, 2.6, 0.95);
			for (const t of r.triggers) if (t.platform === 'light') hole(t.box.x + t.box.w / 2, t.box.y + 0.5, 1.5, 0.8);
			hole(e.x + e.w / 2, e.y + 1.2, 1.8, 0.5);
			g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = this.dark; g.drawImage(q, 0, 0, w, h); g.restore();
		}
		this.words = this.words.filter(q => (q.age += dt) < 1.4);
		for (const q of this.words) { g.globalAlpha = Math.min(1, (1.4 - q.age) * 2.5); const y = q.y + q.age * 0.6; g.strokeStyle = '#0c1430'; g.lineJoin = 'round'; g.save(); g.translate(q.x, y); g.scale(1, -1); g.font = '800 0.62px Fredoka, ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 0.16; g.strokeText(q.words, 0, 0.62 * CAP); g.restore(); text(q.words, q.x, y, 0.62, '#ffe9a8'); g.globalAlpha = 1; }
		this.says = this.says.filter(q => (q.age += dt) < 1.8);
		for (const q of this.says) { const a = here.find(d => d.i === q.i); if (!a) continue; chip(SAY[q.k], a.x, a.y + 2.1, 0.46, WHITE, COLOURS[a.i]); }
		// A found cog flies up to the counter
		this.flies = this.flies.filter(q => (q.age += dt) < 0.75);
		for (const q of this.flies) { const k = Math.min(1, q.age / 0.7), e = k * k * (3 - 2 * k), tx = cam.x, ty = cam.y + (mid - 36 * dpr) / z; this.glow(q.x + (tx - q.x) * e, q.y + (ty - q.y) * e + Math.sin(k * Math.PI) * 0.8, 0.8, '#ffd25e', 0.8); this.gear(q.x + (tx - q.x) * e, q.y + (ty - q.y) * e + Math.sin(k * Math.PI) * 0.8, 0.36 - 0.14 * k, 8, '#ffcf5c', k * 9, '#6b4a14'); }
		g.setTransform(1, 0, 0, 1, 0, 0); if (this.edgeFor !== w + 'x' + h) { this.edgeFor = w + 'x' + h; this.edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.55, w / 2, h / 2, Math.hypot(w, h) * 0.56); this.edge.addColorStop(0, '#04081c00'); this.edge.addColorStop(1, '#04081c70'); } g.fillStyle = this.edge; g.fillRect(0, 0, w, h);
	}

	// ---- What is far away in each chapter. All of it slow and quiet, so the toys stand out
	lamps(each, z, h, colours, still) {
		const g = this.g, top = n => h * 0.03 + Math.abs(Math.sin(n * 0.7)) * z * 0.25; g.lineCap = 'round';
		each(2.4, 0.4, (n, x) => { const y = top(n), c = colours[((n % colours.length) + colours.length) % colours.length]; g.strokeStyle = '#080c22'; g.lineWidth = z * 0.05; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + z * 1.2, y + z * 0.65, x + z * 2.4, top(n + 1)); g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + z * 0.25); g.stroke();
			this.glow(x, y + z * 0.45, z * 0.9, c, 0.6 + 0.2 * Math.sin(still * 0.8 + n)); g.fillStyle = '#080c22'; g.fillRect(x - z * 0.09, y + z * 0.18, z * 0.18, z * 0.14); g.fillStyle = c; g.beginPath(); g.ellipse(x, y + z * 0.46, z * 0.15, z * 0.19, 0, 0, 7); g.fill(); g.fillStyle = '#ffffffc0'; g.beginPath(); g.arc(x - z * 0.05, y + z * 0.4, z * 0.045, 0, 7); g.fill(); });
	}
	gears(each, { distant, air, edge }, z, w, h, still) {
		const turn = still * 0.12, g = this.g;
		each(9, 0.22, (n, x, up) => { const y = h * (n & 1 ? 0.36 : 0.52) + up, way = n & 1 ? 1 : -1; this.gear(x, y, z * 2.5, 14, distant + '48', turn * way, air[0]); g.strokeStyle = edge + '45'; g.lineWidth = z * 0.05; g.beginPath(); g.arc(x, y, z * 1.55, turn * way, turn * way + 4.4); g.stroke(); this.gear(x + z * 3.55, y - z * 1.5, z * 1.35, 9, distant + '38', -turn * 1.6 * way, air[0]); this.glow(x, y, z * 1.1, edge, 0.35); });
		this.lamps(each, z, h, ['#7df5dc', '#ffd98a', '#ff9d8a'], still);
	}
	bands(each, { distant, edge }, z, w, h, still) {
		const g = this.g; g.lineCap = 'round';
		each(8, 0.2, (n, x, up) => { // balls of light, wound with rings
			const y = h * (n & 1 ? 0.62 : 0.4) + up, r = z * (n & 1 ? 1.5 : 2.1); this.glow(x, y, r * 1.7, edge, 0.35); g.fillStyle = distant + '40'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
			for (let k = 0; k < 5; ++k) { g.strokeStyle = ['#ffd6e450', '#ff8fb455', '#ffd9a860'][k % 3]; g.lineWidth = z * 0.09; g.beginPath(); g.ellipse(x, y, r * 1.12, r * (0.18 + 0.15 * k), k * 0.8 + still * 0.07 * (n & 1 ? 1 : -1), 0, 7); g.stroke(); }
		});
		each(7, 0.4, (n, x) => { const y = h * 0.09, sag = z * (1.5 + Math.sin(still * 0.8 + n) * 0.12), c = ['#ff9fbd', '#8ff0e0', '#ffd27a'][((n % 3) + 3) % 3]; for (const [wide, much] of [[0.3, '28'], [0.06, 'c0']]) { g.strokeStyle = c + much; g.lineWidth = z * wide; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + z * 3.5, y + sag, x + z * 7, y); g.stroke(); } this.glow(x, y, z * 0.5, c); });
	}
	doors(each, { distant, edge }, z, w, h, still) {
		const g = this.g;
		each(5, 0.25, (n, x, up) => { // a long corridor of sliding doors
			const y = h * 0.68 + up, a = z * 1.05, tall = z * 3, open = ((n % 4) + 4) % 4 === 1, c = open ? '#ffe9a8' : edge; g.fillStyle = distant + '38'; g.beginPath(); g.roundRect(x - a - z * 0.2, y - tall - z * 0.2, a * 2 + z * 0.4, tall + z * 0.2, [z * 0.5, z * 0.5, 0, 0]); g.fill();
			if (open) this.glow(x, y - tall / 2, z * 2.6, c, 0.5); g.fillStyle = open ? '#ffe9a888' : '#1b164288'; g.beginPath(); g.roundRect(x - a, y - tall, a * 2, tall, [z * 0.35, z * 0.35, 0, 0]); g.fill(); g.strokeStyle = c + '70'; g.lineWidth = z * 0.05; g.stroke(); if (!open) { g.beginPath(); g.moveTo(x, y - tall); g.lineTo(x, y); g.stroke(); }
			g.globalAlpha = 0.6 + 0.2 * Math.sin(still * 0.9 + n); this.glow(x + z * 2.5, y - tall * 0.75, z * 0.8, '#c9b6ff'); g.globalAlpha = 1; g.fillStyle = '#efe8ffb0'; g.fillRect(x + z * 2.42, y - tall * 0.75 - z * 0.3, z * 0.16, z * 0.6);
		});
		this.lamps(each, z, h, ['#cbb8ff', '#9ad0ff', '#ffb8dc'], still);
	}
	night(each, { distant }, z, w, h, still) {
		const g = this.g;
		each(1.7, 0.06, (n, x, up) => { const y = h * (0.08 + 0.5 * Math.abs(Math.sin(n * 12.9))) + up, r = z * (0.05 + 0.05 * Math.abs(Math.sin(n * 7.3))); g.globalAlpha = 0.5 + 0.35 * Math.sin(still * 0.7 + n * 2); g.fillStyle = '#e8efff'; g.beginPath(); g.arc(x, y, r * 0.7, 0, 7); g.fill(); });
		g.globalAlpha = 1; const mx = w * 0.78, my = h * 0.2, r = Math.min(w, h) * 0.075; this.glow(mx, my, r * 3.4, '#cfe0ff', 0.6); g.fillStyle = '#f2f5ff'; g.beginPath(); g.arc(mx, my, r, 0.6, 4.2); g.arc(mx + r * 0.42, my - r * 0.3, r * 0.82, 3.7, 1.0, true); g.fill();
		for (const [gap, back, tint, size] of [[3.1, 0.12, '#1c2c62', 1.35], [4.2, 0.24, distant, 1]]) each(gap, back, (n, x, up) => { // a sleeping city
			const tall = z * size * (2.4 + 2.6 * Math.abs(Math.sin(n * 5.1 + gap))), y = h * 0.82 + up, a = z * gap * 0.42; g.fillStyle = tint; g.beginPath(); g.roundRect(x - a, y - tall, a * 2, tall + h, z * 0.18); g.fill(); g.fillRect(x - z * 0.03, y - tall - z * 0.6, z * 0.06, z * 0.6); this.glow(x, y - tall - z * 0.62, z * 0.3, '#ff8fa8', 0.5 + 0.4 * Math.sin(still * 1.3 + n));
			for (let j = 0; j < 5; ++j) for (let k = -1; k < 2; ++k) if (Math.sin(n * 9.1 + j * 5.3 + k * 3.7) > 0.45 && (j + 1) * 0.75 * z < tall) { g.fillStyle = k ? '#ffe3a890' : '#9fd0ff80'; g.fillRect(x + k * a * 0.55 - z * 0.14, y - tall + z * (0.4 + j * 0.75), z * 0.28, z * 0.34); }
		});
	}
	sky(each, { edge }, z, w, h, still) {
		const g = this.g, cloud = (x, y, r) => { g.beginPath(); for (const [a, b, c] of [[-1.3, 0, 0.6], [-0.5, -0.45, 0.85], [0.5, -0.3, 0.75], [1.3, 0.05, 0.5]]) { g.moveTo(x + (a + c) * r, y + b * r); g.arc(x + a * r, y + b * r, c * r, 0, 7); } g.roundRect(x - 1.75 * r, y - 0.05 * r, 3.5 * r, 0.6 * r, 0.3 * r); g.fill(); };
		g.fillStyle = '#ffffff20'; each(7, 0.12, (n, x, up) => cloud(x, h * (0.2 + 0.32 * Math.abs(Math.sin(n * 3.7))) + up, z * 0.9), still * 0.12);
		each(13, 0.2, (n, x, up) => { // little airships
			const y = h * (0.28 + 0.2 * Math.abs(Math.sin(n * 2.3))) + up + Math.sin(still * 0.5 + n) * z * 0.2, r = z * 1.2, c = ['#ff9d8a', '#ffd27a', '#c9a8ff'][((n % 3) + 3) % 3]; this.glow(x, y, r * 2.2, c, 0.35); g.globalAlpha = 0.75; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.5, r * 0.72, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff50'; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.25, r * 0.95, r * 0.25, 0, 0, 7); g.fill();
			g.fillStyle = c; g.beginPath(); g.moveTo(x - r * 1.25, y); g.lineTo(x - r * 1.95, y - r * 0.5); g.lineTo(x - r * 1.95, y + r * 0.5); g.fill(); g.fillStyle = '#20386a'; g.beginPath(); g.roundRect(x - r * 0.45, y + r * 0.68, r * 0.9, r * 0.3, r * 0.12); g.fill(); g.fillStyle = '#ffe9a8'; for (const k of [-0.25, 0, 0.25]) g.fillRect(x + r * k - r * 0.05, y + r * 0.76, r * 0.1, r * 0.1); g.globalAlpha = 1;
		}, still * 0.05);
		g.fillStyle = '#ffffff50'; each(5.2, 0.34, (n, x, up) => cloud(x, h * (0.84 + 0.08 * Math.sin(n * 4.1)) + up, z * 1.5), still * 0.2);
	}
	gum(each, { distant, edge }, z, w, h, still) {
		const g = this.g; g.lineCap = 'round';
		each(5.5, 0.16, (n, x, up) => { // hills of ice cream
			const r = z * (2.6 + 1.3 * Math.abs(Math.sin(n * 3.3))), y = h * 0.92 + up; g.fillStyle = n & 1 ? '#ff8ccb70' : '#e0408f70'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#ffffff40'; g.lineWidth = z * 0.12; g.beginPath(); g.arc(x, y, r * 0.86, 3.6, 4.6); g.stroke();
		});
		each(7.5, 0.26, (n, x, up) => { // giant lollipops
			const y = h * (0.36 + 0.14 * Math.abs(Math.sin(n * 2.1))) + up, r = z * (1.1 + 0.4 * Math.abs(Math.sin(n * 4.7))); g.strokeStyle = '#ffe3f2a0'; g.lineWidth = z * 0.18; g.beginPath(); g.moveTo(x, y + r); g.lineTo(x, h); g.stroke(); this.glow(x, y, r * 1.8, '#ffc2e6', 0.4); g.fillStyle = ['#ff2f9e', '#ff77c2', '#d81f86'][((n % 3) + 3) % 3]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
			g.strokeStyle = '#fff0f8c0'; g.lineWidth = z * 0.17; g.beginPath(); for (let a = 0; a < 13; a += 0.3) g.lineTo(x + Math.cos(a + still * 0.15) * r * a / 14, y + Math.sin(a + still * 0.15) * r * a / 14); g.stroke();
		});
		each(3.7, 0.36, (n, x, up) => { // bubbles going up
			const r = z * (0.25 + 0.4 * Math.abs(Math.sin(n * 6.1))), go = (still * 0.035 + Math.abs(Math.sin(n * 9.7))) % 1, y = h * (1.1 - 1.25 * go) + up, sway = x + Math.sin(still * 0.6 + n) * z * 0.3; g.fillStyle = '#ffffff26'; g.beginPath(); g.arc(sway, y, r, 0, 7); g.fill(); g.strokeStyle = edge + 'b0'; g.lineWidth = z * 0.05; g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(sway, y, r * 0.7, 3.5, 4.4); g.stroke();
		});
		this.lamps(each, z, h, ['#ffffff', '#ff9ad6', '#ffe27a'], still);
	}
	fair(each, { edge }, z, w, h, still) {
		const g = this.g; g.lineCap = 'round';
		each(17, 0.14, (n, x, up) => { // a big wheel, turning slowly
			const y = h * 0.44 + up, r = z * 3.4, turn = still * 0.09 + n; this.glow(x, y, r * 1.6, '#ffd9a0', 0.35); g.strokeStyle = '#5a3a86b0'; g.lineWidth = z * 0.16; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * 0.6, h); g.moveTo(x, y); g.lineTo(x + r * 0.6, h); g.stroke();
			g.strokeStyle = '#ffd9a070'; g.lineWidth = z * 0.07; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x + r * 0.82, y); g.arc(x, y, r * 0.82, 0, 7); for (let k = 0; k < 10; ++k) { const a = turn + k * Math.PI / 5; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke();
			for (let k = 0; k < 10; ++k) { const a = turn + k * Math.PI / 5, cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r, c = ['#ff7a9a', '#ffd94f', '#7de3ff', '#b79bff', '#8df0b8'][k % 5]; g.fillStyle = c + 'c0'; g.beginPath(); g.arc(cx, cy + z * 0.18, z * 0.36, 0, Math.PI); g.fill(); g.fillStyle = '#fff2d0c0'; g.beginPath(); g.arc(cx, cy, z * 0.08, 0, 7); g.fill(); }
		});
		each(8.5, 0.26, (n, x, up) => { // striped tents
			const y = h * 0.86 + up, a = z * 2.1, tall = z * 1.7, c = ['#e8557f', '#4f7fd8', '#8a5bd0'][((n % 3) + 3) % 3]; for (let k = 0; k < 6; ++k) { const p = q => x - a + a * 2 * q / 6; g.fillStyle = (k & 1 ? '#ffe9d0' : c) + '90'; g.beginPath(); g.moveTo(x, y - tall - z * 1.5); g.lineTo(p(k) - z * 0.1, y - tall); g.lineTo(p(k + 1) + z * 0.1, y - tall); g.fill(); g.fillRect(p(k), y - tall, a / 3, tall + h); }
			g.fillStyle = '#ffd94fc0'; g.beginPath(); g.moveTo(x, y - tall - z * 2.1); g.lineTo(x + z * 0.5, y - tall - z * 1.9 + Math.sin(still * 2 + n) * z * 0.05); g.lineTo(x, y - tall - z * 1.7); g.fill();
		});
		each(4.3, 0.3, (n, x) => { // balloons that got away
			const go = (still * 0.02 + Math.abs(Math.sin(n * 9.7))) % 1, y = h * (1.05 - 1.2 * go), q = x + Math.sin(still * 0.5 + n) * z * 0.3, c = ['#ff8fae', '#ffe27a', '#8fdcff', '#c7a8ff'][((n % 4) + 4) % 4]; g.strokeStyle = '#ffffff50'; g.lineWidth = z * 0.03; g.beginPath(); g.moveTo(q, y + z * 0.3); g.quadraticCurveTo(q + z * 0.15, y + z * 0.7, q, y + z * 1.1); g.stroke(); g.fillStyle = c + '90'; g.beginPath(); g.ellipse(q, y, z * 0.26, z * 0.33, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff70'; g.beginPath(); g.arc(q - z * 0.08, y - z * 0.1, z * 0.06, 0, 7); g.fill();
		});
		this.lamps(each, z, h, ['#ffd94f', '#ff8fae', '#8fdcff', '#c7a8ff'], still);
	}
	// A giant bunny made of dust. x: its nose
	bunny(x, y, still, { box, disc, line }) {
		const g = this.g, hop = Math.abs(Math.sin(still * 7)), top = y + hop * 0.5, puff = (a, b, r, c) => disc(x + a, top + b, r, c), ear = Math.sin(still * 7) * 0.2;
		this.glow(x - 1.6, top + 1.6, 3.2, '#c9b6ff', 0.5);
		for (let k = 0; k < 9; ++k) { const u = (still * 0.9 + k * 0.37) % 1; g.globalAlpha = 0.5 * (1 - u); disc(x - 2.6 - u * 2.6, y + 0.3 + Math.abs(Math.sin(k * 4.1)) * 1.5 * u, 0.25 + 0.4 * u, '#cfc6e6'); } g.globalAlpha = 1;
		for (const [wide, c] of [[0.1, '#2a1f45'], [0, '#a99cc8']]) { for (const k of [-1.75, -1.1]) { g.save(); g.translate(x + k, top + 2.7); g.rotate(0.35 + ear); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0.85, 0.32 + wide, 1.05 + wide, 0, 0, 7); g.fill(); if (!wide) { g.fillStyle = '#f0b6cf'; g.beginPath(); g.ellipse(0, 0.85, 0.14, 0.75, 0, 0, 7); g.fill(); } g.restore(); }
			for (let k = 0; k < 14; ++k) { const a = k / 14 * Math.PI * 2, r = 0.42 + 0.1 * Math.sin(k * 5.3 + still * 3); puff(-1.55 + Math.cos(a) * 1.15, 1.6 + Math.sin(a) * 1.15, r + wide, c); } }
		puff(-1.55, 1.6, 1.35, '#b9add6'); puff(-1.2, 1.1, 0.75, '#d6cdea');
		for (const k of [-1.55, -0.62]) { puff(k, 1.95, 0.27, '#fff'); puff(k + 0.08, 1.93, 0.15, '#2a1f45'); puff(k + 0.13, 2, 0.05, '#fff'); } line(x - 1.85, top + 2.42, x - 1.35, top + 2.27, 0.1, '#2a1f45'); line(x - 0.35, top + 2.4, x - 0.8, top + 2.27, 0.1, '#2a1f45');
		puff(-0.98, 1.55, 0.13, '#f58fb3'); g.fillStyle = '#5a2850'; g.beginPath(); g.ellipse(x - 1.02, top + 1.12, 0.42, 0.18 + 0.16 * hop, 0, 0, 7); g.fill(); box({ x: x - 1.18, y: top + 1.14, w: 0.15, h: 0.2 }, '#fff', 0.03); box({ x: x - 1.01, y: top + 1.14, w: 0.15, h: 0.2 }, '#fff', 0.03); for (const k of [-2, -0.7]) disc(x + k, y + 0.16 + hop * 0.3, 0.42, '#9688ba', 0.2);
	}
	// What the floor is made of. a: the part in sight, t: the whole block
	ground({ scene, edge, body }, a, t, top, still, { box, disc, line }) {
		const g = this.g, every = (step, draw, from = t.x) => { for (let n = Math.max(0, Math.floor((a.x - from) / step)); from + n * step < a.x + a.w; ++n) draw(from + n * step, n); }, rows = (step, first, draw) => { for (let k = 0, y = top - first; y > a.y && k < 12; y -= step, ++k) draw(y, k); }, odd = (x, k = 0) => Math.abs(Math.sin(x * 12.9 + k * 4.1 + t.x));
		const shade = '#050a2038', light = '#ffffff16', deep = t.h > 0.9;
		g.save(); g.beginPath(); g.roundRect(t.x, t.y, t.w, t.h, 0.1); g.clip();
		if (deep) {
			if (scene === 'gears' || scene === 'wires') rows(1.3, 0.85, (y, k) => { g.fillStyle = shade; g.fillRect(a.x, y, a.w, 0.05); g.fillStyle = light; g.fillRect(a.x, y - 0.05, a.w, 0.04); every(3, x => { g.fillStyle = shade; g.fillRect(x, y - 1.3, 0.05, 1.3); g.fillStyle = light; for (const d of [0.16, 2.76]) { disc(x + d, y - 0.18, 0.05, '#ffffff30'); disc(x + d, y - 1.12, 0.05, '#ffffff30'); } const o = odd(x, k); if (o > 0.72) { box({ x: x + 0.8, y: y - 0.95, w: 1.4, h: 0.6 }, '#050a2050', 0.1); if (o > 0.86) for (let j = 0; j < 4; ++j) box({ x: x + 0.95 + j * 0.3, y: y - 0.85, w: 0.1, h: 0.4 }, '#050a2060', 0.05); else this.gear(x + 1.5, y - 0.65, 0.24, 8, edge + '60', still * 0.5, '#050a20'); } else if (o < 0.18) { box({ x: x + 1, y: y - 0.7, w: 0.5, h: 0.09 }, edge + '90', 0.04); box({ x: x + 1.6, y: y - 0.7, w: 0.2, h: 0.09 }, '#ffcf6b90', 0.04); } }, t.x - (k % 2) * 1.5); });
			if (scene === 'bands') { g.strokeStyle = '#1a082838'; g.lineWidth = 0.05; every(1.2, x => { g.beginPath(); g.moveTo(x, top); g.lineTo(x + t.h, top - t.h); g.moveTo(x, top - t.h); g.lineTo(x + t.h, top); g.stroke(); }, t.x - Math.ceil(t.h / 1.2) * 1.2); rows(0.6, 0.6, (y, k) => every(1.2, x => { disc(x, y, 0.07, '#ffd3e0a0'); disc(x - 0.015, y + 0.02, 0.03, '#ffffff90'); }, t.x - Math.ceil(t.h / 1.2) * 1.2 + (k % 2 ? 0 : 0.6) + (t.h % 1.2 ? 0 : 0))); }
			if (scene === 'doors') rows(1.9, 0.7, y => every(1.7, x => { box({ x: x + 0.18, y: y - 1.6, w: 1.34, h: 1.45 }, '#0b082a38', 0.12); box({ x: x + 0.26, y: y - 1.52, w: 1.18, h: 1.29 }, '#ffffff0d', 0.09); g.strokeStyle = '#ffffff20'; g.lineWidth = 0.035; g.stroke(); disc(x + 0.85, y - 0.88, 0.1, '#ffd98a50'); }));
			if (scene === 'night') rows(0.62, 0.55, (y, k) => { g.fillStyle = shade; g.fillRect(a.x, y, a.w, 0.05); every(1.3, x => { g.fillStyle = shade; g.fillRect(x, y - 0.62, 0.05, 0.62); if (odd(x, k) > 0.93 && k % 2) { box({ x: x + 0.25, y: y - 0.95, w: 0.7, h: 0.8 }, LINE, 0.08); box({ x: x + 0.31, y: y - 0.89, w: 0.58, h: 0.68 }, '#ffdf94c0', 0.05); g.fillStyle = LINE; g.fillRect(x + 0.58, y - 0.89, 0.05, 0.68); g.fillRect(x + 0.31, y - 0.56, 0.58, 0.05); } else if (odd(x, k) < 0.12) { g.fillStyle = light; g.fillRect(x + 0.05, y - 0.57, 1.25, 0.57); } }, t.x - (k % 2) * 0.65); });
			if (scene === 'sky') rows(0.8, 0.8, (y, k) => every(1.5, x => { const o = odd(x, k); g.fillStyle = o > 0.5 ? '#ffffff14' : '#07163040'; g.beginPath(); g.ellipse(x + o, y, 0.18 + 0.28 * o, 0.12 + 0.13 * o, o, 0, 7); g.fill(); if (o > 0.9) { disc(x + 0.7, y - 0.2, 0.1, '#ffe27a90'); } }, t.x + (k % 2) * 0.7));
			if (scene === 'fair') rows(1.5, 0.75, (y, k) => every(1.5, (x, n) => { if (n + k & 1) { g.fillStyle = '#ffffff0c'; g.beginPath(); g.moveTo(x + 0.75, y); g.lineTo(x + 1.5, y - 0.75); g.lineTo(x + 0.75, y - 1.5); g.lineTo(x, y - 0.75); g.fill(); } else if (odd(x, k) > 0.5) { disc(x + 0.75, y - 0.75, 0.09, '#ffe08a50'); disc(x + 0.75, y - 0.75, 0.04, '#fff6d8a0'); } }));
			if (scene === 'gum') { rows(0.85, 0.95, (y, k) => every(1.5, x => { const o = odd(x, k); disc(x + 0.6, y, 0.17, '#ffb3dc55'); if (o > 0.4) { g.save(); g.translate(x + 1.2, y + 0.3); g.rotate(o * 9); box({ x: -0.13, y: -0.035, w: 0.26, h: 0.07 }, ['#fff', '#ffe27a', '#9be8ff', '#ffc2e6'][Math.floor(o * 90) % 4], 0.035); g.restore(); } }, t.x + (k % 2) * 0.75 - 0.75)); }
			const low = g.createLinearGradient(0, top, 0, top - 5); low.addColorStop(0.2, '#050a2000'); low.addColorStop(1, '#050a2070'); g.fillStyle = low; g.fillRect(a.x, a.y, a.w, a.h);
		}
		// The top edge
		const lip = Math.min(0.3, t.h * 0.6);
		if (scene === 'fair') { g.fillStyle = LINE; every(0.6, x => { g.beginPath(); g.arc(x + 0.3, top - lip, 0.33, Math.PI, 0); g.fill(); }); every(0.6, (x, n) => { g.fillStyle = n & 1 ? '#fff1dc' : '#e8557f'; g.fillRect(x, top - lip, 0.61, lip); g.beginPath(); g.arc(x + 0.3, top - lip + 0.01, 0.29, Math.PI, 0); g.fill(); }); g.fillStyle = '#ffd94f'; g.fillRect(a.x, top - 0.12, a.w, 0.12); }
		else if (scene === 'gum') { g.fillStyle = '#7a124f60'; every(0.62, (x, n) => { const l = 0.32 + 0.42 * odd(x); g.beginPath(); g.roundRect(x, top - l - 0.07, 0.62, l + 0.2, 0.3); g.fill(); }); g.fillStyle = '#ffd0ea'; every(0.62, x => { const l = 0.32 + 0.42 * odd(x); g.beginPath(); g.roundRect(x, top - l, 0.63, l + 0.2, 0.3); g.fill(); }); g.fillStyle = '#ffd0ea'; g.fillRect(a.x, top - 0.28, a.w, 0.3); every(0.62, x => box({ x: x + 0.14, y: top - 0.17, w: 0.22, h: 0.06 }, '#ffffff', 0.03)); }
		else if (scene === 'bands') { every(0.5, x => { disc(x + 0.25, top - lip, 0.27, '#3a1638'); disc(x + 0.25, top - lip + 0.05, 0.25, '#ff9fbd'); disc(x + 0.25, top - lip + 0.02, 0.06, '#c94f7a'); }); g.fillStyle = '#ffc3d2'; g.fillRect(a.x, top - lip + 0.06, a.w, lip); every(0.34, x => box({ x: x + 0.06, y: top - 0.15, w: 0.2, h: 0.045 }, '#c94f7a', 0.02)); }
		else if (scene === 'doors') { g.fillStyle = '#6b2f6f'; g.fillRect(a.x, top - lip - 0.03, a.w, lip + 0.05); g.fillStyle = '#ffd98a'; g.fillRect(a.x, top - lip - 0.03, a.w, 0.05); every(0.8, x => { g.fillStyle = '#e3a6e0'; g.beginPath(); g.moveTo(x + 0.4, top - 0.05); g.lineTo(x + 0.58, top - 0.15); g.lineTo(x + 0.4, top - 0.25); g.lineTo(x + 0.22, top - 0.15); g.fill(); }); every(0.16, x => { g.fillStyle = '#ffd98a'; g.fillRect(x, top - lip - 0.13, 0.05, 0.1); }); }
		else if (scene === 'night') { every(0.44, x => { disc(x + 0.22, top - lip, 0.24, LINE); disc(x + 0.22, top - lip + 0.045, 0.22, '#5d78c9'); }, t.x - 0.22); every(0.44, x => { disc(x + 0.22, top - lip + 0.17, 0.23, '#30437f'); disc(x + 0.22, top - lip + 0.21, 0.22, '#7f9be8'); }); }
		else if (scene === 'sky') { every(0.4, x => { const l = 0.16 + 0.24 * odd(x); g.fillStyle = '#3f9a63'; g.beginPath(); g.moveTo(x - 0.02, top - lip + 0.1); g.lineTo(x + 0.21, top - lip - l + 0.06); g.lineTo(x + 0.44, top - lip + 0.1); g.fill(); }); g.fillStyle = '#58c07c'; g.fillRect(a.x, top - lip + 0.06, a.w, lip); g.fillStyle = '#9cf0a8'; g.fillRect(a.x, top - 0.1, a.w, 0.1); }
		else if (scene === 'wires') { g.fillStyle = '#17152a'; g.fillRect(a.x, top - lip, a.w, lip); every(0.7, x => { g.fillStyle = '#ffc84f'; g.beginPath(); g.moveTo(x, top - lip); g.lineTo(x + 0.35, top - lip); g.lineTo(x + 0.6, top - 0.08); g.lineTo(x + 0.25, top - 0.08); g.fill(); }); }
		else { g.fillStyle = '#b8794a'; g.fillRect(a.x, top - lip, a.w, lip); g.fillStyle = '#7d4a30'; g.fillRect(a.x, top - lip, a.w, 0.05); every(0.75, x => { disc(x + 0.37, top - 0.17, 0.06, '#7d4a30'); disc(x + 0.36, top - 0.155, 0.035, '#ffd9a8'); }); }
		g.restore(); this.glow(a.x + a.w / 2, top, a.w * 0.6, edge, 0.22, 0.4); box({ x: t.x + 0.02, y: top - 0.075, w: t.w - 0.04, h: 0.075 }, edge, 0.035);
	}
	prop(scene, kind, x, y, { box, disc, line }, still) {
		const g = this.g, crate = (cx, cy, s, c, d) => { box({ x: cx - s / 2 - 0.05, y: cy, w: s + 0.1, h: s + 0.05 }, LINE, 0.08); box({ x: cx - s / 2, y: cy + 0.03, w: s, h: s - 0.03 }, c, 0.05); g.strokeStyle = d; g.lineWidth = 0.06; g.strokeRect(cx - s / 2 + 0.09, cy + 0.12, s - 0.18, s - 0.21); line(cx - s / 2 + 0.12, cy + 0.15, cx + s / 2 - 0.12, cy + s - 0.13, 0.05, d); };
		const plant = (pot, leaf, dark) => { for (const [a, l] of [[-0.9, 0.6], [-0.45, 0.85], [0, 1], [0.45, 0.85], [0.9, 0.6]]) { const sway = a + Math.sin(still * 0.9 + x + a) * 0.04, ex = x + Math.sin(sway) * l * 0.75, ey = y + 0.4 + Math.cos(sway) * l * 0.75; for (const [wide, c] of [[0.27, LINE], [0.18, a % 0.9 ? leaf : dark]]) { g.strokeStyle = c; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + 0.35); g.quadraticCurveTo(x + (ex - x) * 0.3, ey, ex, ey); g.stroke(); } } box({ x: x - 0.33, y: y, w: 0.66, h: 0.46 }, LINE, 0.1); box({ x: x - 0.28, y: y + 0.03, w: 0.56, h: 0.38 }, pot, 0.08); box({ x: x - 0.33, y: y + 0.34, w: 0.66, h: 0.12 }, pot, 0.04); };
		g.globalAlpha = 0.92;
		if (scene === 'gears') { if (kind === 0) plant('#a8623f', '#3f9c86', '#2c7a6b'); else if (kind === 1) { crate(x - 0.25, y, 0.75, '#8a5a3c', '#5e3a28'); crate(x + 0.45, y, 0.55, '#9b6a46', '#5e3a28'); crate(x - 0.1, y + 0.77, 0.5, '#7c5038', '#54331f'); } else { line(x, y, x, y + 1.5, 0.34, LINE); line(x, y, x, y + 1.5, 0.22, '#8c5a3f'); line(x - 0.35, y + 0.9, x + 0.35, y + 0.9, 0.2, LINE); line(x - 0.35, y + 0.9, x + 0.35, y + 0.9, 0.1, '#c98a5c'); disc(x, y + 1.6, 0.36, LINE); disc(x, y + 1.6, 0.29, '#cfe8e0'); line(x, y + 1.6, x + Math.sin(still) * 0.17, y + 1.6 + Math.cos(still) * 0.17, 0.05, '#a5402f'); } }
		if (scene === 'bands') { if (kind === 0) { box({ x: x - 0.45, y, w: 0.9, h: 1.15 }, LINE, 0.12); box({ x: x - 0.28, y: y + 0.2, w: 0.56, h: 0.75 }, '#c65f8d', 0.05); for (let i = 0; i < 5; ++i) line(x - 0.26, y + 0.3 + i * 0.14, x + 0.26, y + 0.34 + i * 0.14, 0.035, '#8f3a66'); box({ x: x - 0.4, y: y + 0.04, w: 0.8, h: 0.17 }, '#d9a27a', 0.06); box({ x: x - 0.4, y: y + 0.93, w: 0.8, h: 0.17 }, '#d9a27a', 0.06); } else if (kind === 1) { disc(x, y + 0.5, 0.56, LINE); disc(x, y + 0.5, 0.49, '#7a68b8'); g.strokeStyle = '#b3a3e6'; g.lineWidth = 0.05; for (const a of [0, 0.7, 1.5]) for (const k of [0.2, 0.36]) { g.beginPath(); g.ellipse(x, y + 0.5, 0.46, k, a, 0, 7); g.stroke(); } line(x + 0.45, y + 0.05, x + 1, y + 0.05, 0.06, '#7a68b8'); } else for (const [k, c] of [[0, '#c65f8d'], [1, '#d99b5f'], [2, '#5d9f9a']]) { box({ x: x - 0.42 + k * 0.07, y: y + k * 0.24, w: 0.84, h: 0.28 }, LINE, 0.14); box({ x: x - 0.37 + k * 0.07, y: y + 0.04 + k * 0.24, w: 0.74, h: 0.19 }, c, 0.1); } }
		if (scene === 'doors') { if (kind === 0) plant('#c99a54', '#6a9c74', '#4c7d5c'); else if (kind === 1) { box({ x: x - 0.55, y, w: 1.1, h: 0.85 }, LINE, 0.14); box({ x: x - 0.49, y: y + 0.05, w: 0.98, h: 0.74 }, '#a8506b', 0.1); for (const k of [-0.28, 0.28]) box({ x: x + k - 0.06, y: y + 0.05, w: 0.12, h: 0.74 }, '#6e2f48'); g.strokeStyle = LINE; g.lineWidth = 0.09; g.beginPath(); g.arc(x, y + 0.85, 0.18, 0, Math.PI); g.stroke(); box({ x: x - 0.34, y: y + 0.88, w: 0.68, h: 0.45 }, LINE, 0.1); box({ x: x - 0.29, y: y + 0.92, w: 0.58, h: 0.35 }, '#4f8c93', 0.07); } else { line(x, y, x, y + 1.5, 0.12, LINE); line(x - 0.25, y + 0.04, x + 0.25, y + 0.04, 0.12, LINE); this.glow(x, y + 1.5, 1, '#ffdf9a', 0.35); g.fillStyle = LINE; g.beginPath(); g.moveTo(x - 0.44, y + 1.33); g.lineTo(x + 0.44, y + 1.33); g.lineTo(x + 0.26, y + 1.88); g.lineTo(x - 0.26, y + 1.88); g.fill(); g.fillStyle = '#e8c98c'; g.beginPath(); g.moveTo(x - 0.36, y + 1.39); g.lineTo(x + 0.36, y + 1.39); g.lineTo(x + 0.21, y + 1.82); g.lineTo(x - 0.21, y + 1.82); g.fill(); } }
		if (scene === 'night') { if (kind === 0) { box({ x: x - 0.4, y, w: 0.8, h: 1.1 }, LINE, 0.05); box({ x: x - 0.34, y, w: 0.68, h: 1.02 }, '#5a4a7c'); for (let i = 0; i < 4; ++i) { g.fillStyle = '#3c3160'; g.fillRect(x - 0.34, y + 0.24 * i + 0.2, 0.68, 0.04); } box({ x: x - 0.48, y: y + 1, w: 0.96, h: 0.2 }, LINE, 0.05); for (let i = 0; i < 3; ++i) { const t = (still * 0.2 + i / 3) % 1; g.globalAlpha = (1 - t) * 0.35; disc(x + Math.sin(t * 5 + x) * 0.2, y + 1.35 + t * 1.3, 0.14 + t * 0.22, '#c6d2ff'); } g.globalAlpha = 0.92; } else if (kind === 1) { g.fillStyle = LINE; g.beginPath(); g.ellipse(x, y + 0.3, 0.27, 0.32, 0, 0, 7); g.fill(); disc(x + 0.1, y + 0.68, 0.21, LINE); g.beginPath(); g.moveTo(x - 0.09, y + 0.75); g.lineTo(x - 0.05, y + 1); g.lineTo(x + 0.08, y + 0.86); g.lineTo(x + 0.21, y + 1); g.lineTo(x + 0.29, y + 0.75); g.fill(); g.strokeStyle = LINE; g.lineWidth = 0.09; g.beginPath(); g.moveTo(x - 0.2, y + 0.1); g.quadraticCurveTo(x - 0.65, y + 0.15, x - 0.5, y + 0.55 + Math.sin(still * 1.5) * 0.08); g.stroke(); if (still % 4 > 0.15) for (const k of [0.03, 0.18]) disc(x + k, y + 0.7, 0.035, '#ffe58a'); } else { line(x, y, x, y + 1.6, 0.08, LINE); for (const [h, w] of [[1.5, 0.3], [1.2, 0.42], [0.9, 0.54]]) line(x - w, y + h, x + w, y + h, 0.06, '#6277b8'); } }
		if (scene === 'sky') { if (kind === 0) { for (const [dx, r] of [[-0.45, 0.36], [0, 0.5], [0.45, 0.36]]) disc(x + dx, y + r * 0.7, r + 0.05, LINE); for (const [dx, r] of [[-0.45, 0.36], [0, 0.5], [0.45, 0.36]]) disc(x + dx, y + r * 0.7, r, '#4aa873'); for (const [dx, dy, c] of [[-0.4, 0.35, '#ffb3c7'], [0.05, 0.6, '#fff'], [0.42, 0.3, '#ffe27a'], [-0.08, 0.22, '#ffb3c7']]) disc(x + dx, y + dy, 0.075, c); } else if (kind === 1) { line(x, y, x, y + 1.4, 0.18, LINE); line(x, y, x, y + 1.4, 0.09, '#e8eefc'); for (let k = 0; k < 4; ++k) { const a = still * 0.9 + k * Math.PI / 2 + x; line(x, y + 1.45, x + Math.cos(a) * 0.55, y + 1.45 + Math.sin(a) * 0.55, 0.24, LINE); line(x, y + 1.45, x + Math.cos(a) * 0.53, y + 1.45 + Math.sin(a) * 0.53, 0.14, k & 1 ? '#ff9d8a' : '#ffe0a3'); } disc(x, y + 1.45, 0.1, LINE); } else for (const k of [-0.6, -0.2, 0.2, 0.6]) { if (k < 0.5) { line(x + k, y + 0.45, x + k + 0.4, y + 0.45, 0.16, LINE); line(x + k, y + 0.45, x + k + 0.4, y + 0.45, 0.08, '#cfa77a'); } line(x + k, y + 0.05, x + k, y + 0.72, 0.24, LINE); line(x + k, y + 0.05, x + k, y + 0.72, 0.15, '#e9c79b'); } }
		if (scene === 'wires') { if (kind === 0) { line(x, y, x, y + 1.7, 0.16, LINE); line(x, y, x, y + 1.7, 0.07, '#8b83a8'); box({ x: x - 0.24, y: y + 1.2, w: 0.48, h: 0.95 }, LINE, 0.14); const on = Math.sin(still * 0.7 + x) > 0; disc(x, y + 1.88, 0.14, on ? '#5b2a35' : '#e06c5c'); disc(x, y + 1.46, 0.14, on ? '#6fd08f' : '#24483a'); } else if (kind === 1) { disc(x, y + 0.55, 0.6, LINE); disc(x, y + 0.55, 0.53, '#8a6236'); disc(x, y + 0.55, 0.36, '#d9824a'); g.strokeStyle = '#8f4c26'; g.lineWidth = 0.04; for (const r of [0.31, 0.25]) { g.beginPath(); g.arc(x, y + 0.55, r, 0, 7); g.stroke(); } disc(x, y + 0.55, 0.14, LINE); } else { crate(x - 0.2, y, 0.8, '#59607e', '#343a57'); crate(x + 0.5, y, 0.5, '#a8803d', '#6d5023'); } }
		if (scene === 'fair') { // popcorn cart, balloons, a signpost
			if (kind === 0) { for (const k of [-0.3, 0.3]) { disc(x + k, y + 0.16, 0.18, LINE); disc(x + k, y + 0.16, 0.07, BRASS); } box({ x: x - 0.55, y: y + 0.25, w: 1.1, h: 1.1 }, LINE, 0.08); box({ x: x - 0.5, y: y + 0.3, w: 1, h: 0.45 }, '#c94a6d', 0.04); box({ x: x - 0.5, y: y + 0.75, w: 1, h: 0.55 }, '#f7e7c840'); for (let k = 0; k < 9; ++k) disc(x - 0.38 + k % 5 * 0.19, y + 0.84 + (k > 4) * 0.13, 0.1, k & 1 ? '#fff4d2' : '#ffe39a'); for (let k = 0; k < 4; ++k) box({ x: x - 0.62 + k * 0.31, y: y + 1.3, w: 0.31, h: 0.24 }, k & 1 ? '#fff1dc' : '#c94a6d', 0.06); }
			else if (kind === 1) { const sway = Math.sin(still * 0.8 + x) * 0.08; box({ x: x - 0.14, y, w: 0.28, h: 0.22 }, '#5a3a86', 0.05); for (const [k, up, c] of [[-0.35, 1.5, '#ff8fae'], [0.05, 1.85, '#ffe27a'], [0.42, 1.4, '#8fdcff']]) { line(x, y + 0.2, x + k + sway, y + up - 0.3, 0.025, '#ffffff80'); disc(x + k + sway, y + up, 0.27, LINE, 0.33); disc(x + k + sway, y + up, 0.23, c, 0.29); disc(x + k + sway - 0.08, y + up + 0.1, 0.05, '#ffffffb0'); } }
			else { line(x, y, x, y + 1.7, 0.15, LINE); line(x, y, x, y + 1.7, 0.08, '#8a5a3c'); for (const [up, k, c] of [[1.35, 0.12, '#e8557f'], [0.95, -0.12, '#4f7fd8']]) { box({ x: x + k - 0.5, y: y + up - 0.16, w: 1, h: 0.32 }, LINE, 0.08); box({ x: x + k - 0.45, y: y + up - 0.11, w: 0.9, h: 0.22 }, c, 0.05); line(x + k - 0.25, y + up, x + k + 0.25, y + up, 0.05, '#fff1dc'); } }
		}
		if (scene === 'gum') { if (kind === 0) { line(x, y, x, y + 1.2, 0.16, LINE); line(x, y, x, y + 1.2, 0.08, '#fff'); disc(x, y + 1.45, 0.49, LINE); disc(x, y + 1.45, 0.42, '#ffe0f1'); g.strokeStyle = '#ff2f9e'; g.lineWidth = 0.11; g.beginPath(); for (let a = 0; a < 11; a += 0.3) g.lineTo(x + Math.cos(a) * 0.036 * a, y + 1.45 + Math.sin(a) * 0.036 * a); g.stroke(); } else if (kind === 1) { for (const [wide, c] of [[0.34, LINE], [0.22, '#fff']]) { g.strokeStyle = c; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + 0.1); g.lineTo(x, y + 1.15); g.arc(x + 0.27, y + 1.15, 0.27, Math.PI, 0.2, true); g.stroke(); } for (let i = 0; i < 4; ++i) line(x - 0.08, y + 0.2 + i * 0.28, x + 0.08, y + 0.32 + i * 0.28, 0.1, '#ff2f9e'); } else { g.fillStyle = LINE; g.beginPath(); g.moveTo(x - 0.5, y + 0.6); g.lineTo(x - 0.35, y); g.lineTo(x + 0.35, y); g.lineTo(x + 0.5, y + 0.6); g.fill(); g.fillStyle = '#9be0ff'; g.beginPath(); g.moveTo(x - 0.42, y + 0.55); g.lineTo(x - 0.3, y + 0.05); g.lineTo(x + 0.3, y + 0.05); g.lineTo(x + 0.42, y + 0.55); g.fill(); for (const [r, h] of [[0.52, 0.68], [0.38, 0.95], [0.22, 1.18]]) { disc(x, y + h, r + 0.05, LINE, r * 0.5 + 0.05); disc(x, y + h, r, '#ffb3dc', r * 0.5); } disc(x, y + 1.36, 0.14, LINE); disc(x, y + 1.36, 0.1, '#e8203f'); } }
		g.globalAlpha = 1;
	}
	wires(each, { distant, edge }, z, w, h, still) {
		const g = this.g; g.lineCap = g.lineJoin = 'round';
		each(6, 0.2, (n, x, up) => { // a wall-size switchboard: tracks, points and signals
			for (let k = 0; k < 4; ++k) { const y = h * (0.18 + 0.17 * k) + up, bend = z * (Math.sin(n * 3.1 + k * 2.2) > 0 ? 0.9 : -0.9); g.strokeStyle = distant + '60'; g.lineWidth = z * 0.09; g.beginPath(); g.moveTo(x, y); g.lineTo(x + z * 2, y); g.lineTo(x + z * 2.9, y + bend); g.lineTo(x + z * 4, y + bend); g.lineTo(x + z * 4.9, y); g.lineTo(x + z * 6, y); g.stroke();
				const at = (still * 0.09 + Math.abs(Math.sin(n * 5.7 + k))) % 1; this.glow(x + z * 2 * at, y, z * 0.35, edge, 0.9); const c = Math.sin(still * 0.4 + n * 2 + k * 3) > 0 ? '#7dffa8' : '#ff8f7a'; this.glow(x + z * 2, y, z * 0.5, c, 0.7); g.fillStyle = c; g.beginPath(); g.arc(x + z * 2, y, z * 0.1, 0, 7); g.fill(); }
		});
		this.lamps(each, z, h, ['#ffd27a', '#7dffa8', '#ff9d8a'], still);
	}

	gear(x, y, radius, teeth, colour, angle, hole) {
		const g = this.g; g.fillStyle = colour; g.beginPath();
		for (let i = 0; i < teeth; ++i) for (const [part, far] of [[0, 0.82], [0.14, 1], [0.42, 1], [0.56, 0.82]]) { const a = angle + (i + part) / teeth * 2 * Math.PI; g.lineTo(x + Math.cos(a) * radius * far, y + Math.sin(a) * radius * far); }
		g.fill(); g.fillStyle = hole; g.beginPath(); g.arc(x, y, radius * 0.36, 0, 7); g.fill();
	}

	// The title: friends run past, hop in a wave, and one gets a ride
	parade(dt, tools) {
		this.cast = [15, 7, 6, 11, 12, 13, 5].map(skin => ({ skin, hat: 0 })); const wide = this.cam.w + 12, reach = 1.9, on = calm.matches ? 9 : this.clock * 3;
		this.cast.forEach((_, k) => {
			const rides = k === 6, at = (((on + 6 - (rides ? 2 : k) * 1.45) % wide) + wide) % wide, x = this.cam.x - wide / 2 + at, u = ((x % 7) + 7) % 7 / reach, y = u < 1 && !calm.matches ? 5 * u * (1 - u) : 0, t = this.toys[k];
			if (t.high && !y) { t.squash = -0.24; if (!rides) this.puff(x, 0, 5); } if (!t.high && y) t.squash = 0.2; t.high = y > 0;
			const p = { vx: rides ? 0 : 3, vy: y ? (0.5 - u) * 12 : 0, support: y ? NONE : 0, facing: 1, thrown: 0 }, high = y + (rides ? 0.98 : 0); if (!rides) { this.g.globalAlpha = 0.35 - y * 0.15; tools.disc(x, 0.02, 0.4 - y * 0.1, '#04081c', 0.07); this.g.globalAlpha = 1; } this.toy({ p, i: k, x, y: high }, dt, tools);
		});
		this.cast = null;
	}
	toy({ p, i, x, y }, dt, { box, disc, line, text }) {
		const g = this.g, t = this.toys[i], seat = this.cast?.[i] ?? this.game.seats[i], walking = Math.abs(p.vx) > 0.5 && p.support !== NONE;
		// a spring, so everything settles with a little wobble
		for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) { const b = Math.min(left, 0.008); t.v += (-520 * t.squash - 19 * t.v) * b; t.squash += t.v * b; }
		if (walking && (t.step += dt) > 0.19) { t.step = 0; this.puff(x - Math.sign(p.vx) * 0.25, y, 1); } t.turn = ease(t.turn, p.facing, dt, 22);
		const stretch = t.squash + Math.max(-0.08, Math.min(0.1, p.vy * 0.008)) + (walking || calm.matches || p.support === NONE ? 0 : Math.sin(this.clock * 2.4 + i * 1.7) * 0.014), lean = calm.matches ? 0 : (walking ? Math.sin(this.clock * 16 + i) * 0.06 : 0) - Math.max(-9, Math.min(9, p.vx)) * 0.011;
		const eager = this.game.phase === 'lobby' && seat.ready && !calm.matches ? Math.abs(Math.sin(this.clock * 6 + i)) * 0.3 : 0; // ready friends hop on the spot
		const hopping = walking && !calm.matches ? Math.abs(Math.sin(this.clock * 16 + i)) * 0.07 : eager, spin = p.thrown && !calm.matches ? -p.vy * 0.025 * p.facing : 0;
		if (!this.cast && t.skin !== seat.skin) { if (t.skin !== undefined && this.game.phase === 'lobby') { t.squash = 0.4; this.puff(x, y, 8); } t.skin = seat.skin; } // a new character pops in
		this.glow(x, y + 0.5, 0.95, COLOURS[i], 0.45);
		g.save(); g.translate(x, y + hopping); g.rotate(lean + spin); g.scale((Math.abs(t.turn) < 0.15 ? 0.15 : Math.abs(t.turn)) * Math.sign(t.turn || 1) * (1 - stretch), 1 + stretch);
		const im = (typeof seat.skin === 'string' || seat.skin >= 4) && this.image(seat.skin);
		if (im) { const tall = Math.min(1, 1.15 * im.naturalHeight / im.naturalWidth), wide = tall * im.naturalWidth / im.naturalHeight; g.scale(1, -1); g.drawImage(im, -wide / 2, -tall, wide, tall); }
		else drawToy(typeof seat.skin === 'number' && seat.skin < 4 ? seat.skin : 0, { g, box, disc, line, blink: (this.clock + i * 1.3) % 3.7 < 0.12 });
		if (seat.hat) { g.save(); if (im) g.scale(1, -1); g.translate(0, im ? Math.min(1, 1.15 * im.naturalHeight / im.naturalWidth) - 0.04 : 0.94); drawHat(seat.hat, { g, box, disc, line }, calm.matches ? 0 : this.clock + i); g.restore(); }
		g.restore();
		// Whose toy: a small coloured tag at the feet; an arrow over your own
		if (this.cast) return;
		disc(x - 0.42, y + 0.14, 0.15, COLOURS[i]); text(i + 1, x - 0.42, y + 0.13, 0.22, INK);
		if (i === this.game.seat) { const hop = calm.matches ? 0 : Math.sin(this.clock * 4) * 0.05, up = seat.hat ? 0.25 : 0; g.fillStyle = COLOURS[i]; g.beginPath(); g.moveTo(x - 0.17, y + 1.65 + hop + up); g.lineTo(x + 0.17, y + 1.65 + hop + up); g.lineTo(x, y + 1.4 + hop + up); g.fill(); }
	}
}

// A picture of a level the way it is built for this many friends, in the middle of a real run (made by tools/make_shots.mjs). pan 0 to 1 looks along the level.
export class Preview {
	constructor(canvas, room, size, seats, pics, images, shot) {
		const l = forGroup(room, size), sim = new Sim(parseRoom(l.text)), r = sim.r, s = sim.s; for (let i = 0; i < size; ++i) sim.join(i);
		if (shot?.[6]?.length === r.platforms.length) { [s.tick, s.active, s.flag, s.cogs, s.collected, s.raftLevel, s.travel] = structuredClone(shot); if (shot[9]) s.chase = shot[9]; shot[7].forEach(([x, y, vx, vy, support, facing, thrown], i) => Object.assign(s.players[i], { x, y, vx, vy, support, facing, thrown })); }
		const game = { sim, room, phase: 'preview', seat: -1, seats, pics, time: 0, part: () => 0, at: i => s.players[i], travelAt: n => s.travel[n] };
		this.view = new View(canvas, game, () => {}); this.view.images = images; this.view.clock = 1 + room * 0.7; this.view.door = s.collected; r.triggers.forEach((_, n) => { this.view.levers[n] = sim.on(n); }); this.view.dark = sim.lit() ? 0 : 1;
		const ps = s.players.slice(0, size), xs = ps.map(p => p.x), ys = ps.map(p => p.y), wide = Math.max(...xs) - Math.min(...xs), tall = Math.max(...ys) - Math.min(...ys), shape = (canvas.clientWidth || 16) / (canvas.clientHeight || 9), w = Math.max(shape < 1 ? 6.5 : 11, wide + (shape < 1 ? 3 : 6), (tall + 3.9) * shape); ps.forEach((p, i) => { this.view.toys[i].turn = p.facing; });
		this.home = { x: Math.min(r.bounds.x + r.bounds.w - w / 2, Math.max(w / 2, (Math.max(...xs) + Math.min(...xs)) / 2 + 1)), y: (Math.max(...ys) + Math.min(...ys)) / 2 + (shape < 1 ? 0.6 : 0.75), w }; this.end = Math.max(this.home.x, r.bounds.x + r.bounds.w - w / 2);
	}
	draw(pan = 0, dt = 0) { const v = this.view, h = this.home, t = 0.5 - 0.5 * Math.cos(pan * Math.PI * 2); v.fixed = { ...h, x: h.x + (this.end - h.x) * t }; v.draw(dt); }
}

// The four toys that come with the game
export function drawToy(kind, { g, box, disc, line, blink }) {
	disc(-0.17, 0.07, 0.15, WALNUT, 0.08); disc(0.17, 0.07, 0.15, WALNUT, 0.08);
	let face = 0.5;
	if (kind === 0) { line(-0.1, 0.85, -0.3, 1.15, 0.06, PINE); line(0.1, 0.85, 0.3, 1.15, 0.06, PINE); disc(-0.3, 1.15, 0.08, CREAM); disc(0.3, 1.15, 0.08, CREAM); box({ x: -0.34, y: 0.12, w: 0.68, h: 0.74 }, CORAL, 0.08); box({ x: -0.37, y: 0.12, w: 0.74, h: 0.12 }, CREAM, 0.05); box({ x: -0.37, y: 0.76, w: 0.74, h: 0.12 }, CREAM, 0.05); }
	if (kind === 1) { line(0.1, 0.7, 0.32, 1.2, 0.05, '#dfe6ea'); box({ x: -0.28, y: 0.15, w: 0.56, h: 0.68 }, TEAL, 0.05); for (let i = 0; i < 4; ++i) line(-0.26, 0.3 + i * 0.13, 0.26, 0.34 + i * 0.13, 0.03, '#4fa69b'); box({ x: -0.36, y: 0.1, w: 0.72, h: 0.14 }, PINE, 0.05); box({ x: -0.36, y: 0.76, w: 0.72, h: 0.14 }, PINE, 0.05); }
	if (kind === 2) { line(0, 0.8, 0, 1.1, 0.12, WALNUT); disc(0, 1.12, 0.11, WALNUT); g.fillStyle = BRASS; g.beginPath(); g.moveTo(-0.36, 0.14); g.quadraticCurveTo(-0.26, 0.4, -0.26, 0.6); g.arc(0, 0.6, 0.26, Math.PI, 0, true); g.quadraticCurveTo(0.26, 0.4, 0.36, 0.14); g.fill(); box({ x: -0.38, y: 0.1, w: 0.76, h: 0.1 }, '#ffd777', 0.05); }
	if (kind === 3) { line(0, 0.8, 0, 1.12, 0.09, BRASS); g.fillStyle = '#a07ad0'; g.beginPath(); g.moveTo(-0.33, 0.5); g.lineTo(0.33, 0.5); g.lineTo(0, 0.06); g.fill(); disc(0, 0.68, 0.33, '#a07ad0', 0.2); box({ x: -0.36, y: 0.46, w: 0.72, h: 0.2 }, CREAM, 0.08); face = 0.62; }
	for (const x of [-0.06, 0.18]) { if (blink) { line(x - 0.06, face, x + 0.06, face, 0.03, INK); continue; } disc(x, face, 0.085, '#fff', 0.105); disc(x + 0.02, face, 0.045, INK, 0.06); disc(x + 0.035, face + 0.025, 0.014, '#fff'); }
}
