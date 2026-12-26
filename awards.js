// Who did what in a level: a friendly title for everybody at the end. The host watches and tells the others.
import { NONE, PLAYER, SLOTS } from './sim.js';
export const AWARDS = [['Best stepping stone', 'carried friends the longest'], ['Door holder', 'stood on the pads for everybody'], ['Jumping bean', 'jumped the most'], ['Strong arms', 'threw the most friends'], ['Frequent flyer', 'spent the most time in the air'], ['Cog hunter', 'found the most cogs'], ['High five hero', 'gave the most high fives'], ['Quick feet', 'ran the furthest'], ['First through the door', 'could not wait'], ['Fashionably late', 'last through the door'], ['Great teammate', 'nobody gets out alone']];
const USUAL = [240, 300, 14, 2, 240, 1, 1, 60, 1.2, 1.4]; // how much of each is remarkable
export class Tally {
	constructor() { this.n = SLOTS.map(() => USUAL.map(() => 0)); this.out = []; this.old = null; }
	look({ s, r }) {
		const o = this.old, add = (i, k, much = 1) => { this.n[i][k] += much; };
		if (o && o.attempt === s.attempt) for (const i of SLOTS) {
			const p = s.players[i], q = o.players[i]; if (!p.present) continue;
			if (p.support >= PLAYER) add(p.support - PLAYER, 0);
			if (r.triggers.some(t => t.box && (t.kind === 'plate' || t.kind === 'heavy') && Math.abs(p.x - t.box.x - t.box.w / 2) < t.box.w / 2 + 0.35 && Math.abs(p.y - t.box.y) < 0.2)) add(i, 1);
			if (p.vy > 4 && q.vy < 3 && !p.thrown) add(i, 2);
			if (p.thrown && !q.thrown && q.support >= PLAYER) add(q.support - PLAYER, 3);
			if (p.support === NONE) add(i, 4);
			if (q.five > 0 && !p.five && s.fives > o.fives) add(i, 6);
			add(i, 7, Math.min(1, Math.abs(p.x - q.x)));
			if (p.inExit && !q.inExit) this.out.push(i);
		}
		if (o && s.cogs !== o.cogs) r.cogs.forEach((c, k) => { if ((s.cogs & ~o.cogs) >> k & 1) { const near = i => s.players[i].present ? Math.hypot(s.players[i].x - c.x, s.players[i].y - c.y) : 1e9; add([...SLOTS].sort((a, b) => near(a) - near(b))[0], 5); } });
		this.old = { attempt: s.attempt, cogs: s.cogs, fives: s.fives, players: s.players.map(p => ({ x: p.x, vy: p.vy, support: p.support, thrown: p.thrown, five: p.five, inExit: p.inExit })) };
	}
	// One each, and every title only once: [seat, number in AWARDS]
	result(seats) {
		const all = [], door = this.out.filter(i => seats.includes(i)); if (door.length > 1) { this.n[door[0]][8] = 1; this.n[door.at(-1)][9] = 1; }
		for (const i of seats) USUAL.forEach((u, k) => { const best = Math.max(...seats.map(j => this.n[j][k])); if (this.n[i][k] > 0 && this.n[i][k] === best) all.push([i, k, best / u]); });
		const got = new Map(); for (const [i, k] of all.sort((a, b) => b[2] - a[2])) if (!got.has(i) && ![...got.values()].includes(k)) got.set(i, k);
		return seats.map(i => [i, got.get(i) ?? 10]);
	}
}
