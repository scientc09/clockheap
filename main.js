import { Game, TOYS, cleanCode } from './net.js';
import { COLOURS, NAMES, View, builtIn, drawToy } from './view.js';
import { CHAPTERS, LEVELS } from './levels.js';
import { testBot } from './sim.js';
const $ = id => document.getElementById(id), names = LEVELS.map(l => l.name);
const query = new URLSearchParams(location.search);

// ---- Sound
let audio, tune, muted = localStorage.muted === '1', quiet = localStorage.quiet === '1';
const sounds = {};
async function wake() {
	if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
	audio = new AudioContext();
	const out = audio.createGain(); out.gain.value = muted ? 0 : 1; out.connect(audio.destination); audio.out = out;
	await Promise.all(['jump', 'land', 'click', 'item', 'door', 'restart', 'raft', 'clear', 'music'].map(async n => { try { sounds[n] = await audio.decodeAudioData(await (await fetch(`sounds/${n}.m4a`)).arrayBuffer()); } catch { /* plays without it */ } }));
	if (!sounds.music) return;
	tune = audio.createGain(); tune.gain.value = 0; tune.connect(out); hush();
	const again = () => { const m = audio.createBufferSource(); m.buffer = sounds.music; m.connect(tune); m.onended = () => setTimeout(again, 20000); m.start(); }; // a rest between plays keeps it welcome
	again();
}
function hush() { tune?.gain.setTargetAtTime(quiet ? 0 : 0.3, audio.currentTime, 1); }
function music() { quiet = !quiet; localStorage.quiet = quiet ? '1' : '0'; hush(); $('tune').textContent = quiet ? 'Music off' : 'Music on'; }
$('tune').textContent = quiet ? 'Music off' : 'Music on';
function play(name, loud = 1, pitch = 1) {
	if (!sounds[name] || muted) return;
	const s = audio.createBufferSource(), g = audio.createGain();
	s.buffer = sounds[name]; s.playbackRate.value = pitch * (0.95 + Math.random() * 0.1); g.gain.value = 0.4 * loud;
	s.connect(g).connect(audio.out); s.start();
}
function mute() { muted = !muted; localStorage.muted = muted ? '1' : '0'; if (audio) audio.out.gain.value = muted ? 0 : 1; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; }
$('mute').textContent = muted ? 'Sound off' : 'Sound on';
addEventListener('pointerdown', wake); addEventListener('keydown', wake);

// ---- Keys, touch, controller
const down = new Set(); let jump = false, act = false;
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyE: 'act', KeyF: 'act' };
addEventListener('keydown', e => {
	if (e.target.matches('input, select') || e.metaKey || e.ctrlKey || e.altKey) return;
	const inRoom = game.phase === 'playing' || game.phase === 'cleared', k = KEYS[e.code];
	if (inRoom && k) { e.preventDefault(); if (k === 'jump' && !e.repeat) jump = true; if (k === 'act' && !e.repeat) act = true; down.add(k); }
	if (!inRoom || e.repeat) return;
	if (e.code === 'KeyR') game.restart(true);
	if (e.code === 'KeyM') mute();
	if (e.code === 'KeyN') music();
	if (/^Digit[1-4]$/.test(e.code)) game.say(+e.code[5] - 1);
});
addEventListener('keyup', e => down.delete(KEYS[e.code]));
addEventListener('blur', () => down.clear());
for (const b of $('touch').children) {
	const k = b.dataset.key;
	b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); down.add(k); if (k === 'jump') jump = true; if (k === 'act') act = true; });
	for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, () => down.delete(k));
	b.addEventListener('contextmenu', e => e.preventDefault());
}
for (const b of $('says').children) b.onclick = () => { game.say(+b.dataset.k); b.blur(); };
let padJump = false, padAct = false;
function keys() {
	const pad = [...(navigator.getGamepads?.() || [])].find(Boolean), stick = pad?.axes[0] || 0, press = !!pad?.buttons[0]?.pressed, toss = !!pad?.buttons[2]?.pressed;
	if (press && !padJump) jump = true;
	if (toss && !padAct) act = true;
	padJump = press; padAct = toss;
	const right = down.has('right') || stick > 0.35 || pad?.buttons[15]?.pressed, left = down.has('left') || stick < -0.35 || pad?.buttons[14]?.pressed;
	const k = { move: +!!right - +!!left, jump, act, age: 0 };
	jump = act = false;
	return k;
}

// ---- Game
const game = new Game({ changed: () => refresh(), problem: text => { note(text); refresh(); } });
const view = new View($('game'), game, play);
const note = text => { $('note').textContent = text; };
function openLobby() { history.replaceState(null, '', '?room=' + game.code); sessionStorage.hosting = game.host ? game.code : ''; }
async function busy(work, text) {
	const all = [...$('home').querySelectorAll('button')];
	all.forEach(b => b.disabled = true); note(text);
	try { await work(); note(''); openLobby(); } catch (e) { note(e.message); }
	all.forEach(b => b.disabled = false); refresh();
}
$('host').onclick = () => busy(async () => { await game.startHosting(); if (LEVELS[+localStorage.next]) game.choose(+localStorage.next); }, 'Opening a room…');
$('join').onsubmit = e => { e.preventDefault(); const code = cleanCode($('code').value); code.length === 5 ? busy(() => game.joinRoom(code), 'Joining…') : note('A code has five letters.'); };
$('copy').onclick = async () => { const link = location.origin + location.pathname + '?room=' + game.code; try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Copied. Send it!'; } catch { prompt('Send this link to your friend', link); } setTimeout(() => $('copy').textContent = 'Copy invite link', 2500); };
$('go').onclick = () => { if (game.host) game.start(); else { const s = game.seats[game.seat]; if (s) game.send(game.link, { t: 'ready', ready: !s.ready }); } };
$('room').onchange = e => game.choose(+e.target.value);
$('retry').onclick = e => { game.restart(true); e.target.blur(); };
$('mute').onclick = e => { mute(); e.target.blur(); };
$('tune').onclick = e => { music(); e.target.blur(); };
$('menu').onclick = () => { if (game.host) game.toLobby(); };
CHAPTERS.forEach((ch, c) => { const g = document.createElement('optgroup'); g.label = `Chapter ${c + 1}: ${ch.name}`; LEVELS.forEach((l, i) => { if (l.chapter === c) g.append(new Option(l.name, i)); }); $('room').append(g); });

// Your own characters: trimmed, made smaller, kept in this browser, and shown to friends in your room only
const saved = (() => { try { return JSON.parse(localStorage.characters || '[]'); } catch { return []; } })();
for (let i = saved.length; i--;) if (NAMES.includes(saved[i].name)) saved.splice(i, 1); // these come with the game now
for (const p of saved) game.addPic(p.id, p.name, p.data);
// The same picture always gets the same id, so nobody sees it twice
const idOf = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data)))].slice(0, 16).map(n => n.toString(16).padStart(2, '0')).join('');
async function shrink(file) {
	const im = await createImageBitmap(file), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
	if (im.width * im.height > 5e7) throw Error('too big');
	c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0);
	const d = g.getImageData(0, 0, c.width, c.height).data;
	let x0 = c.width, x1 = -1, y0 = c.height, y1 = -1;
	for (let y = 0; y < c.height; ++y) for (let x = 0; x < c.width; ++x) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
	if (x1 < 0) throw Error('empty');
	const w = x1 - x0 + 1, h = y1 - y0 + 1;
	for (let tall = 256; ; tall *= 0.75) {
		const k = Math.min(1, tall / Math.max(w, h));
		c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
		g.imageSmoothingQuality = 'high'; g.drawImage(im, x0, y0, w, h, 0, 0, c.width, c.height);
		const data = c.toDataURL('image/png');
		if (data.length < 190000) return data;
	}
}
$('add').onclick = () => $('files').click();
$('files').onchange = async e => {
	const bad = [];
	for (const f of [...e.target.files]) try {
		const data = await shrink(f), name = f.name.replace(/\.\w+$/, '').slice(0, 24);
		if (saved.some(p => p.data === data)) continue;
		const p = { id: await idOf(data), name, data };
		saved.push(p); game.sharePic(p.id, name, data);
		if (game.seat >= 0 && typeof game.seats[game.seat].skin === 'number') pick(p.id);
	} catch { bad.push(f.name); }
	try { localStorage.characters = JSON.stringify(saved); } catch { bad.push('(no room left to remember them)'); }
	e.target.value = '';
	$('hint').textContent = bad.length ? 'Could not use: ' + bad.join(', ') : '';
};
const pick = skin => game.host ? game.setSkin(0, skin) : game.send(game.link, { t: 'skin', skin });

const nameOf = skin => typeof skin === 'number' ? NAMES[skin] : game.pics.get(skin)?.name || 'Arriving…';
// Best time and most cogs for every room, kept in this browser
const best = (() => { try { return JSON.parse(localStorage.best || '{}'); } catch { return {}; } })(), seconds = t => (t / 60).toFixed(1) + ' s', cogsOf = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
let shown = '', result = '';
function finish() {
	const s = game.sim.s, name = names[game.room] + '|' + game.size, old = best[name], cogs = cogsOf(s.cogs), record = !old || s.total < old.t;
	best[name] = { t: record ? s.total : old.t, c: Math.max(cogs, old?.c || 0) };
	localStorage.best = JSON.stringify(best); localStorage.next = (game.room + 1) % LEVELS.length;
	return `${seconds(s.total)}, ${cogs} of 3 cogs.${old && record ? ' New best time!' : ''} `;
}
function refresh() {
	if (game.phase !== 'cleared') result = ''; else result ||= finish();
	const p = game.phase, inRoom = p === 'playing' || p === 'cleared' || (p === 'lost');
	$('home').hidden = p !== 'off'; $('lobby').hidden = p !== 'lobby';
	$('top').hidden = $('corner').hidden = $('says').hidden = !inRoom; $('menu').hidden = !game.host;
	$('touch').hidden = !(inRoom && matchMedia('(pointer: coarse)').matches);
	$('title').textContent = `${game.room + 1}  ${names[game.room]}`; $('tip').textContent = game.tip;
	const l = LEVELS[game.room], opening = p === 'playing' && l.first && refresh.intro !== game.room;
	if (p !== 'cleared') refresh.intro = p === 'playing' ? game.room : -1;
	if (opening) { const ch = CHAPTERS[l.chapter]; $('chapter').replaceChildren(...[['small', `Chapter ${l.chapter + 1}`], ['b', ch.name], ['span', ch.line]].map(([tag, words]) => { const x = document.createElement(tag); x.textContent = words; return x; })); $('chapter').hidden = false; $('chapter').getAnimations().forEach(a => { a.cancel(); a.play(); }); }
	if (!inRoom) $('chapter').hidden = true;
	const missing = game.seats.some(s => s.taken && !s.here);
	const words = p === 'lost' ? 'Connection lost. Getting you back in…' : p === 'cleared' ? result + (game.room + 1 === LEVELS.length ? 'You finished every level. What a team!' : LEVELS[game.room + 1].first ? 'Chapter complete! What a team!' : 'You did it together! Next level…') : p === 'playing' && game.seat < 0 ? 'They are in the middle of a room. You join at the next one.' : p === 'playing' && missing ? 'A friend lost connection. Their place is kept.' + (game.host ? ' Restart to go on without them.' : '') : '';
	$('banner').hidden = !words; $('banner').textContent = words;
	if (p !== 'lobby') return;
	$('roomcode').textContent = game.code;
	const me = game.seats[game.seat], here = game.seats.filter(s => s.here).length;
	$('seats').replaceChildren(...game.seats.flatMap((s, i) => {
		if (!s.taken) return [];
		const li = document.createElement('li'), dot = document.createElement('i'), state = document.createElement('span');
		dot.style.background = COLOURS[i]; state.textContent = i === 0 ? 'host' : s.ready ? 'ready' : 'choosing';
		li.append(dot, nameOf(s.skin) + (i === game.seat ? ' (you)' : ''), state);
		return [li];
	}));
	const key = [...game.pics.keys()].join() + '|' + me?.skin;
	if (key !== shown) {
		shown = key;
		$('skins').replaceChildren(...[...game.pics.keys(), ...NAMES.keys()].sort((a, b) => (a < 4) - (b < 4)).map(skin => {
			const b = document.createElement('button'); b.title = nameOf(skin); b.setAttribute('aria-label', nameOf(skin)); b.setAttribute('aria-pressed', me?.skin === skin); b.onclick = () => pick(skin);
			if (typeof skin === 'string' || skin >= 4) { const im = new Image(); im.src = typeof skin === 'string' ? game.pics.get(skin).data : builtIn(skin); im.alt = ''; b.append(im); }
			else {
				const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 120; g.setTransform(84, 0, 0, -84, 60, 110);
				const box = (q, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.roundRect(q.x, q.y, q.w, q.h, r); g.fill(); }, disc = (x, y, rx, f, ry = rx) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }, line = (ax, ay, bx, by, w, f) => { g.strokeStyle = f; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
				drawToy(skin, { g, box, disc, line }); b.append(c);
			}
			return b;
		}));
	}
	$('made').textContent = here > 1 ? `All ${LEVELS.length} levels are set up for ${here} players.` : '';
	$('roompick').hidden = !game.host; [...$('room').options].forEach((o, i) => { const b = best[names[i] + '|' + game.here()]; o.textContent = `${i + 1}  ${names[i]}` + (b ? `  ✓ ${seconds(b.t)}, ${b.c}/3 cogs` : ''); }); $('room').value = game.room;
	$('go').textContent = game.host ? 'Start' : me?.ready ? 'Ready! (tap to change)' : 'I’m ready';
	$('go').disabled = game.host && !game.canStart();
	if (game.host) $('hint').textContent = here < 2 ? 'Send the invite link to a friend.' : game.canStart() ? '' : 'Waiting for everyone to be ready.';
	else $('hint').textContent = me?.ready ? 'Waiting for the host to start.' : '';
}

// ---- Clocks. The game runs with the screen; a worker keeps the host's room going when its tab is in the background.
let last = performance.now();
function advance() { const now = performance.now(), dt = Math.min((now - last) / 1000, 0.25); last = now; if (game.phase !== 'off') game.run(dt, keys); return dt; }
function score() { const s = game.sim.s, words = `${cogsOf(s.cogs)} / 3 cogs, ${Math.floor(s.total / 60)} s`; if (words !== score.old) $('score').textContent = score.old = words; }
(function frame() { requestAnimationFrame(frame); view.draw(advance()); score(); })();
new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)']))).onmessage = () => { if (document.hidden) advance(); };
addEventListener('pagehide', () => { game.link?.close(); });

// Links: ?room=CODE joins straight away. After a reload, the host gets the same room back.
const invited = cleanCode(query.get('room'));
if (query.has('bot')) { game.bot = testBot; game.lag = +query.get('lag') || 0; game.loss = +query.get('loss') || 0; window.game = game; }
if (invited.length === 5) { $('code').value = invited; busy(() => sessionStorage.hosting === invited ? game.startHosting(invited) : game.joinRoom(invited), 'Joining…'); }
refresh();
