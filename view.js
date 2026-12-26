// Draws the workshop. Soft colours, a quiet background and one clear reaction to everything that happens.
import { CARRIED, DT, H, MAX, NONE } from './sim.js';
export const COLOURS = ['#ff7a66', '#5db4ff', '#ffd05a', '#7ed67e', '#c795ff', '#ffa552', '#5fe0cf', '#ff9ac4'];
export const NAMES = ['Tock the drum', 'Spindle the spool', 'Dindle the bell', 'Whirl the top'];
const SAY = ['Jump!', 'Wait', 'Over here', '♥'];
const OAK = '#b98a5e', PINE = '#e3bd8d', WALNUT = '#6f4a35', BRASS = '#f0b94a', CREAM = '#fff1d6', CORAL = '#f07f6b', INK = '#3a2c36', TEAL = '#73c7bd';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (a, b, dt, speed) => a + (b - a) * (1 - Math.exp(-dt * speed));

export class View {
	constructor(canvas, game, play) {
		this.c = canvas; this.g = canvas.getContext('2d'); this.game = game; this.play = play;
		this.cam = null; this.bits = []; this.says = []; this.toys = Array.from({ length: MAX }, () => ({ squash: 0, turn: 1 })); this.images = new Map(); this.levers = []; this.door = 0; this.clock = 0;
		game.heard = (i, k) => { this.says = this.says.filter(s => s.i !== i); this.says.push({ i, k, age: 0 }); play('click'); };
	}
	image(id) {
		if (!this.images.has(id)) { const p = this.game.pics.get(id); if (!p) return null; const im = new Image(); im.src = p.data; this.images.set(id, im); }
		const im = this.images.get(id);
		return im.complete && im.naturalWidth ? im : null;
	}
	burst(x, y, n, colours, up = 5) { if (this.bits.length < 220) for (let i = 0; i < n; ++i) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: Math.random() * up + 1, age: 0, life: 0.6 + Math.random() * 0.7, c: colours[i % colours.length], s: 0.08 + Math.random() * 0.1 }); }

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
			if (s.raftLevel > o.raftLevel) this.play('raft');
			if (s.flag > o.flag) { const f = m.r.flags[s.flag - 1]; this.play('door'); this.burst(f.x + 0.4, f.y + 2, 24, COLOURS, 6); this.cheer = 1.6; }
		}
		else if (o && o.room === this.game.room && s.attempt > o.attempt && this.game.phase === 'playing') this.play('restart');
		if (s.cleared && o && !o.cleared) { this.play('clear'); for (const p of s.players) if (p.present) this.burst(m.r.exit.x + 0.7, m.r.exit.y + 1.5, 30, COLOURS, 9); }
		this.old = { room: this.game.room, attempt: s.attempt, players: s.players.map(p => ({ ...p })), collected: s.collected, active: s.active, raftLevel: s.raftLevel, flag: s.flag, cleared: s.cleared, item: m.itemAt() };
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
		g.fillStyle = '#cfe6df'; g.fillRect(0, 0, w, h);
		g.fillStyle = '#c6dfd8';
		const far = 0.4, step = 3 * z, shift = ((-cam.x * z * far) % step + step) % step;
		for (let x = shift - step; x < w; x += step) g.fillRect(x, 0, step / 2, h);
		g.globalAlpha = 0.55;
		for (let n = Math.floor((cam.x * far - cam.w) / 1.5); n < (cam.x * far + cam.w) / 1.5; ++n) {
			const x = (n * 1.5 - cam.x * far) * z + w / 2, y = h * 0.07 + Math.abs(Math.sin(n * 0.7)) * z * 0.3;
			g.fillStyle = [CORAL, CREAM, BRASS][((n % 3) + 3) % 3];
			g.beginPath(); g.moveTo(x - z * 0.32, y); g.lineTo(x + z * 0.32, y); g.lineTo(x, y + z * 0.7); g.fill();
		}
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
			else { box({ x: q.x - 0.08, y: q.y, w: q.w + 0.16, h: 0.07 }, WALNUT, 0.03); box({ x: q.x, y: q.y + 0.03, w: q.w, h: 0.2 - 0.13 * this.levers[n] }, tint(t.platform), 0.07); }
		});
		if (r.relay) {
			const { pocket, chute, toss } = r.relay; this.tray = ease(this.tray ?? 0, m.trayHeld() ? 0 : 1, dt, 14);
			line(pocket.x, pocket.y - 0.4, chute.x, chute.y, 0.34, TEAL + '88');
			g.save(); g.translate(pocket.x, pocket.y - 0.35); g.rotate(-1.1 * this.tray); box({ x: -0.8, y: -0.06, w: 1.6, h: 0.12 }, TEAL, 0.05); g.restore();
			box({ x: toss.x + toss.w, y: toss.y, w: 1, h: toss.h }, INK);
		}
		// Platforms, between the last two steps like the toys
		r.platforms.forEach((p, n) => {
			const t = game.travelAt(n) / Math.hypot(p.dx, p.dy), q = { x: p.box.x + p.dx * t, y: p.box.y + p.dy * t, w: p.box.w, h: p.box.h };
			box(q, p.oneWay && t < 1 ? tint(n) + '88' : tint(n), Math.min(0.12, q.h / 3));
			g.fillStyle = '#ffffff55'; g.fillRect(q.x + 0.08, q.y + q.h - 0.09, q.w - 0.16, 0.05);
			for (let i = 0; i < p.steps; ++i) disc(q.x + q.w / 2 + (i - (p.steps - 1) / 2) * 0.6, q.y + q.h / 2, 0.14, i < s.raftLevel ? '#b9ffb0' : WALNUT);
		});
		for (const t of r.terrain) {
			box(t, OAK, 0.08);
			box({ x: t.x, y: t.y + t.h - Math.min(0.2, t.h), w: t.w, h: Math.min(0.2, t.h) }, PINE, 0.08);
		}
		for (const t of r.mats) box({ x: t.x, y: t.y - 0.02, w: t.w, h: 0.08 }, CORAL + '99', 0.04);
		for (const t of r.hazards) box(t, CORAL);
		// Sweeping brushes: jump over
		r.sweepers.forEach((_, n) => {
			const q = m.sweeperBox(n, s.tick + game.time / DT);
			box({ x: q.x, y: q.y, w: q.w, h: 0.4 }, '#e25f5f', 0.12); for (let i = 0; i < 4; ++i) line(q.x + 0.12 + i * 0.19, q.y + 0.05, q.x + 0.12 + i * 0.19, q.y - 0.0, 0.05, CREAM);
			line(q.x + q.w / 2, q.y + 0.4, q.x + q.w / 2, q.y + q.h, 0.14, '#e25f5f');
		});
		// Ribbon between neighbours: cream, warmer when tight
		if (r.ribbon) here.forEach(a => {
			const d = here.find(q => q.i === m.neighbour(a.i));
			if (!d) return;
			const len = Math.hypot(d.x - a.x, d.y - a.y), tight = Math.max(0, Math.min(1, (len / r.ribbon - 0.8) / 0.2));
			g.strokeStyle = tight > 0.5 ? '#f0705c' : CREAM; g.lineWidth = 0.12; g.beginPath(); g.moveTo(a.x, a.y + 0.45); g.quadraticCurveTo((a.x + d.x) / 2, (a.y + d.y) / 2 + 0.45 - (1 - tight) * 0.8, d.x, d.y + 0.45); g.stroke();
		});
		// Toys
		for (const a of here) if (!a.p.inExit) this.toy(a, dt, { box, disc, line, text });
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
		this.says = this.says.filter(q => (q.age += dt) < 1.8);
		for (const q of this.says) { const a = here.find(d => d.i === q.i); if (!a) continue; const words = SAY[q.k], half = 0.35 + words.length * 0.13; box({ x: a.x - half, y: a.y + 1.75, w: half * 2, h: 0.75 }, '#fff', 0.3); text(words, a.x, a.y + 2.1, 0.46, INK); }
		if ((this.cheer = Math.max(0, (this.cheer || 0) - dt)) > 0) text('Checkpoint!', cam.x, cam.y + tall * 0.22, 0.9, '#3f8f5a');
	}

	toy({ p, i, x, y }, dt, { box, disc, line, text }) {
		const g = this.g, t = this.toys[i], seat = this.game.seats[i], walking = Math.abs(p.vx) > 0.5 && p.support !== NONE;
		t.squash = ease(t.squash, 0, dt, 11); t.turn = ease(t.turn, p.facing, dt, 22);
		const stretch = t.squash + Math.max(-0.08, Math.min(0.1, p.vy * 0.008)), lean = walking && !calm.matches ? Math.sin(this.clock * 16 + i) * 0.07 : 0;
		disc(x, y + 0.02, 0.36, '#00000018', 0.07);
		g.save(); g.translate(x, y); g.rotate(lean); g.scale((Math.abs(t.turn) < 0.15 ? 0.15 : Math.abs(t.turn)) * Math.sign(t.turn || 1) * (1 - stretch), 1 + stretch);
		const im = typeof seat.skin === 'string' && this.image(seat.skin);
		if (im) { const tall = Math.min(1.2, 1.3 * im.naturalHeight / im.naturalWidth), wide = tall * im.naturalWidth / im.naturalHeight; g.scale(1, -1); g.drawImage(im, -wide / 2, -tall, wide, tall); }
		else drawToy(typeof seat.skin === 'number' ? seat.skin : 0, { g, box, disc, line });
		g.restore();
		// Whose toy: a small coloured tag at the feet; an arrow over your own
		disc(x - 0.42, y + 0.14, 0.15, COLOURS[i]); text(i + 1, x - 0.42, y + 0.13, 0.22, INK);
		if (i === this.game.seat) { const hop = calm.matches ? 0 : Math.sin(this.clock * 4) * 0.05; g.fillStyle = COLOURS[i]; g.beginPath(); g.moveTo(x - 0.17, y + 1.65 + hop); g.lineTo(x + 0.17, y + 1.65 + hop); g.lineTo(x, y + 1.4 + hop); g.fill(); }
	}
}

// The four toys that come with the game
export function drawToy(kind, { g, box, disc, line }) {
	disc(-0.17, 0.07, 0.15, WALNUT, 0.08); disc(0.17, 0.07, 0.15, WALNUT, 0.08);
	let face = 0.5;
	if (kind === 0) { line(-0.1, 0.85, -0.3, 1.15, 0.06, PINE); line(0.1, 0.85, 0.3, 1.15, 0.06, PINE); disc(-0.3, 1.15, 0.08, CREAM); disc(0.3, 1.15, 0.08, CREAM); box({ x: -0.34, y: 0.12, w: 0.68, h: 0.74 }, CORAL, 0.08); box({ x: -0.37, y: 0.12, w: 0.74, h: 0.12 }, CREAM, 0.05); box({ x: -0.37, y: 0.76, w: 0.74, h: 0.12 }, CREAM, 0.05); }
	if (kind === 1) { line(0.1, 0.7, 0.32, 1.2, 0.05, '#dfe6ea'); box({ x: -0.28, y: 0.15, w: 0.56, h: 0.68 }, TEAL, 0.05); for (let i = 0; i < 4; ++i) line(-0.26, 0.3 + i * 0.13, 0.26, 0.34 + i * 0.13, 0.03, '#4fa69b'); box({ x: -0.36, y: 0.1, w: 0.72, h: 0.14 }, PINE, 0.05); box({ x: -0.36, y: 0.76, w: 0.72, h: 0.14 }, PINE, 0.05); }
	if (kind === 2) { line(0, 0.8, 0, 1.1, 0.12, WALNUT); disc(0, 1.12, 0.11, WALNUT); g.fillStyle = BRASS; g.beginPath(); g.moveTo(-0.36, 0.14); g.quadraticCurveTo(-0.26, 0.4, -0.26, 0.6); g.arc(0, 0.6, 0.26, Math.PI, 0, true); g.quadraticCurveTo(0.26, 0.4, 0.36, 0.14); g.fill(); box({ x: -0.38, y: 0.1, w: 0.76, h: 0.1 }, '#ffd777', 0.05); }
	if (kind === 3) { line(0, 0.8, 0, 1.12, 0.09, BRASS); g.fillStyle = '#a07ad0'; g.beginPath(); g.moveTo(-0.33, 0.5); g.lineTo(0.33, 0.5); g.lineTo(0, 0.06); g.fill(); disc(0, 0.68, 0.33, '#a07ad0', 0.2); box({ x: -0.36, y: 0.46, w: 0.72, h: 0.2 }, CREAM, 0.08); face = 0.62; }
	for (const x of [-0.06, 0.18]) { disc(x, face, 0.085, '#fff', 0.105); disc(x + 0.02, face, 0.045, INK, 0.06); }
}
