// The levels. Each one is a row of puzzle pieces, and each piece knows how to draw itself and how two toys get through it.
// The page builds the version for however many friends are there. tests/web_sim.mjs and tests/groups.mjs play every version with the solutions.
import { HAND } from './rooms.js'; // the handmade rooms, for two
const n2 = v => +v.toFixed(3);
// Every piece starts with a 5 wide place to gather (and a checkpoint) from c.x at height c.b. X is where that place ends.
// front / back: what the toy ahead and the toy behind do. They end up in the next gathering place.
const plate = (c, middle, does) => c.add(`plate ${n2(middle - 0.6)} ${n2(c.b)} 1.2 0.2 ${does}`);
const PIECES = {
	step(c, h) { // one friend boosts (low) or throws (high) the other up; a pad up there brings the lift down below
		const X = c.X, W = X + 3.5, b = c.b, top = b + h, lift = c.name('hoist'), high = h > 2.75;
		c.floor(c.x, W); c.add(`platform ${lift} ${n2(W - 2.6)} ${n2(b - 0.3)} 2.5 0.3 0 ${h} 3.5`); c.b = top; plate(c, W + 1.8, lift); c.cog(W - 1.5, b + 3.4); c.x = W + 3; c.start = W;
		return { front: function* (t) { yield* t.go(W - 1.2); if (high) yield* t.toss(t.other); yield* t.until(() => t.full(lift)); yield* t.go(W + 0.7); yield* t.until(() => t.O().x > W + 2.6); },
			back: function* (t) { yield* t.until(() => t.still(t.other, W - 1.2)); yield* t.mount(t.other); if (high) while (t.riding(t.other)) yield { move: 0 }; else yield* t.up(); yield* t.go(W + 1.8); yield* t.until(() => t.O().x > W + 0.4 && t.O().y > top - 0.1); yield* t.go(W + 5); } };
	},
	sling(c, h) { // band only: throw one up, then jump twice on the tight band
		const W = c.X + 1.5, top = c.b + h, b = c.b; c.floor(c.x, W); c.b = top; c.start = W; c.x = W + 1.6; c.cog(W - 2.2, b + 3.4);
		return { front: function* (t) { yield* t.go(W - 1.2); yield* t.toss(t.other); yield* t.go(W - 0.8); yield* t.until(() => t.still(t.other, W + 1.7)); yield* t.sling(W - 0.8, W + 0.5); },
			back: function* (t) { yield* t.until(() => t.still(t.other, W - 1.2)); yield* t.mount(t.other); while (t.riding(t.other)) yield { move: 0 }; yield* t.go(W + 1.7); yield* t.until(() => t.O().y > top - 0.1 && t.O().support === 0); } };
	},
	well(c, deep) { // band only: climb down for the lever, get slung back up
		const X = c.X, A = X + 0.5, E = A + 3.4, m = A + 1.7, b = c.b, door = c.name('door'); c.floor(c.x, A); c.add(`terrain ${n2(A)} ${c.low} 3.4 ${n2(b - deep - c.low)}`); c.start = E;
		c.add(`gate ${door} ${n2(E + 2.6)} ${n2(b)} 0.6 4 0 -4 8 0`, `latch ${n2(m - 0.5)} ${n2(b - deep)} 1 1 ${door}`); c.cog(m, b + 1.7); c.x = E + 3.6;
		return { front: function* (t) { yield* t.go(X); yield* t.until(() => t.still(t.other, X - 1.2)); yield* t.go(m); yield* t.sling(m, X); yield* t.until(() => t.P().support === 0); yield* t.hop(X + 0.2, E + 1.7); yield* t.until(() => t.O().x > E); },
			back: function* (t) { yield* t.go(X - 1.2); yield* t.until(() => t.O().x > E + 0.2 && t.O().support === 0); yield* t.hop(X + 0.2, E + 0.6); } };
	},
	doors(c) { // hold the door, then they hold it for you
		const X = c.X, b = c.b, door = c.name('door'); c.add(`gate ${door} ${n2(X + 0.6)} ${n2(b)} 0.6 4 0 -4 10 0`); plate(c, X - 1.2, door); plate(c, X + 3, door); c.cog(X + 1.9, b + 3.4); c.floor(c.x, X + 4); c.x = X + 4;
		return { front: function* (t) { yield* t.go(X + 0.1); yield* t.until(() => t.full(door)); yield* t.go(X + 3); yield* t.until(() => t.O().x > X + 1.7); },
			back: function* (t) { yield* t.until(() => t.O().x > X - 0.2); yield* t.go(X - 1.2); yield* t.until(() => t.still(t.other, X + 3)); yield* t.go(X + 1.95); } };
	},
	bridge(c, g) { // the pad behind you is their floor
		const X = c.X, E = X + g, b = c.b, span = c.name('bridge'); plate(c, c.x + 1.8, span); c.add(`step ${span} ${n2(X - g)} ${n2(b - 0.5)} ${g} 0.5 ${g} 0 14`); plate(c, E + 2.6, span); c.floor(c.x, X); c.cog(X + g / 2, b + 2.6); c.start = E; c.x = E + 3.6;
		return { front: function* (t) { yield* t.until(() => t.full(span)); yield* t.go(E + 2.6); yield* t.until(() => t.O().x > E + 0.5); }, back: function* (t) { yield* t.until(() => t.still(t.other, E + 2.6)); yield* t.go(E + 1.2); } };
	},
	toss(c, g) { // throw a friend over; they lay the bridge
		const X = c.X, E = X + g, b = c.b, span = c.name('bridge'); c.add(`step ${span} ${n2(X - g)} ${n2(b - 0.5)} ${g} 0.5 ${g} 0 14`); plate(c, E + 2.6, span); c.floor(c.x, X); c.cog(X + g / 2, b + 3.2); c.start = E; c.x = E + 3.6;
		return { front: function* (t) { yield* t.go(X - 0.4); yield* t.toss(t.other); yield* t.until(() => t.full(span)); yield* t.go(E + 1.2); yield* t.until(() => t.O().x > E + 3.5); },
			back: function* (t) { yield* t.until(() => t.still(t.other, X - 0.4)); yield* t.mount(t.other); while (t.riding(t.other)) yield { move: 0 }; yield* t.go(E + 2.6); yield* t.until(() => t.O().x > E + 0.5); yield* t.go(E + 5.6); } };
	},
	seesaw(c, h) { // land on one end, fly off the other
		const X = c.X, W = X + 4.1, b = c.b, top = b + h, lift = c.name('hoist'); c.floor(c.x, W); c.add(`seesaw ${n2(X - 2.8)} ${n2(b)} 1.5 0.2 ${n2(X + 0.2)} ${n2(b)} 1.5 0.2 19`, `platform ${lift} ${n2(W - 2.1)} ${n2(b - 0.3)} 2 0.3 0 ${h} 3.5`); c.b = top; plate(c, W + 1.8, lift); c.cog(X + 1, b + 5.4); c.start = W; c.x = W + 3;
		return { front: function* (t) { yield* t.go(X + 0.95); yield* t.until(() => t.P().support === -1); yield* t.go(W + 0.7); yield* t.until(() => t.still(t.other, W - 1.1)); yield* t.go(W + 1.8); yield* t.until(() => t.O().x > W + 0.4 && t.O().y > top - 0.1); },
			back: function* (t) { yield* t.go(X - 2.05); yield* t.until(() => t.still(t.other, X + 0.95)); for (let i = 0; i < 12; ++i) yield { move: 0 }; yield* t.jump(); yield* t.until(() => t.O().y > top - 0.1 && t.O().support === 0); yield* t.go(W - 1.1); yield* t.until(() => t.full(lift)); yield* t.go(W + 0.7); } };
	},
	lift(c, h) { // you run their lift, they run yours
		const X = c.X, W = X + 4.1, b = c.b, top = b + h, lift = c.name('lift'); c.floor(c.x, W); plate(c, X - 1.2, lift); c.add(`platform ${lift} ${n2(W - 2.6)} ${n2(b - 0.3)} 2.5 0.3 0 ${h} 3.5`); c.b = top; plate(c, W + 1.8, lift); c.cog(X - 0.5, b + 3.4); c.start = W; c.x = W + 3;
		return { front: function* (t) { yield* t.go(X + 0.6); yield* t.until(() => t.down(lift)); yield* t.go(W - 1.3); yield* t.until(() => t.full(lift)); yield* t.go(W + 0.6); yield* t.until(() => t.down(lift) && t.still(t.other, W - 1.3)); yield* t.go(W + 1.8); yield* t.until(() => t.O().x > W + 0.4 && t.O().y > top - 0.1); },
			back: function* (t) { yield* t.until(() => t.still(t.other, W - 1.3)); yield* t.go(X - 1.2); yield* t.until(() => t.O().x > W + 0.45); yield* t.go(X); yield* t.until(() => t.down(lift)); yield* t.go(W - 1.3); yield* t.until(() => t.full(lift)); yield* t.go(W + 0.7); } };
	},
	lanes(c, n) { // one above, one below, opening each other's way
		const X = c.X, S = X + 1.2, b = c.b, Z = S + 6 * n + 0.5, low = [], up = []; c.floor(c.x, Z + 0.5); c.add(`terrain ${n2(S)} ${n2(b + 2.2)} ${n2(Z - S)} 0.4`);
		for (let k = 0; k < n; ++k) {
			const s = S + 6 * k; low.push(c.name('low')); up.push(c.name('up'));
			c.add(`gate ${low[k]} ${n2(s + 3)} ${n2(b)} 0.6 2.2 0 -2.2 8 0`, `gate ${up[k]} ${n2(s + 4)} ${n2(b + 2.6)} 0.6 3.2 0 3.2 8 0`, `plate ${n2(s + 1.2)} ${n2(b + 2.6)} 1.2 0.2 ${low[k]}`); plate(c, s + 5.2, up[k]);
		}
		c.cog(S + 2.9, b + 5.6); c.x = Z + 0.5;
		return { front: function* (t) { yield* t.go(X); yield* t.until(() => t.O().y > b + 2.5 && t.O().support === 0); for (let k = 0; k < n; ++k) { yield* t.until(() => t.full(low[k])); yield* t.go(S + 6 * k + 5.2); yield* t.until(() => t.O().x > S + 6 * k + 5.1); } yield* t.until(() => t.O().x > Z + 2 && t.O().support === 0); },
			back: function* (t) { yield* t.until(() => t.still(t.other, X)); yield* t.mount(t.other); yield* t.up(); for (let k = 0; k < n; ++k) { yield* t.go(S + 6 * k + 1.8); yield* t.until(() => t.full(up[k])); yield* t.go(S + 6 * k + 5.6); } yield* t.go(Z + 4.1); } };
	},
	sweep(c, n, seconds = 4) { // brushes: one at a time
		const X = c.X, b = c.b, span = c.band ? 1 : 2, L = span + 4.4, at = k => X + L * k; c.floor(c.x, X + L * n); for (let k = 0; k < n; ++k) c.add(`sweeper ${n2(at(k) + 1)} ${n2(b)} 0.8 1 ${span} 0 ${seconds}`); if (c.dark) plate(c, at(n) - 0.8, 'light'); c.cog(X + 2.4, b + 3.4); c.x = at(n);
		return { front: function* (t) { for (let k = 0; k < n; ++k) { yield* t.go(at(k) + 0.1); yield* t.until(() => t.still(t.other, at(k) - 0.9)); yield* t.dodge(at(k) + span + 2.5); yield* t.until(() => t.O().x > at(k) + 0.7); yield* t.go(at(k) + span + 3.4); yield* t.until(() => t.O().x > at(k) + span + 2 && t.O().support === 0); } },
			back: function* (t) { for (let k = 0; k < n; ++k) { yield* t.go(at(k) - 0.9); yield* t.until(() => t.O().x > at(k) + 1); yield* t.dodge(at(k) + span + 2.4); } } };
	},
	stones(c, n, g) { // little islands with room for two
		const X = c.X, b = c.b, step = 2.2 + g, at = k => k < 0 ? X - 1.1 : X + g + 1.1 + step * k; c.floor(c.x, X); for (let k = 0; k < n; ++k) c.add(`terrain ${n2(X + g + step * k)} ${c.low} 2.2 ${n2(b - c.low)}`);
		if (c.dark) plate(c, at(n - 1) + 0.4, 'light'); c.cog(at(0) + step / 2, b + 2.4); const c2 = c.start = c.x = X + g + step * n;
		return { front: function* (t) { yield* t.go(at(-1) + 0.6); for (let k = 0; k <= n; ++k) { yield* t.until(() => t.still(t.other, at(k - 1) - 0.45)); yield* t.hop(at(k - 1) + 0.85, k < n ? at(k) + 0.6 : c2 + 1.8); } yield* t.until(() => t.O().x > c2 && t.O().support === 0); },
			back: function* (t) { yield* t.go(at(-1) - 0.45); for (let k = 0; k <= n; ++k) { const x = k < n ? at(k) + 0.6 : c2 + 1.8; yield* t.until(() => t.still(t.other, x)); yield* t.hop(at(k - 1) + 0.85, k < n ? at(k) - 0.45 : c2 + 0.7); } } };
	},
	ferry(c, g) { // leaves when everybody is aboard
		const X = c.X, E = X + 3 + g, b = c.b, boat = c.name('ferry'); c.floor(c.x, X); c.add(`gate ${boat} ${n2(X)} ${n2(b - 0.5)} 3 0.5 ${g} 0 3 1.5`, `crowd ${n2(X + 1.05)} ${n2(b)} ${n2(g + 1.95)} 2 ${boat}`); plate(c, E + 2.6, boat); c.cog(X + 1.5 + g / 2, b + 2.8); c.start = E; c.x = E + 3.6;
		return { front: function* (t) { yield* t.board(X + 2.4, boat); yield* t.go(E + 2.6); yield* t.until(() => t.O().x > E + 0.5); }, back: function* (t) { yield* t.until(() => t.O().x > X + 2); yield* t.board(X + 1.4, boat); yield* t.until(() => t.O().x > E + 1.5); yield* t.go(E + 1.2); } };
	},
	pins(c, n) { // jump over
		const X = c.X, b = c.b, w = c.band ? 1.4 : 2, L = w + 3, at = k => X + L * k; c.floor(c.x, at(n)); for (let k = 0; k < n; ++k) c.add(`hazard ${n2(at(k) + 0.6)} ${n2(b)} ${w} 0.35`); if (c.dark) plate(c, at(n) - 0.9, 'light'); c.cog(X + 1.6, b + 2.6); c.x = at(n);
		return { front: function* (t) { for (let k = 0; k < n; ++k) { yield* t.go(at(k) - 0.2); yield* t.until(() => t.still(t.other, at(k) - 1.1)); yield* t.hop(at(k), at(k) + w + 2.1); yield* t.until(() => t.O().x > at(k) + w + 0.7 && t.O().support === 0); } },
			back: function* (t) { for (let k = 0; k < n; ++k) { yield* t.go(at(k) - 1.1); yield* t.until(() => t.still(t.other, at(k) + w + 2.1)); yield* t.hop(at(k), at(k) + w + 1.15); } } };
	},
	drop(c, d) { // hop down
		const X = c.X, top = c.b; c.floor(c.x, X); c.cog(X + 1.2, c.b + 1.6); c.b = n2(c.b - d); c.start = X; c.x = X + 2;
		return { front: function* (t) { yield* t.go(X + 5.6); yield* t.until(() => t.P().support !== -1); }, back: function* (t) { yield* t.until(() => t.O().y < top - 0.8); yield* t.go(X + 2.5); yield* t.until(() => t.P().support !== -1); } };
	},
	end(c, high) { // the mainspring and the door
		const X = c.X, b = c.b; c.floor(c.x, X + 9); c.add(`item ${n2(X + 0.7)} ${n2(b + (high ? 3.2 : 0.2))} 0.6 0.6`, `exit ${n2(X + 5)} ${n2(b)} 1.5 2.2`); if (c.dark) plate(c, X + 3.2, 'light'); c.right = X + 9;
		return { front: function* (t) { if (high) { yield* t.go(X + 1); yield* t.until(() => t.collected() && t.O().support === 0); } yield* t.go(X + 7.5); },
			back: function* (t) { if (high) { yield* t.until(() => t.still(t.other, X + 1)); yield* t.mount(t.other); yield* t.jump(); if (!t.collected()) yield* t.jump(); yield* t.go(X + 2.6); } yield* t.go(X + 7.5); } };
	},
};
const HINT = { step: 'Give your friend a boost. They send the lift down.', sling: 'Throw one up. Then jump twice on the tight band.', well: 'One stays up and stands firm. One goes down for the lever.', doors: 'Hold the door. Then they hold it for you.', bridge: 'Your pad is their floor.', toss: 'Throw your friend over. They lay the bridge.',
	seesaw: 'Jump onto one end. Your friend flies off the other.', lift: 'You run their lift. They run yours.', lanes: 'One above, one below. Open each other’s way.', sweep: 'Jump the brush when it comes at you.', stones: 'One hop at a time. Leave room for two.', ferry: 'It leaves when you are both aboard.', pins: 'Mind the pins.', drop: 'Down you go.' };

// ---- Three to ten friends. The same level names and themes, but every piece is built for exactly N toys:
// chains of doors that each keep somebody behind, pads that need several bodies, towers of three, launches for a whole row.
const room = n => n * 0.85 + 0.2; // how wide a pad for n toys is
const heavy = (c, x, n, does) => c.add(n > 1 ? `heavy ${n2(x)} ${n2(c.b)} ${n2(room(n))} 0.2 ${n} ${does}` : `plate ${n2(x)} ${n2(c.b)} ${n2(room(n))} 0.2 ${does}`);
const lever = (c, x, ...does) => does.forEach(d => c.add(`latch ${n2(x - 0.5)} ${n2(c.b)} 1 1 ${d}`));
// One after another over something. q: my turn. Those who are over keep the landing free.
function* convoy(t, q, { line, wait, land, cross }) {
	const over = i => t.all()[i].x > line && t.all()[i].support !== -1, count = () => t.order.filter(over).length, me = t.me;
	const clear = () => !t.order.some(i => i !== me && t.all()[i].x > line - 0.3 && Math.abs(t.all()[i].x - land) < 0.8);
	while (!over(me) && !(count() >= q && clear())) yield { move: t.toward(wait - 0.95 * Math.max(0, q - count())) };
	if (!over(me)) yield* cross();
	while (count() < t.n) yield { move: t.toward(land + 0.95 * Math.max(1, count() - q)) };
}
// A lever at the top of a wall slides two shelves out below it
const shelves = (c, W, h) => { const a = c.name('shelf'), z = c.name('shelf'); c.add(`step ${a} ${n2(W + 0.1)} ${n2(c.b + h / 3 - 0.3)} 2 0.3 -4.3 0 12`, `step ${z} ${n2(W + 0.1)} ${n2(c.b + h * 2 / 3 - 0.3)} 2 0.3 -2.1 0 12`); c.b = n2(c.b + h); lever(c, W + 1.2, a, z); return a; };
const climb = (t, q, W) => convoy(t, q, { line: W + 0.2, wait: W - 3.2, land: W + 0.7, *cross() { yield* t.go(W - 3.2); yield* t.until(() => t.P().support !== -1); const floor = t.P().y; while (t.P().y < floor + 0.5) { yield* t.jump(); yield* t.go(W - 3.2); } yield* t.go(W - 2.6); yield* t.up(); yield* t.go(W - 1); yield* t.until(() => t.P().support !== -1); yield* t.up(); yield* t.go(W + 0.7); } });
const GROUP = {
	doors(c, N, most = 3) { // somebody stays behind at every door, until the last one pulls the lever
		const k = Math.min(N - 1, most), gates = [], stand = Array(N).fill(0); let x = c.X, left = N - 1, r = N - 1;
		for (let j = 0; j < k; ++j) {
			const w = Math.ceil(left / (k - j)), g = c.name('door'); left -= w; gates.push(g); heavy(c, x + 0.3, w, g);
			for (let i = w - 1; i >= 0; --i) stand[r--] = x + 0.3 + room(w) - 0.5 - 0.85 * i;
			x += 0.3 + room(w) + 0.5; c.add(`gate ${g} ${n2(x)} ${n2(c.b)} 0.6 4.6 0 -4.6 12 0`); x += 0.8;
		}
		lever(c, x + 1.2, ...gates); stand[0] = x + 1.2; c.cog((c.X + x) / 2, c.b + 3.4); c.floor(c.x, x + 2.2); c.x = x + 2.2;
		return function* (t, q) { yield* t.go(stand[q]); yield* t.until(() => t.pulled(gates[0]) && gates.every(g => t.full(g))); };
	},
	bridge(c, N, g) { // everybody but one holds the floor
		const X = c.X, E = X + g, span = c.name('bridge'); heavy(c, X - 1.2 - room(N - 1), N - 1, span); c.add(`step ${span} ${n2(X - g)} ${n2(c.b - 0.5)} ${g} 0.5 ${g} 0 14`); lever(c, E + 1.6, span); c.floor(c.x, X); c.cog(X + g / 2, c.b + 2.6); c.start = E; c.x = E + 2.6;
		return function* (t, q) { if (q) { yield* t.go(X - 1.6 - 0.85 * (q - 1)); yield* t.until(() => t.pulled(span)); } else { yield* t.go(X - 0.45); yield* t.until(() => t.full(span)); yield* t.go(E + 1.6); } };
	},
	toss(c, N, g) { // throw enough friends over to hold the far pad down
		const X = c.X, E = X + g, w = N < 4 ? 1 : N < 7 ? 2 : 3, span = c.name('bridge'), pad = E + 0.8 + 0.9 * (N - w); c.add(`step ${span} ${n2(X - g)} ${n2(c.b - 0.5)} ${g} 0.5 ${g} 0 14`); heavy(c, pad, w, span); c.floor(c.x, X); c.cog(X + g / 2, c.b + 3.2); c.start = E; c.x = pad + room(w) + 0.3;
		return function* (t, q) {
			if (q === 0) { yield* t.go(X - 0.4); for (let i = 1; i <= w; ++i) yield* t.toss(t.order[i]); yield* t.until(() => t.full(span)); return; }
			if (q > w) { yield* t.until(() => t.full(span)); return; }
			yield* t.until(() => t.still(t.order[0], X - 0.4) && (q === 1 || t.p(q - 1).x > E + 1 && t.p(q - 1).support === 0)); yield* t.mount(t.order[0]); while (t.riding(t.order[0])) yield { move: 0 };
			yield* t.go(pad + room(w) - 0.5 - 0.85 * (q - 1)); yield* t.until(() => t.full(span) && t.order.every((_, i) => i > 0 && i <= w || t.p(i).x > E + 0.4));
		};
	},
	step(c, N, h) { // low wall: one boosts. High wall: a tower of three, and the middle one throws
		const X = c.X, W = X + 3.5, tall = h > 2.75; c.floor(c.x, W); c.cog(W - 1.5, c.b + 3.4); if (tall) h += 1; const s = shelves(c, W, h); c.start = W; c.x = W + 2;
		return function* (t, q) {
			const top = tall ? 2 : 1, [base] = t.order;
			if (q === 0) { yield* t.go(W - 1.2); yield* t.until(() => t.pulled(s) && t.full(s) && (!tall || t.p(1).x > W + 0.2 && t.p(1).support === 0)); }
			else if (q <= top) {
				yield* t.until(() => t.still(base, W - 1.2) && (q === 1 || t.p(1).support === 32 + base && t.still(t.order[1], W - 1.2))); yield* t.mount(t.order[q - 1]);
				if (q === top) { if (tall) while (t.riding(t.order[1])) yield { move: 0 }; else yield* t.up(); yield* t.go(W + 1.2); }
				else { yield* t.toss(t.order[2]); yield* t.until(() => t.pulled(s) && t.full(s)); }
			}
			else yield* t.until(() => t.pulled(s) && t.full(s));
			yield* climb(t, q <= top ? top - q : q, W);
		};
	},
	sling(c, N, h) { // band: throw one up, the band brings the rest, one by one
		const W = c.X + 1.5; c.cog(W - 2.2, c.b + 3.4); c.floor(c.x, W); c.b = n2(c.b + h); c.start = W; c.x = W + 1.2;
		return function* (t, q) {
			const [flyer, base] = t.order; // the one at the end of the chain flies, so only one band pulls
			if (q === 0) { yield* t.go(W - 1); yield* t.until(() => t.still(base, W - 2.7)); yield* t.mountRight(base); while (t.riding(base)) yield { move: 0 }; yield* t.go(W + 1.6); }
			else if (q === 1) { yield* t.go(W - 2.7); yield* t.toss(flyer); }
			else { yield* t.go(W - 3.7 - 0.95 * (q - 2)); yield* t.until(() => t.p(0).x > W + 0.4 && t.p(0).support === 0); }
			yield* convoy(t, q, { line: W + 0.1, wait: W - 0.8, land: W + 0.6, cross: () => t.sling(W - 0.8, W + 0.6) });
		};
	},
	well(c, N, deep) { // band: one goes down for the lever, the others are the anchor
		const X = c.X, A = X + 0.5, E = A + 3.4, m = A + 1.7, b = c.b, door = c.name('door'); c.floor(c.x, A); c.add(`terrain ${n2(A)} ${c.low} 3.4 ${n2(b - deep - c.low)}`, `gate ${door} ${n2(E + 2.6)} ${n2(b)} 0.6 4 0 -4 8 0`, `latch ${n2(m - 0.5)} ${n2(b - deep)} 1 1 ${door}`); c.cog(m, b + 1.7); c.start = E; c.x = E + 3.6;
		return function* (t, q) {
			if (q === 0) { yield* t.go(X); yield* t.until(() => t.still(t.order[1], X - 1.2)); yield* t.go(m); yield* t.sling(m, X); }
			else { yield* t.go(X - 1.2 - 0.9 * (q - 1)); yield* t.until(() => t.pulled(door) && t.p(0).x < A && t.p(0).support === 0); }
			yield* convoy(t, q, { line: E, wait: X, land: E + 0.8, *cross() { while (t.P().x < X + 0.2) yield { move: 1 }; yield { move: 1, jump: true }; while (t.P().support === -1 && t.P().y > b - 1.2) yield { move: t.toward(E + 0.8) }; if (t.P().y < b - 1) yield* t.sling(m, E + 0.8); else yield* t.go(E + 0.8); } });
		};
	},
	seesaw(c, N, h) { // launch a whole row of friends
		const X = c.X, M = Math.min(N - 1, 4), P = X - 0.6, R = P + room(M), W = R + 0.4; c.floor(c.x, W); c.add(`seesaw ${n2(X - 2.8)} ${n2(c.b)} 1.5 0.2 ${n2(P)} ${n2(c.b)} ${n2(room(M))} 0.2 19`); c.cog(P + 0.6, c.b + 5.4); const s = shelves(c, W, h); c.start = W; c.x = W + 2;
		return function* (t, q) {
			if (q < M) { yield* t.go(R - 0.5 - 0.85 * q); yield* t.until(() => t.P().support === -1); for (let i = 0; i < 70 && Math.abs(t.P().x - W - 0.7 - 0.95 * (M - q)) > 0.2; ++i) yield { move: t.toward(W + 0.7 + 0.95 * (M - q)) }; }
			else if (q === M) { yield* t.go(X - 2.05); yield* t.until(() => t.order.slice(0, M).every((_, i) => t.still(t.order[i], R - 0.5 - 0.85 * i))); for (let i = 0; i < 12; ++i) yield { move: 0 }; yield* t.jump(); }
			yield* t.until(() => t.pulled(s) && t.full(s)); yield* climb(t, q, W);
		};
	},
	lift(c, N, h) { // two crews, each runs the lift for the other. Its first pad lies before the gathering place (see build)
		const X = c.X, a = Math.floor(N / 2), f = N - a, b = c.b, lift = c.early, P = c.x - 0.3 - room(a), L = X + 0.3, wide = f * 0.85 + 0.5, W = L + wide + 0.1, on = i => L + wide - 0.6 - 0.85 * i, pad = W + 1; c.floor(c.x, W); c.add(`gate ${lift} ${n2(L)} ${n2(b - 0.3)} ${n2(wide)} 0.3 0 ${h} 4 2`); c.cog(X - 0.5, b + 3.4); c.b = n2(b + h); heavy(c, pad, f, lift); c.start = W; c.x = pad + room(f) + 0.9 * f + 0.4; const top = c.b;
		return function* (t, q) {
			const back = t.order.slice(f), front = t.order.slice(0, f);
			if (q < f) { yield* t.until(() => t.down(lift)); yield* t.go(on(q)); yield* t.until(() => t.full(lift) && t.P().y > top - 0.1); yield* t.go(pad + room(f) + 0.5 + 0.9 * (f - 1 - q)); yield* t.until(() => t.down(lift) && back.every((i, k) => t.still(i, on(k)))); yield* t.go(pad + room(f) - 0.5 - 0.85 * q); yield* t.until(() => t.full(lift) && back.every(i => t.all()[i].y > top - 0.1)); }
			else { yield* t.until(() => front.every((i, k) => t.still(i, on(k)))); yield* t.go(P + room(a) - 0.5 - 0.85 * (q - f)); yield* t.until(() => front.every(i => t.all()[i].x > W && t.all()[i].y > top - 0.1)); yield* t.go(X - 0.7 - 0.85 * (q - f)); yield* t.until(() => t.down(lift)); yield* t.go(on(q - f)); yield* t.until(() => t.full(lift)); }
		};
	},
	lanes(c, N, n) { // half above, half below
		const X = c.X, a = Math.floor(N / 2), d = N - a, b = c.b, S = X + 1.2, low = [], up = [], U = [], D = []; let s = S;
		for (let k = 0; k < n; ++k) {
			low.push(c.name('low')); up.push(c.name('up')); U.push(s + 0.9 + room(a) - 0.5); c.b = n2(b + 2.6); heavy(c, s + 0.9, a, low[k]); c.b = b; const g = s + 0.9 + room(a) + 0.5; c.add(`gate ${low[k]} ${n2(g)} ${n2(b)} 0.6 2.2 0 -2.2 8 0`);
			heavy(c, g + 1.1, d, up[k]); D.push(g + 1.1 + room(d) - 0.5); s = Math.max(g + 1.1 + room(d) - 0.6, g + 1); c.add(`gate ${up[k]} ${n2(s)} ${n2(b + 2.6)} 0.6 3.2 0 3.2 8 0`); s += 0.6;
		}
		const Z = s + 0.6, gates = up.map((_, k) => D[k] - 0.1); c.floor(c.x, Z + 0.5); c.add(`terrain ${n2(S)} ${n2(b + 2.2)} ${n2(Z - S)} 0.4`); c.cog(S + 2, b + 5.6); c.x = Z + 0.5;
		return function* (t, q) {
			const above = t.order.slice(1, a + 1), below = t.order.filter((_, i) => i === 0 || i > a), is = q >= 1 && q <= a, i = is ? q - 1 : q === 0 ? 0 : q - a;
			if (is) { yield* t.until(() => t.still(t.order[0], X) && (q === 1 || t.p(q - 1).y > b + 2.5 && t.p(q - 1).support === 0 && t.p(q - 1).x > S + 1)); yield* t.mount(t.order[0]); yield* t.up(); }
			else { if (q === 0) yield* t.go(X); yield* t.until(() => above.every(k => t.all()[k].y > b + 2.5 && t.all()[k].support === 0)); }
			for (let k = 0; k < n; ++k) {
				if (is) { yield* t.go(U[k] - 0.85 * i); yield* t.until(() => t.full(up[k]) && below.every(j => t.all()[j].x > U[k])); }
				else { yield* t.until(() => t.full(low[k])); yield* t.go(D[k] - 0.85 * i); yield* t.until(() => above.every(j => t.all()[j].x > D[k] + 0.9)); }
			}
			if (is) yield* t.until(() => true);
		};
	},
	sweep(c, N, n, seconds = 4) {
		const X = c.X, span = c.band ? 1 : 2, turns = N > 4 ? 1 : n, L = span + 3 + 0.95 * N, at = k => X + L * k; for (let k = 0; k < turns; ++k) c.add(`sweeper ${n2(at(k) + 1)} ${n2(c.b)} 0.8 1 ${span} 0 ${seconds}`); c.floor(c.x, at(turns)); if (c.dark) plate(c, at(turns) - 0.8, 'light'); c.cog(X + 2.4, c.b + 3.4); c.x = at(turns);
		return function* (t, q) { for (let k = 0; k < turns; ++k) yield* convoy(t, q, { line: at(k) + span + 1.9, wait: at(k), land: at(k) + span + 2.4, cross: () => t.dodge(at(k) + span + 2.4) }); };
	},
	pins(c, N, n) {
		const X = c.X, w = c.band ? 1.4 : 2.2, turns = N > 4 ? 1 : n, L = w + 1.6 + 0.95 * N, at = k => X + L * k; for (let k = 0; k < turns; ++k) c.add(`hazard ${n2(at(k) + 0.6)} ${n2(c.b)} ${w} 0.35`); c.floor(c.x, at(turns)); if (c.dark) plate(c, at(turns) - 0.9, 'light'); c.cog(X + 1.6, c.b + 2.6); c.x = at(turns);
		return function* (t, q) { for (let k = 0; k < turns; ++k) yield* convoy(t, q, { line: at(k) + 0.7 + w, wait: at(k) - 0.1, land: at(k) + w + 1.3, cross: () => t.hop(at(k), at(k) + w + 1.3) }); };
	},
	stones(c, N, n, g) { // islands with room for everybody
		const X = c.X, turns = N > 4 ? Math.min(n, 2) : n, wide = 0.95 * N + 1, step = wide + g, from = k => k < 0 ? X : X + g + wide + step * k; c.floor(c.x, X); for (let k = 0; k < turns; ++k) c.add(`terrain ${n2(X + g + step * k)} ${c.low} ${n2(wide)} ${n2(c.b - c.low)}`);
		if (c.dark) plate(c, from(turns - 1) - 1, 'light'); c.cog(X + g + wide / 2, c.b + 2.4); c.start = c.x = X + g + step * turns;
		return function* (t, q) { for (let k = -1; k < turns; ++k) yield* convoy(t, q, { line: from(k) + g - 0.1, wait: from(k) - 0.7, land: from(k) + g + 0.8, cross: () => t.hop(from(k) - 0.3, from(k) + g + 0.8) }); };
	},
	ferry(c, N, g) { // leaves when the last one is aboard
		const X = c.X, wide = N * 0.85 + 1.3, E = X + wide + g, boat = c.name('ferry'); c.floor(c.x, X); c.add(`gate ${boat} ${n2(X)} ${n2(c.b - 0.5)} ${n2(wide)} 0.5 ${g} 0 3 1.5`, `crowd ${n2(X + 1.05)} ${n2(c.b)} ${n2(E - X - 1.05)} 2 ${boat}`); lever(c, E + 1.2, boat); c.cog(X + wide / 2 + g / 2, c.b + 2.8); c.start = E; c.x = E + 2.2;
		return function* (t, q) { yield* t.board(X + wide - 0.6 - 0.85 * q, boat); };
	},
	drop(c, N, d) { const X = c.X; c.floor(c.x, X); c.cog(X + 1.2, c.b + 1.6); c.b = Math.max(0, n2(c.b - d)); c.start = X; c.x = X + 1.4; return function* (t) { yield* t.go(X + 1); }; },
	end(c, N, high) {
		const X = c.X, b = c.b, D = X + 5; c.floor(c.x, X + 9); c.add(`item ${n2(X + 0.7)} ${n2(b + (high ? 3.2 : 0.2))} 0.6 0.6`, `exit ${n2(D)} ${n2(b)} 1.5 2.2`); if (c.dark) plate(c, X + 3.2, 'light'); c.right = X + 9;
		return function* (t, q) {
			if (high && q === 0) { yield* t.go(X + 1); yield* t.until(() => t.collected() && t.p(1).support === 0); }
			else if (high && q === 1) { yield* t.until(() => t.still(t.order[0], X + 1)); yield* t.mount(t.order[0]); yield* t.jump(); if (!t.collected()) yield* t.jump(); yield* t.go(X + 2.6); }
			else if (high) { yield* t.go(X - 1.6 - 0.95 * (q - 2)); yield* t.until(() => t.collected()); }
			yield* t.go(D + 2.5);
		};
	},
};
const GROUP_HINT = { ...HINT, doors: 'Leave somebody at every door. The last one pulls the lever.', bridge: 'Everybody on the pad. One runs.', toss: 'Throw enough friends over to hold the far pad.', step: 'One goes up first and pulls the lever.', sling: 'Throw one up. Then jump twice on the tight band.', well: 'One goes down. Everybody else stands firm.', seesaw: 'Line up on the long end. One jumps on the short end.', lift: 'Two crews. Each runs the lift for the other.', lanes: 'Half above, half below.', stones: 'One at a time. Make room for the next.', ferry: 'It leaves when the last one is aboard.' };

// file = a handmade room in Content/Rooms; otherwise: name, pieces, and * for a high mainspring
export const CHAPTERS = [
	{ name: 'First Steps', line: 'Learn to help each other.', levels: [
		{ file: 'helping_hand', group: ['Helping Hand', 'step2.4','*'] }, ['Hello, You', 'doors'], { file: 'head_ride', group: ['Head Ride', 'pins1','*'] }, ['A Leg Up', 'step2.4 drop2.4'], ['Mind the Brush', 'sweep1', '*'], { file: 'keep_it_open', group: ['Keep It Open', 'doors'] }, ['Two by Two', 'stones1,2 doors'], ['Up and Over', 'step2.4 step2.4 drop4.8'], ['Pins and Needles', 'pins2 step2.6'], { file: 'group_jump', group: ['Group Jump', 'stones1,2.2 step2.6'] },
		['After You', 'doors stones2,2.2 doors'], ['Good Morning', 'sweep1 step2.5 drop2.5 pins1', '*'], ['All Aboard', 'ferry4 step2.5'], ['Little Islands', 'stones3,2.4 sweep1'], { file: 'key_relay', group: ['Key Relay', 'step2.6 toss5.5'] }, ['Toy Parade', 'pins2 doors ferry5'], ['The Landing', 'step2.6 sweep1 step2.6 stones2,2.4', '*'], ['Hand in Hand', 'doors pins1 doors sweep2'],
		['Shelf Life', 'step2.7 ferry4 drop2.7 doors step2.4'], ['Graduation', 'sweep2 stones2,2.6 step2.7 doors ferry6', '*']] },
	{ name: 'The Rubber Band', line: 'You are tied together. It stretches, but only a little.', ribbon: 3.5, levels: [
		{ file: 'dont_pull_yet', group: ["Don't Pull Yet", 'stones2,2.2'] }, ['Snap', 'pins1 stones1,2'], ['First Sling', 'sling2.9'], ['Wishing Well', 'well3.2'], ['Tug of Love', 'doors stones2,2.2'], { file: 'bungee', group: ['Bungee', 'well3.4 sling3.1'] }, ['Boing', 'sling3 drop3 sling3.1'], ['Brushed Together', 'sweep1 sling3', '*'], ['Deep Down', 'well3.6 pins1 well3.2'], ['Elastic Steps', 'stones3,2.4 sling3'],
		['Twang', 'sling3.1 stones2,2.4 well3.4'], ['Stretch Limo', 'ferry4 doors sling3', '*'], { file: 'up_we_go', group: ['Up We Go', 'sling3 sling3 sling3'] }, ['Snap Back', 'well3.6 sling3.2 drop3.2 sweep1'], ['Loose Ends', 'pins2 doors well3.4 stones1,2.6'], ['High Tension', 'sling3.1 sling3.1 sling3.1 drop5 drop4.3', '*'], ['Knot Today', 'sweep2 well3.8 doors'], ['Double Dip', 'well3.6 sling3.2 well3.6 ferry4'],
		['Never Let Go', 'stones3,2.6 sling3.2 sweep1 well3.6 drop3.2', '*'], { file: 'big_windup', group: ['The Big Wind-Up', 'stones2,2.2 sweep1 sling3 ferry5 well3.4'] }] },
	{ name: 'Hold the Door', line: 'Whoever is through helps the other.', levels: [
		['Door Duty', 'doors doors'], ['Bridge Buddies', 'bridge5'], ['Going Up', 'lift3.6'], ['Upstairs, Downstairs', 'lanes1'], { file: 'leapfrog', group: ['Leapfrog', 'doors bridge5 lift3.6'] }, ['Your Turn', 'bridge6 doors bridge5'], ['Room Service', 'lift4 doors drop4', '*'], ['Two Lanes', 'lanes2'], ['Please Hold', 'doors sweep1 bridge6'], ['Elevator Pitch', 'lift3.6 lift3.6 drop5 drop2.2'],
		{ file: 'lift_operators', group: ['Lift Operators', 'lift4 lift4'] }, ['Knock Knock', 'doors doors bridge7 doors'], ['Mezzanine', 'lift4 lanes1 drop4'], ['The Long Hall', 'lanes3', '*'], ['Pass It On', 'bridge7 stones2,2.4 lift4'], ['Doorbell', 'doors lanes1 sweep1 doors'], { file: 'crossed_wires', group: ['Crossed Wires', 'lanes2 doors'] }, ['Top Floor', 'lift4 bridge6 lift4 doors', '*'], ['Skeleton Key', 'lanes2 lift4.4 bridge7 drop4.4'], ['Grand Hotel', 'doors lift4.4 lanes2 bridge7 sweep2 doors', '*']] },
	{ name: 'Lights Out', line: 'Only one of you can hold the lamp.', dark: true, levels: [
		['Night Light', 'pins1'], ['Tiptoe', 'stones2,2'], ['Who Is There', 'sweep1'], { file: 'night_shift', group: ['Night Shift', 'stones2,2.2 sweep1'] }, ['Creaky Floor', 'bridge5 pins1'], ['Under the Bed', 'doors sweep1', '*'], ['Stargazing', 'step2.5 stones2,2.2 drop2.5'], ['Shadow Play', 'pins2 bridge6'], ['Hide and Seek', 'sweep1 doors sweep1'], ['Sleepwalkers', 'stones3,2.4 lift3.8'],
		{ file: 'blind_faith', group: ['Blind Faith', 'bridge6 sweep1 step2.7'] }, ['Midnight Snack', 'lift3.6 pins2 drop3.6 doors', '*'], ['Firefly', 'bridge6 stones2,2.4 bridge6'], ['Bump in the Night', 'sweep2 step2.6 pins1'], ['Moonlit Hall', 'lanes1 sweep1'], ['Lullaby', 'stones2,2.4 toss6 sweep1', '*'], ['Attic', 'step2.7 step2.7 pins2 drop5.4'], ['Lanterns', 'pins2 sweep1 stones3,2.5 doors'], ['The Dark Half', 'lanes2 bridge7 sweep1', '*'], ['Until Morning', 'sweep2 stones2,2.6 lift4 pins2 bridge7 doors']] },
	{ name: 'Up in the Air', line: 'Throw, launch, fly.', levels: [
		['Paper Plane', 'toss5.5'], ['Wheee', 'step3.1'], { file: 'special_delivery', group: ['Special Delivery', 'toss6 step3.2'] }, ['Playground', 'seesaw3.4'], ['Hop, Skip, Throw', 'stones1,2.4 toss6'], ['Air Mail', 'toss6 step3.2 drop3.2', '*'], { file: 'seesaw', group: ['Seesaw', 'seesaw3.8 pins1'] }, ['Up, Up', 'seesaw3.6 step3.2'], ['Leap of Faith', 'toss6.5 toss6.5'], ['Trampoline', 'seesaw3.8 drop3.8 seesaw3.8'],
		['Cloud Nine', 'step3.2 stones3,2.4 step3.2', '*'], ['Catch Me', 'toss6.5 sweep1 toss6.5'], ['Frequent Flyers', 'seesaw3.6 toss6.5 drop3.6 step3.2'], ['Turbulence', 'sweep2 seesaw3.8 toss6'], ['Kite Weather', 'step3.3 toss6.5 seesaw3.8', '*'], ['Free Fall', 'seesaw3.8 seesaw3.8 drop5 drop2.6 toss7'], ['Loop the Loop', 'toss7 seesaw3.8 stones2,2.6 step3.3'], ['Jet Lag', 'step3.3 sweep1 toss7 doors seesaw3.8', '*'],
		['Above the Rooftops', 'seesaw3.8 toss7 step3.3 stones3,2.6 toss7'], { file: 'clock_tower', group: ['The Clock Tower', 'seesaw3.8 step3.2 lift4 sweep1'] }] },
];

// Turns a level into a room file and the moves that finish it
export function build(chapter, [name, plan, high], N = 2) {
	const wide = N > 2 ? 3.3 + 0.85 * N : 5;
	const list = [...plan.split(' '), 'end'], wells = plan.includes('well'), lines = [], spots = [], acts = [], hints = []; let ids = 0, tallest = 0;
	const c = { x: 0, b: 0, low: wells ? -8 : -4, band: !!chapter.ribbon, dark: !!chapter.dark, start: 0, right: 0,
		add: (...l) => lines.push(...l), name: s => s + ++ids, cog: (x, y) => spots.push([n2(x), n2(y)]),
		floor(from, to) { this.add(`terrain ${n2(this.start)} ${this.low} ${n2(to - this.start)} ${n2(this.b - this.low)}`); this.start = to; } };
	list.forEach((word, n) => {
		const [, kind, numbers] = word.match(/^([a-z]+)(.*)$/);
		if (N > 2 && kind === 'lift') { const a = Math.floor(N / 2); heavy(c, c.x + 0.3, a, c.early = c.name('lift')); c.x += room(a) + 0.6; }
		const from = c.x, b = c.b, args = numbers ? numbers.split(',').map(Number) : [];
		c.X = from + wide; tallest = Math.max(tallest, b);
		if (n) c.add(`flag ${n2(from)} ${n2(b)} ${n2(wide)} 3`);
		if (c.dark && (N > 2 || kind !== 'doors' && kind !== 'bridge' && kind !== 'lift')) plate(c, from + 1.8, 'light');
		const given = kind === 'end' ? [high] : args;
		if (N > 2) { acts.push({ from, wide, act: GROUP[kind](c, N, ...given) }); if (GROUP_HINT[kind]) hints.push(kind === 'step' && args[0] > 2.75 ? 'Stack three high. The middle one throws.' : GROUP_HINT[kind]); }
		else { acts.push({ from, ...PIECES[kind](c, ...given) }); if (HINT[kind]) hints.push(HINT[kind]); }
	});
	const pick = spots.length >= 3 ? [0, Math.floor(spots.length / 2), spots.length - 1].map(i => spots[i]) : [...spots, ...[[2.7, 3.4], [n2(c.X + 3), n2(c.b + 3.4)]]].slice(0, 3);
	while (pick.length < 3) pick.push([n2(c.X - 2.3), n2(c.b + 3.4)]);
	const moves = l => /^(platform|gate|step) /.test(l); lines.sort((p, q) => moves(q) - moves(p)); // pads name the things they move
	const text = [`name ${name}`, `bounds 0 ${c.low} ${n2(c.right)} ${n2(tallest + 13 - c.low)}`, chapter.ribbon ? `ribbon ${chapter.ribbon}` : '', chapter.dark ? 'dark' : '',
		...Array.from({ length: Math.max(N, 2) }, (_, i) => `spawn ${n2(0.7 + 0.85 * i)} 0`), ...lines, ...pick.map(p => `cog ${p.join(' ')}`)].filter(Boolean).join('\n') + '\n';
	return { name, text, acts, tip: hints[0] };
}
// The version of a level for N friends
export const forGroup = (n, N) => { let k = n; const ch = CHAPTERS.find(h => k < h.levels.length || (k -= h.levels.length, false)), l = ch.levels[k]; return l.file && N < 3 ? HAND[l.file] : build(ch, l.group ?? l, N); };
export const LEVELS = CHAPTERS.flatMap((ch, chapter) => ch.levels.map((l, k) => ({ chapter, first: k === 0, name: (l.group ?? l)[0] })));

// Both toys: gather, see who is ahead, play the piece, go on
export function* playLevel(t, acts) {
	for (const { from, front, back } of acts) {
		const ahead = () => t.P().x > t.O().x, here = p => p.x > from && p.support !== -1;
		const left = () => t.O().inExit || t.O().x > from + 4.4 || Math.abs(t.O().y - t.P().y) > 0.5 && t.O().x > from + 2.6; // online, a friend may already be on the way
		while (!(t.at > 20 && left()) && !(here(t.O()) && here(t.P()) && Math.abs(t.P().x - from - (ahead() ? 3.6 : 1.8)) < 0.2 && Math.abs(t.O().x - from - (ahead() ? 1.8 : 3.6)) < 0.2 && Math.abs(t.P().vx) + Math.abs(t.O().vx) < 0.1)) { t.at = Math.abs(t.P().x - from - (ahead() ? 3.6 : 1.8)) < 0.2 || Math.abs(t.P().x - from - 1.8) < 0.2 ? (t.at || 0) + 1 : 0; yield { move: t.toward(from + (ahead() ? 3.6 : 1.8)) }; }
		t.at = 0;
		yield* (ahead() ? front : back)(t);
	}
}

// The same for a group. Order: 0 is the one in front.
export function* playGroup(t, acts, N) {
	t.n = N;
	for (const { from, wide, act } of acts) {
		const xs = () => t.all().map((p, i) => ({ i, x: p.x })).slice(0, N).sort((a, b) => b.x - a.x).map(p => p.i), rank = t.band() ? () => [...Array(N).keys()].reverse() : xs, spot = q => from + wide - 1.4 - 0.85 * q; // tied toys line up in the order of the band
		for (let calm = 0, wait = 0, mine = 0; calm < 8;) {
			const o = rank(), x = spot(o.indexOf(t.me)), move = t.toward(x), p = t.P(); calm = o.every((i, q) => Math.abs(t.all()[i].x - spot(q)) < 0.25 && t.all()[i].support !== -1 && Math.abs(t.all()[i].vx) < 0.1) ? calm + 1 : 0;
			const stuck = t.band() && p.support !== -1 && Math.abs(p.x - x) > 0.25 && t.all().some((q, i) => i !== t.me && q.present && Math.abs(q.y - p.y) < 0.5 && (q.x - p.x) * move > 0 && (q.x - p.x) * move < 0.8);
			mine = Math.abs(p.x - x) < 0.25 && p.support !== -1 ? mine + 1 : 0; if (mine > 20 && t.all().some((q, i) => i !== t.me && q.present && q.x > from + wide - 0.8)) break; // online, a friend may already be on the way
			wait = stuck ? wait + 1 : 0; yield { move, jump: wait > 20 + 7 * t.me && !(wait = 0) };
		}
		t.order = rank(); t.p = q => t.all()[t.order[q]];
		yield* act(t, t.order.indexOf(t.me));
	}
}
