// Draws the workshop. Soft colours, a quiet background and one clear reaction to everything that happens.
import { LEVELS } from './levels.js';
import { CARRIED, DT, H, MAX, NONE } from './sim.js';
export const COLOURS = ['#ff7a66', '#5db4ff', '#ffd05a', '#7ed67e', '#c795ff', '#ffa552', '#5fe0cf', '#ff9ac4', '#d8b08a', '#b9c6d6'];
export const NAMES = ['Tock the drum', 'Spindle the spool', 'Dindle the bell', 'Whirl the top',
	'Badtz-Maru', 'Chairoikoguma', 'Cinnamoroll', 'Hello Kitty', 'Keroppi', 'Kiiroitori', 'Korilakkuma', 'Kuromi', 'My Melody', 'Pochacco', 'Pompompurin', 'Rilakkuma'];
export const builtIn = skin => `characters/${NAMES[skin].toLowerCase().replace(' ', '-')}.png`; // 0 to 3 are drawn below, the rest are pictures
const SAY = ['Jump!', 'Wait', 'Over here', '♥'];
const OAK = '#b98a5e', PINE = '#e3bd8d', WALNUT = '#6f4a35', BRASS = '#f0b94a', CREAM = '#fff1d6', CORAL = '#f07f6b', INK = '#3a2c36', TEAL = '#73c7bd';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (a, b, dt, speed) => a + (b - a) * (1 - Math.exp(-dt * speed));

// One look for each chapter: colours of the wall and the floors, and what is far away
const THEMES = [
	{ wall: '#cfe6df', stripe: '#c5ded6', glow: '#f4fff0', distant: '#b4d3ca', body: OAK, top: PINE, scene: 'gears' },
	{ wall: '#fadfe0', stripe: '#f6d3d6', glow: '#fff8ee', distant: '#eeb9bf', body: '#c98a86', top: '#f6c6b4', scene: 'bands' },
	{ wall: '#e4dcf0', stripe: '#dad0ea', glow: '#fff6e4', distant: '#c3b4dc', body: '#9b7a9c', top: '#e3bfd0', scene: 'doors' },
	{ wall: '#8494c8', stripe: '#7b8bc1', glow: '#c9d3f5', distant: '#6877b0', body: '#5d6796', top: '#a9b5e0', scene: 'night' },
	{ wall: '#bfe2f7', stripe: '#bfe2f7', glow: '#fffbe6', distant: '#ffffff', body: '#c9a57c', top: '#a9d98f', scene: 'sky' },
];
const themeOf = room => THEMES[LEVELS[room].chapter];
export class View {
	constructor(canvas, game, play) {
		this.c = canvas; this.g = canvas.getContext('2d'); this.game = game; this.play = play;
		this.cam = null; this.bits = []; this.says = []; this.toys = Array.from({ length: MAX }, () => ({ squash: 0, turn: 1 })); this.images = new Map(); this.levers = []; this.door = 0; this.clock = 0;
		this.words = []; this.tilt = []; this.dark = 0; this.shade = document.createElement('canvas');
		game.heard = (i, k) => { this.says = this.says.filter(s => s.i !== i); this.says.push({ i, k, age: 0 }); play('click'); };
	}
	image(id) {
		if (!this.images.has(id)) { const p = this.game.pics.get(id); if (!p && typeof id === 'string') return null; const im = new Image(); im.src = p ? p.data : builtIn(id); this.images.set(id, im); }
		const im = this.images.get(id);
		return im.complete && im.naturalWidth ? im : null;
	}
	burst(x, y, n, colours, up = 5) { if (this.bits.length < 220) for (let i = 0; i < n; ++i) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: Math.random() * up + 1, age: 0, life: 0.6 + Math.random() * 0.7, c: colours[i % colours.length], s: 0.08 + Math.random() * 0.1 }); }

	float(words, x, y) { this.words.push({ words, x, y, age: 0 }); }

	// Compares this moment with the last one and answers with a sound and a little movement
	react() {
		const m = this.game.sim, s = m.s, o = this.old;
		if (o && o.room === this.game.room && o.attempt === s.attempt) {
			s.players.forEach((p, i) => {
				const q = o.players[i], t = this.toys[i];
				if (!p.present) return;
				if (p.vy > 8 && q.vy < 5) { this.play('jump', i === this.game.seat ? 1 : 0.4); t.squash = 0.16; }
				if (p.support !== NONE && q.support === NONE && q.vy < -5) { this.play('land', i === this.game.seat ? 1 : 0.4); t.squash = -0.2; this.burst(p.x, p.y, 5, [CREAM], 2); }
				if (p.inExit && !q.inExit) { this.play('door'); this.burst(p.x, p.y + 0.5, 12, [COLOURS[i], CREAM]); }
			});
			if (s.collected && !o.collected) { const a = o.item; this.play('item'); this.burst(a.x, a.y, 26, [BRASS, CREAM, CORAL], 7); }
			if (s.active !== o.active) this.play('click');
			m.r.cogs.forEach((k, n) => { if ((s.cogs & ~o.cogs) >> n & 1) { const have = [0, 1, 2].filter(b => s.cogs >> b & 1).length; this.play('item', 0.8, 0.9 + have * 0.15); this.burst(k.x + 0.3, k.y + 0.3, 18, [BRASS, '#ffd777', CREAM], 6); this.float(`${have} of 3`, k.x + 0.3, k.y + 1); } });
			if (s.throws > o.throws) { this.play('jump', 1, 0.75); s.players.forEach((p, i) => { if (p.thrown && !o.players[i].thrown) { this.toys[i].squash = 0.3; this.burst(p.x, p.y, 10, [CREAM, COLOURS[i]], 3); } }); }
			if (s.launches > o.launches) { this.play('raft', 1, 1.3); s.players.forEach((p, i) => { if (p.vy > 14 && o.players[i].vy < 5) { this.toys[i].squash = 0.35; this.burst(p.x, p.y, 14, [CREAM, COLOURS[i]], 4); } }); }
			if (s.slings > o.slings) { this.play('raft', 1, 1.5); s.players.forEach((p, i) => { if (p.vy > 13 && o.players[i].vy < 8) { this.toys[i].squash = 0.35; this.burst(p.x, p.y, 14, [CORAL, CREAM], 4); this.float('Boing!', p.x, p.y + 1.6); } }); }
			if (s.fives > o.fives) { const hands = s.players.map((p, i) => ({ p, i })).filter(({ i }) => o.players[i].five > 0), a = hands[0]?.p ?? s.players[0]; this.play('item', 1, 1.25); this.burst(a.x, a.y + 1, 30, COLOURS, 7); this.float('High five!', a.x, a.y + 2.1); }
			if (s.raftLevel > o.raftLevel) this.play('raft');
			if (s.flag > o.flag) { const f = m.r.flags[s.flag - 1]; this.play('door'); this.burst(f.x + 0.4, f.y + 2, 24, COLOURS, 6); this.float('Checkpoint!', f.x + 0.5, f.y + 2.7); }
		}
		else if (o && o.room === this.game.room && s.attempt > o.attempt && this.game.phase === 'playing') this.play('restart');
		if (s.cleared && o && !o.cleared) { this.play('clear'); for (const p of s.players) if (p.present) this.burst(m.r.exit.x + 0.7, m.r.exit.y + 1.5, 30, COLOURS, 9); }
		this.old = { room: this.game.room, attempt: s.attempt, players: s.players.map(p => ({ ...p })), collected: s.collected, active: s.active, raftLevel: s.raftLevel, flag: s.flag, cogs: s.cogs, throws: s.throws, slings: s.slings, launches: s.launches, fives: s.fives, cleared: s.cleared, item: m.itemAt() };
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
		const b = r.bounds, xs = here.map(a => a.x), ys = here.map(a => a.y), aspect = w / h;
		const x0 = Math.min(...xs, 1e9), x1 = Math.max(...xs, -1e9), y0 = Math.min(...ys, 1e9), y1 = Math.max(...ys, -1e9);
		const wide = here.length ? Math.min(Math.max(17, x1 - x0 + 9, (y1 - y0 + 6) * aspect), Math.max(b.w, b.h * aspect)) : b.w, tall = wide / aspect;
		const keep = (v, low, size, half) => size <= half * 2 ? low + size / 2 : Math.max(low + half, Math.min(low + size - half, v));
		const goal = { x: keep(here.length ? (x0 + x1) / 2 : b.x + b.w / 2, b.x, b.w, wide / 2), y: keep(here.length ? (y0 + y1) / 2 + 1.6 : 3, b.y + 0.8, b.h, tall / 2), w: wide };
		if (!this.cam || this.camRoom !== game.room) { this.cam = { ...goal }; this.camRoom = game.room; }
		for (const k of ['x', 'y', 'w']) this.cam[k] = ease(this.cam[k], goal[k], dt, k === 'w' ? 2.5 : 5);
		const cam = this.cam, z = w / cam.w;
		const X = x => (x - cam.x) * z + w / 2, Y = y => h / 2 - (y - cam.y) * z;

		// Quiet wall with slow, far bunting
		g.setTransform(1, 0, 0, 1, 0, 0);
		const theme = themeOf(game.room), { wall, stripe, glow } = theme, still = calm.matches ? 0 : this.clock;
		g.fillStyle = wall; g.fillRect(0, 0, w, h);
		g.fillStyle = stripe;
		const far = 0.4, step = 3 * z, shift = ((-cam.x * z * far) % step + step) % step;
		if (stripe !== wall) for (let x = shift - step; x < w; x += step) g.fillRect(x, 0, step / 2, h);
		// each(9, 0.22, draw): something every 9 tiles that moves at 0.22 of the camera's speed
		const each = (gap, back, draw, drift = 0) => { const at = cam.x * back - drift; for (let n = Math.floor((at - cam.w / 2) / gap) - 1; n <= (at + cam.w / 2) / gap + 1; ++n) draw(n, (n * gap - at) * z + w / 2, cam.y * z * back * 0.45); };
		const light = g.createRadialGradient(w / 2, h * 0.32, 0, w / 2, h * 0.32, Math.max(w, h) * 0.65);
		light.addColorStop(0, glow + 'a0'); light.addColorStop(1, glow + '00');
		if (theme.scene === 'sky') { g.fillStyle = light; g.fillRect(0, 0, w, h); }
		this[theme.scene](each, theme, z, w, h, still);
		if (theme.scene !== 'sky') { g.fillStyle = light; g.fillRect(0, 0, w, h); }
		g.globalAlpha = 1;
		// From here on: tiles, y up
		g.setTransform(z, 0, 0, -z, w / 2 - cam.x * z, h / 2 + cam.y * z);
		const box = (q, colour, round = 0) => { g.fillStyle = colour; g.beginPath(); g.roundRect(q.x, q.y, q.w, q.h, round); g.fill(); };
		const disc = (x, y, rx, colour, ry = rx) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
		const line = (ax, ay, bx, by, width, colour) => { g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
		const text = (words, x, y, size, colour) => { g.save(); g.translate(x, y); g.scale(1, -1); g.fillStyle = colour; g.font = `700 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, 0, 0); g.restore(); };

		// Checkpoint flags
		r.flags.forEach((f, n) => {
			const on = s.flag > n, sway = calm.matches ? 0 : Math.sin(this.clock * 2 + n) * 0.06;
			line(f.x + 0.4, f.y, f.x + 0.4, f.y + 2.2, 0.1, WALNUT);
			g.fillStyle = on ? '#7ed67e' : '#ffffffb0';
			g.beginPath(); g.moveTo(f.x + 0.45, f.y + 2.2); g.lineTo(f.x + 1.4, f.y + 1.85 + sway); g.lineTo(f.x + 0.45, f.y + 1.5); g.fill();
		});
		// Door
		const e = r.exit;
		this.door = ease(this.door, s.collected ? 1 : 0, dt, 6);
		box({ x: e.x - 0.15, y: e.y, w: e.w + 0.3, h: e.h + 0.15 }, WALNUT, 0.15);
		box(e, s.collected ? '#ffe9a8' : INK, 0.08);
		box({ ...e, w: Math.max(0.01, e.w * (1 - this.door)) }, CORAL, 0.08);
		if (this.door < 0.5) { disc(e.x + e.w / 2, e.y + e.h / 2, 0.28, BRASS); box({ x: e.x + e.w / 2 - 0.05, y: e.y + e.h / 2 - 0.16, w: 0.1, h: 0.32 }, INK); }
		box({ x: e.x + e.w / 2 - 0.75, y: e.y + e.h + 0.25, w: 1.5, h: 0.65 }, WALNUT, 0.2);
		text(`${m.exitCount()} / ${m.rosterCount()}`, e.x + e.w / 2, e.y + e.h + 0.56, 0.45, CREAM);
		// Pads and levers, tinted like the thing they move
		const tint = n => typeof n === 'number' && n >= 0 ? COLOURS[(n * 3 + 1) % 8] : BRASS, placed = new Set();
		r.triggers.forEach((t, n) => {
			if (!t.box || placed.has(t.box.x + ',' + t.box.y)) return;
			placed.add(t.box.x + ',' + t.box.y);
			const on = m.on(n), q = t.box;
			this.levers[n] = ease(this.levers[n] ?? 0, on, dt, 14);
			if (t.kind === 'crowd') { g.globalAlpha = on ? 0.45 : 0.25; box({ ...q, h: Math.min(q.h, 1.6) }, tint(t.platform), 0.2); g.globalAlpha = 1; text(on ? 'Go!' : 'Everyone here', q.x + q.w / 2, q.y + 2.1, 0.42, INK); }
			else if (t.kind === 'latch' || t.kind === 'arm') {
				const a = 0.7 - 1.4 * this.levers[n], x = q.x + q.w / 2;
				line(x, q.y + 0.1, x - Math.sin(a) * 0.95, q.y + 0.1 + Math.cos(a) * 0.95, 0.13, WALNUT); disc(x - Math.sin(a) * 0.95, q.y + 0.1 + Math.cos(a) * 0.95, 0.19, tint(t.platform)); box({ x: x - 0.35, y: q.y, w: 0.7, h: 0.22 }, WALNUT, 0.1);
			}
				else {
					if (t.platform === 'light') { const a = q.x + q.w + 0.25, glows = m.lit(); if (glows) disc(a, q.y + 1.75, 0.75, '#fff3b060'); line(a, q.y, a, q.y + 1.5, 0.09, WALNUT); disc(a, q.y + 1.75, 0.27, glows ? '#ffe58a' : '#d9d3c4'); box({ x: a - 0.14, y: q.y + 1.42, w: 0.28, h: 0.14 }, WALNUT, 0.04); }
					if (t.kind === 'heavy') { const have = Math.min(m.weight(t), t.need), x = q.x + q.w / 2; box({ x: x - 0.7, y: q.y + 1.75, w: 1.4, h: 0.62 }, have >= t.need ? '#7ed67e' : '#ffffffd8', 0.25); text(`${have} / ${t.need}`, x, q.y + 2.05, 0.42, INK); }
					box({ x: q.x - 0.08, y: q.y, w: q.w + 0.16, h: 0.07 }, WALNUT, 0.03); box({ x: q.x, y: q.y + 0.03, w: q.w, h: 0.2 - 0.13 * this.levers[n] }, tint(t.platform), 0.07);
				}
		});
		if (r.relay) {
			const { pocket, chute, toss } = r.relay; this.tray = ease(this.tray ?? 0, m.trayHeld() ? 0 : 1, dt, 14);
			line(pocket.x, pocket.y - 0.4, chute.x, chute.y, 0.34, TEAL + '88');
			g.save(); g.translate(pocket.x, pocket.y - 0.35); g.rotate(-1.1 * this.tray); box({ x: -0.8, y: -0.06, w: 1.6, h: 0.12 }, TEAL, 0.05); g.restore();
			box({ x: toss.x + toss.w, y: toss.y, w: 1, h: toss.h }, INK);
		}
		// Platforms, between the last two steps like the toys
		r.platforms.forEach((p, n) => { // a dotted track shows where each one goes
			g.globalAlpha = 0.35; g.setLineDash([0.02, 0.32]); line(p.box.x + p.box.w / 2, p.box.y + p.box.h / 2, p.box.x + p.box.w / 2 + p.dx, p.box.y + p.box.h / 2 + p.dy, 0.1, WALNUT); g.setLineDash([]); g.globalAlpha = 1;
		});
		r.platforms.forEach((p, n) => {
			const t = game.travelAt(n) / Math.hypot(p.dx, p.dy), q = { x: p.box.x + p.dx * t, y: p.box.y + p.dy * t, w: p.box.w, h: p.box.h };
			box({ x: q.x, y: q.y - 0.07, w: q.w, h: q.h }, '#3a2c3630', Math.min(0.12, q.h / 3));
			box(q, p.oneWay && t < 1 ? tint(n) + '88' : tint(n), Math.min(0.12, q.h / 3));
			g.fillStyle = '#ffffff55'; g.fillRect(q.x + 0.08, q.y + q.h - 0.09, q.w - 0.16, 0.05);
			for (let i = 0; i < p.steps; ++i) disc(q.x + q.w / 2 + (i - (p.steps - 1) / 2) * 0.6, q.y + q.h / 2, 0.14, i < s.raftLevel ? '#b9ffb0' : WALNUT);
		});
		for (const t of r.terrain) {
			const lip = Math.min(0.2, t.h), low = Math.max(t.y, cam.y - tall / 2 - 1), body = t.y + t.h - lip - low;
			box({ x: t.x + 0.04, y: t.y - 0.1, w: t.w - 0.08, h: 0.3 }, '#3a2c3622', 0.1);
			box(t, theme.body, 0.1);
			if (body > 0.4) { // planks with staggered joints
				g.fillStyle = '#3a2c3614';
				for (let k = 0, y = t.y + t.h - lip - 0.7; y > low; y -= 0.7, ++k) {
					g.fillRect(t.x, y, t.w, 0.05);
					for (let x = Math.max(t.x + 1.3 + (k % 2) * 1.6, Math.floor((cam.x - cam.w / 2 - t.x) / 3.2) * 3.2 + t.x + 1.3 + (k % 2) * 1.6); x < Math.min(t.x + t.w, cam.x + cam.w / 2); x += 3.2) g.fillRect(x, y, 0.05, 0.7);
				}
				g.fillStyle = '#3a2c3626'; g.fillRect(t.x, t.y + t.h - lip - 0.13, t.w, 0.13);
			}
			box({ x: t.x - 0.04, y: t.y + t.h - lip, w: t.w + 0.08, h: lip }, theme.top, 0.09);
			g.fillStyle = '#fff4dc90'; g.fillRect(t.x + 0.05, t.y + t.h - 0.055, t.w - 0.1, 0.045);
		}
		for (const t of r.mats) box({ x: t.x, y: t.y - 0.02, w: t.w, h: 0.08 }, CORAL + '99', 0.04);
		for (const t of r.hazards) { // sewing pins, points up
			box({ x: t.x, y: t.y, w: t.w, h: 0.1 }, '#b4404a', 0.05);
			for (let n = Math.max(2, Math.round(t.w / 0.32)), i = 0; i < n; ++i) { const x = t.x + (i + 0.5) * t.w / n; g.fillStyle = i % 2 ? '#e6ebf2' : '#cfd7e3'; g.beginPath(); g.moveTo(x - 0.09, t.y + 0.08); g.lineTo(x + 0.09, t.y + 0.08); g.lineTo(x, t.y + t.h + 0.06); g.fill(); g.strokeStyle = '#8d97a880'; g.lineWidth = 0.02; g.stroke(); }
		}
		// Sweeping brushes: jump over
		r.sweepers.forEach((_, n) => {
			const q = m.sweeperBox(n, s.tick + game.time / DT);
			box({ x: q.x, y: q.y, w: q.w, h: 0.4 }, '#e25f5f', 0.12); for (let i = 0; i < 4; ++i) line(q.x + 0.12 + i * 0.19, q.y + 0.05, q.x + 0.12 + i * 0.19, q.y - 0.0, 0.05, CREAM);
			line(q.x + q.w / 2, q.y + 0.4, q.x + q.w / 2, q.y + q.h, 0.14, '#e25f5f');
		});
		// Seesaws: the end with the arrow is the one that flies
		r.seesaws.forEach(({ stomp, pad }, n) => {
			const ax = stomp.x + stomp.w / 2, bx = pad.x + pad.w / 2, y = pad.y, down = here.some(({ p }) => p.support === 0 && Math.abs(p.x - ax) < stomp.w / 2 + 0.35 && Math.abs(p.y - y) < 0.1);
			const t = this.tilt[n] = ease(this.tilt[n] ?? 0, down ? 1 : 0, dt, 18), l = 0.06 + 0.2 * (1 - t), k = 0.06 + 0.2 * t;
			g.fillStyle = WALNUT; g.beginPath(); g.moveTo((ax + bx) / 2 - 0.35, y); g.lineTo((ax + bx) / 2 + 0.35, y); g.lineTo((ax + bx) / 2, y + 0.24); g.fill();
			line(stomp.x + (ax < bx ? 0 : stomp.w), y + l, pad.x + (ax < bx ? pad.w : 0), y + k, 0.12, TEAL); line(stomp.x + 0.1, y + l + 0.03, stomp.x + stomp.w - 0.1, y + l + 0.02, 0.15, CORAL); line(pad.x + 0.1, y + k + 0.02, pad.x + pad.w - 0.1, y + k + 0.03, 0.15, BRASS);
			g.globalAlpha = 0.55; const up = calm.matches ? 0 : (this.clock * 0.8 % 1) * 0.5;
			for (const [x, s, c] of [[bx, 1, BRASS], [ax, -1, CORAL]]) { const m0 = y + 2.1 + up * s; g.fillStyle = c; g.beginPath(); g.moveTo(x - 0.22, m0); g.lineTo(x + 0.22, m0); g.lineTo(x, m0 + 0.3 * s); g.fill(); }
			g.globalAlpha = 1;
		});
		// Hidden cogs
		r.cogs.forEach((k, n) => { const x = k.x + 0.3, y = k.y + 0.3, got = s.cogs >> n & 1, bob = calm.matches ? 0 : Math.sin(this.clock * 2 + n) * 0.06; if (got) return; disc(x, y + bob, 0.46, '#fff3b050'); this.gear(x, y + bob, 0.32, 8, '#e8a93a', this.clock * 0.8, '#fff1d6'); });
		// The rubber band: hangs when slack, gets thin and red and trembles when stretched
		if (r.ribbon) here.forEach(a => {
			const d = here.find(q => q.i === m.neighbour(a.i));
			if (!d) return;
			const len = Math.hypot(d.x - a.x, d.y - a.y), slack = Math.max(0, 1 - len / r.ribbon), tight = Math.max(0, Math.min(1, (len / r.ribbon - 0.8) / 0.7)), hum = calm.matches ? 0 : Math.sin(this.clock * 55) * 0.05 * tight;
			const curve = (wide, colour) => { g.strokeStyle = colour; g.lineCap = 'round'; g.lineWidth = wide; g.beginPath(); g.moveTo(a.x, a.y + 0.42); g.quadraticCurveTo((a.x + d.x) / 2, Math.min(a.y, d.y) * 0.5 + Math.max(a.y, d.y) * 0.5 + 0.42 - slack * 0.75 + hum, d.x, d.y + 0.42); g.stroke(); };
			const wide = 0.2 - 0.1 * tight; curve(wide + 0.07, '#8e3f4c70'); curve(wide, `rgb(${240 - 20 * tight}, ${140 - 70 * tight}, ${120 - 40 * tight})`); curve(wide * 0.3, '#ffffff70');
		});
		// Toys
		const floorUnder = (x, y) => Math.max(-99, ...r.terrain.filter(t => x > t.x && x < t.x + t.w && t.y + t.h <= y + 0.1).map(t => t.y + t.h), ...r.platforms.map((p, n) => m.platformBox(n)).filter(t => x > t.x && x < t.x + t.w && t.y + t.h <= y + 0.1).map(t => t.y + t.h));
		for (const a of here) if (!a.p.inExit) { // a soft shadow on whatever is below
			const f = floorUnder(a.x, a.y), high = a.y - f; if (high < 6) { g.globalAlpha = Math.max(0.1, 1 - high / 6); disc(a.x, f, 0.42 - high * 0.03, '#3a2c3638', 0.07); g.globalAlpha = 1; }
			if (a.p.thrown || a.p.vy > 13) { if (Math.random() < dt * 40) this.bits.push({ x: a.x, y: a.y + 0.4, vx: 0, vy: 2, age: 0, life: 0.45, c: COLOURS[a.i], s: 0.13 }); }
		}
		for (const a of here) if (!a.p.inExit) this.toy(a, dt, { box, disc, line, text });
		// Somebody on your head: show where a throw would send them
		const me = here.find(a => a.i === game.seat);
		if (me && !me.p.inExit) {
			const rider = here.find(a => a.p.support === 32 + me.i);
			if (rider) {
				for (let t = 0.08; t < 0.95; t += 0.075) { g.globalAlpha = 0.75 - t * 0.55; disc(rider.x + me.p.facing * 10 * t, rider.y + 0.45 + 14 * t - 18 * t * t, 0.09, '#fff'); }
				g.globalAlpha = 1; box({ x: me.x - 0.95, y: me.y - 0.85, w: 1.9, h: 0.6 }, '#fff', 0.25); text(matchMedia('(pointer: coarse)').matches ? '✋ throw' : 'E  throw', me.x, me.y - 0.56, 0.38, INK);
			}
		}
		for (const a of here) if (a.p.five > 0) { const wave = Math.sin(this.clock * 18) * 0.05; line(a.x + a.p.facing * 0.3, a.y + 0.55, a.x + a.p.facing * 0.5, a.y + 1.05 + wave, 0.13, CREAM); disc(a.x + a.p.facing * 0.5, a.y + 1.12 + wave, 0.15, COLOURS[a.i]); }
		// The mainspring
		if (!s.collected) {
			let at = m.itemAt();
			if (s.relay === CARRIED && s.carrier >= 0) { const d = game.at(s.carrier); at = { x: d.x, y: d.y + 0.65 * H }; }
			const bob = calm.matches || s.relay ? 0 : Math.sin(this.clock * 2.5) * 0.07;
			disc(at.x, at.y + bob, 0.62, '#fff3b055');
			for (let i = 0; i < 4; ++i) disc(at.x, at.y + bob - 0.22 + i * 0.15, 0.32 - i * 0.05, i % 2 ? '#ffd777' : BRASS, 0.09);
			if (!m.itemOpen()) for (let i = -2; i <= 2; ++i) line(at.x + i * 0.26, at.y - 0.45, at.x + i * 0.26, at.y + 0.45, 0.06, WALNUT);
		}
		// Confetti and dust
		this.bits = this.bits.filter(q => (q.age += dt) < q.life);
		for (const q of this.bits) { q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; g.globalAlpha = 1 - q.age / q.life; box({ x: q.x, y: q.y, w: q.s, h: q.s }, q.c, 0.03); }
		g.globalAlpha = 1;
		// Dark rooms: everybody keeps a small glow, and a held lamp lights it all
		this.dark = ease(this.dark, m.lit() ? 0 : 1, dt, m.lit() ? 9 : 5);
		if (r.dark && this.dark > 0.01) {
			const q = this.shade, d = q.getContext('2d'), k = 0.25; if (q.width !== Math.ceil(w * k) || q.height !== Math.ceil(h * k)) { q.width = Math.ceil(w * k); q.height = Math.ceil(h * k); }
			d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, q.width, q.height); d.fillStyle = '#231d3df0'; d.fillRect(0, 0, q.width, q.height); d.globalCompositeOperation = 'destination-out';
			const hole = (x, y, size, much) => { const px = X(x) * k, py = Y(y) * k, l = d.createRadialGradient(px, py, 0, px, py, size * z * k); l.addColorStop(0, `rgba(0,0,0,${much})`); l.addColorStop(0.5, `rgba(0,0,0,${much * 0.8})`); l.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = l; d.fillRect(0, 0, q.width, q.height); };
			for (const a of here) hole(a.x, a.y + 0.5, 2.6, 0.95);
			for (const t of r.triggers) if (t.platform === 'light') hole(t.box.x + t.box.w / 2, t.box.y + 0.5, 1.5, 0.8);
			hole(e.x + e.w / 2, e.y + 1.2, 1.8, 0.5);
			g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = this.dark; g.drawImage(q, 0, 0, w, h); g.restore();
		}
		this.words = this.words.filter(q => (q.age += dt) < 1.4);
		for (const q of this.words) { g.globalAlpha = Math.min(1, (1.4 - q.age) * 2.5); const y = q.y + q.age * 0.6; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.save(); g.translate(q.x, y); g.scale(1, -1); g.font = '800 0.62px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 0.16; g.strokeText(q.words, 0, 0); g.restore(); text(q.words, q.x, y, 0.62, INK); g.globalAlpha = 1; }
		this.says = this.says.filter(q => (q.age += dt) < 1.8);
		for (const q of this.says) { const a = here.find(d => d.i === q.i); if (!a) continue; const words = SAY[q.k], half = 0.35 + words.length * 0.13; box({ x: a.x - half, y: a.y + 1.75, w: half * 2, h: 0.75 }, '#fff', 0.3); text(words, a.x, a.y + 2.1, 0.46, INK); }
	}

	// ---- What is far away in each chapter. All of it slow and pale, so the toys stand out
	bunting(each, z, h, colours) {
		const g = this.g; g.globalAlpha = 0.6;
		each(1.5, 0.4, (n, x) => { const y = h * 0.07 + Math.abs(Math.sin(n * 0.7)) * z * 0.3; g.fillStyle = colours[((n % 3) + 3) % 3]; g.beginPath(); g.moveTo(x - z * 0.32, y); g.lineTo(x + z * 0.32, y); g.lineTo(x, y + z * 0.7); g.fill(); });
	}
	gears(each, { wall, distant }, z, w, h, still) {
		const turn = still * 0.12;
		each(9, 0.22, (n, x, up) => { const y = h * (n & 1 ? 0.36 : 0.52) + up, way = n & 1 ? 1 : -1; this.gear(x, y, z * 2.5, 14, distant + '70', turn * way, wall); this.gear(x + z * 3.55, y - z * 1.5, z * 1.35, 9, distant + '58', -turn * 1.6 * way, wall); });
		this.bunting(each, z, h, [CORAL, CREAM, BRASS]);
	}
	bands(each, { distant }, z, w, h, still) {
		const g = this.g; g.lineCap = 'round';
		each(8, 0.2, (n, x, up) => { // balls wound from rubber bands
			const y = h * (n & 1 ? 0.62 : 0.42) + up, r = z * (n & 1 ? 1.5 : 2.1); g.fillStyle = distant + '60'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
			for (let k = 0; k < 5; ++k) { g.strokeStyle = ['#ffffff60', '#e79aa455', '#ffd9a870'][k % 3]; g.lineWidth = z * 0.16; g.beginPath(); g.ellipse(x, y, r * 0.93, r * (0.18 + 0.15 * k), k * 0.8 + still * 0.05 * (n & 1 ? 1 : -1), 0, 7); g.stroke(); }
		});
		each(7, 0.4, (n, x) => { // bands hung from peg to peg
			const y = h * 0.09, sag = z * (1.5 + Math.sin(still * 0.8 + n) * 0.12); g.strokeStyle = [CORAL, '#8fcfc4', BRASS][((n % 3) + 3) % 3] + 'a0'; g.lineWidth = z * 0.11; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + z * 3.5, y + sag, x + z * 7, y); g.stroke();
			g.fillStyle = '#b5736f90'; g.beginPath(); g.arc(x, y, z * 0.16, 0, 7); g.fill();
		});
	}
	doors(each, { distant }, z, w, h, still) {
		const g = this.g;
		each(5, 0.25, (n, x, up) => { // a long hotel corridor
			const y = h * 0.68 + up, a = z * 1.05, tall = z * 3; g.fillStyle = distant + '80'; g.beginPath(); g.roundRect(x - a - z * 0.18, y - tall - z * 0.18, a * 2 + z * 0.36, tall + z * 0.18, [a * 1.1, a * 1.1, 0, 0]); g.fill();
			const open = ((n % 4) + 4) % 4 === 1; g.fillStyle = open ? '#fff0bccc' : ['#d9a7b8a0', '#a9b9dda0', '#b7a3d2a0'][((n % 3) + 3) % 3]; g.beginPath(); g.roundRect(x - a, y - tall, a * 2, tall, [a, a, 0, 0]); g.fill();
			g.fillStyle = '#ffffffa0'; g.beginPath(); g.arc(x + a * 0.65, y - tall * 0.42, z * 0.12, 0, 7); g.fill();
			const lamp = x + z * 2.5; g.fillStyle = `rgba(255, 238, 180, ${0.32 + Math.sin(still * 0.9 + n) * 0.05})`; g.beginPath(); g.arc(lamp, y - tall * 0.75, z * 0.8, 0, 7); g.fill(); g.fillStyle = '#fff3c8d0'; g.beginPath(); g.roundRect(lamp - z * 0.2, y - tall * 0.75 - z * 0.25, z * 0.4, z * 0.5, z * 0.12); g.fill();
		});
		this.bunting(each, z, h, ['#d9a7b8', CREAM, '#a9b9dd']);
	}
	night(each, { distant }, z, w, h, still) {
		const g = this.g;
		each(1.7, 0.06, (n, x, up) => { const y = h * (0.08 + 0.5 * Math.abs(Math.sin(n * 12.9))) + up, r = z * (0.05 + 0.05 * Math.abs(Math.sin(n * 7.3))); g.globalAlpha = 0.6 + 0.35 * Math.sin(still * 0.7 + n * 2); g.fillStyle = '#fff6cf'; g.beginPath(); g.moveTo(x, y - r * 2); g.quadraticCurveTo(x, y, x + r * 2, y); g.quadraticCurveTo(x, y, x, y + r * 2); g.quadraticCurveTo(x, y, x - r * 2, y); g.quadraticCurveTo(x, y, x, y - r * 2); g.fill(); });
		g.globalAlpha = 1; const mx = w * 0.78, my = h * 0.2, r = Math.min(w, h) * 0.075; g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(mx, my, r, 0.6, 4.2); g.arc(mx + r * 0.42, my - r * 0.3, r * 0.82, 3.7, 1.0, true); g.fill();
		each(4.4, 0.22, (n, x, up) => { // sleeping houses
			const tall = z * (2.6 + 1.6 * Math.abs(Math.sin(n * 5.1))), y = h * 0.8 + up, a = z * 1.8; g.fillStyle = distant + 'b0'; g.fillRect(x - a, y - tall, a * 2, tall + h); g.beginPath(); g.moveTo(x - a * 1.15, y - tall); g.lineTo(x, y - tall - z * 1.3); g.lineTo(x + a * 1.15, y - tall); g.fill();
			for (const k of [-1, 1]) { g.fillStyle = (n + k) % 3 === 0 ? '#ffe9a8b0' : '#4f5d9470'; g.beginPath(); g.roundRect(x + k * a * 0.45 - z * 0.3, y - tall + z * 0.5, z * 0.6, z * 0.75, z * 0.1); g.fill(); }
		});
	}
	sky(each, _, z, w, h, still) {
		const g = this.g, cloud = (x, y, r) => { g.beginPath(); for (const [a, b, c] of [[-1.3, 0, 0.6], [-0.5, -0.45, 0.85], [0.5, -0.3, 0.75], [1.3, 0.05, 0.5]]) { g.moveTo(x + (a + c) * r, y + b * r); g.arc(x + a * r, y + b * r, c * r, 0, 7); } g.roundRect(x - 1.75 * r, y - 0.05 * r, 3.5 * r, 0.6 * r, 0.3 * r); g.fill(); };
		g.fillStyle = '#ffffff70'; each(7, 0.12, (n, x, up) => cloud(x, h * (0.2 + 0.32 * Math.abs(Math.sin(n * 3.7))) + up, z * 0.9), still * 0.12);
		each(13, 0.2, (n, x, up) => { // balloons
			const y = h * (0.28 + 0.2 * Math.abs(Math.sin(n * 2.3))) + up + Math.sin(still * 0.5 + n) * z * 0.2, r = z * 1.25, c = [CORAL, BRASS, '#a78bd6'][((n % 3) + 3) % 3]; g.globalAlpha = 0.6;
			g.fillStyle = c; g.beginPath(); g.arc(x, y, r, Math.PI * 0.86, Math.PI * 0.14); g.lineTo(x + r * 0.25, y + r * 1.35); g.lineTo(x - r * 0.25, y + r * 1.35); g.fill(); g.fillStyle = '#ffffff80'; g.beginPath(); g.ellipse(x, y + r * 0.1, r * 0.38, r * 1.08, 0, 0, 7); g.fill(); g.fillStyle = WALNUT; g.beginPath(); g.roundRect(x - r * 0.24, y + r * 1.55, r * 0.48, r * 0.36, r * 0.08); g.fill(); g.globalAlpha = 1;
		}, still * 0.05);
		g.fillStyle = '#ffffffb0'; each(5.2, 0.34, (n, x, up) => cloud(x, h * (0.84 + 0.08 * Math.sin(n * 4.1)) + up, z * 1.5), still * 0.2);
	}

	gear(x, y, radius, teeth, colour, angle, hole) {
		const g = this.g; g.fillStyle = colour; g.beginPath();
		for (let i = 0; i < teeth; ++i) for (const [part, far] of [[0, 0.82], [0.14, 1], [0.42, 1], [0.56, 0.82]]) { const a = angle + (i + part) / teeth * 2 * Math.PI; g.lineTo(x + Math.cos(a) * radius * far, y + Math.sin(a) * radius * far); }
		g.fill(); g.fillStyle = hole; g.beginPath(); g.arc(x, y, radius * 0.36, 0, 7); g.fill();
	}

	toy({ p, i, x, y }, dt, { box, disc, line, text }) {
		const g = this.g, t = this.toys[i], seat = this.game.seats[i], walking = Math.abs(p.vx) > 0.5 && p.support !== NONE;
		t.squash = ease(t.squash, 0, dt, 11); t.turn = ease(t.turn, p.facing, dt, 22);
		const stretch = t.squash + Math.max(-0.08, Math.min(0.1, p.vy * 0.008)) + (walking || calm.matches || p.support === NONE ? 0 : Math.sin(this.clock * 2.4 + i * 1.7) * 0.014), lean = walking && !calm.matches ? Math.sin(this.clock * 16 + i) * 0.07 : 0;
		const hopping = walking && !calm.matches ? Math.abs(Math.sin(this.clock * 16 + i)) * 0.05 : 0, spin = p.thrown && !calm.matches ? -p.vy * 0.025 * p.facing : 0;
		g.save(); g.translate(x, y + hopping); g.rotate(lean + spin); g.scale((Math.abs(t.turn) < 0.15 ? 0.15 : Math.abs(t.turn)) * Math.sign(t.turn || 1) * (1 - stretch), 1 + stretch);
		const im = (typeof seat.skin === 'string' || seat.skin >= 4) && this.image(seat.skin);
		if (im) { const tall = Math.min(1.2, 1.3 * im.naturalHeight / im.naturalWidth), wide = tall * im.naturalWidth / im.naturalHeight; g.scale(1, -1); g.drawImage(im, -wide / 2, -tall, wide, tall); }
		else drawToy(typeof seat.skin === 'number' && seat.skin < 4 ? seat.skin : 0, { g, box, disc, line, blink: (this.clock + i * 1.3) % 3.7 < 0.12 });
		g.restore();
		// Whose toy: a small coloured tag at the feet; an arrow over your own
		disc(x - 0.42, y + 0.14, 0.15, COLOURS[i]); text(i + 1, x - 0.42, y + 0.13, 0.22, INK);
		if (i === this.game.seat) { const hop = calm.matches ? 0 : Math.sin(this.clock * 4) * 0.05; g.fillStyle = COLOURS[i]; g.beginPath(); g.moveTo(x - 0.17, y + 1.65 + hop); g.lineTo(x + 0.17, y + 1.65 + hop); g.lineTo(x, y + 1.4 + hop); g.fill(); }
	}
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
