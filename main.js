import { COUNT, FIRST, Game, REST, TOYS, cleanCode } from './net.js';
import { AWARDS } from './awards.js';
import { HATS, drawHat } from './hats.js';
import { COLOURS, NAMES, Preview, View, builtIn, drawToy } from './view.js';
import { CHAPTERS, LEVELS, isMix, levelOf } from './levels.js';
import { testBot } from './sim.js';
const $ = id => document.getElementById(id), names = LEVELS.map(l => l.name);
const query = new URLSearchParams(location.search);

// ---- Sound
let audio, tune, far, fx;
// Loudness from 0 to 1, kept in this browser. The keys M and N switch between off and the last loudness
const level = { sound: +(localStorage.sound ?? (localStorage.muted === '1' ? 0 : 1)), music: +(localStorage.music ?? (localStorage.quiet === '1' ? 0 : 0.7)) }, before = { sound: level.sound || 1, music: level.music || 0.7 };
const sounds = {};
async function wake() {
	if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
	audio = new AudioContext(); fx = audio.createGain(); fx.connect(audio.destination); fx.gain.value = level.sound;
	await Promise.all(['jump', 'land', 'click', 'item', 'door', 'restart', 'raft', 'clear', 'music'].map(async n => { try { sounds[n] = await audio.decodeAudioData(await (await fetch(`sounds/${n}.m4a`)).arrayBuffer()); } catch { /* plays without it */ } }));
	if (!sounds.music) return;
	tune = audio.createGain(); tune.gain.value = 0; far = audio.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 700; tune.connect(far).connect(audio.destination); loudness(); mood();
	const again = () => { const m = audio.createBufferSource(); m.buffer = sounds.music; m.connect(tune); m.onended = () => setTimeout(again, 20000); m.start(); }; // a rest between plays keeps it welcome
	again();
}
function loudness() {
	for (const k of ['music', 'sound']) { const v = Math.round(level[k] * 100); $(k + 'vol').value = v; $(k + 'vol').style.setProperty('--v', v + '%'); $(k + 'out').textContent = v ? v : 'Off'; }
	if (!audio) return; fx.gain.setTargetAtTime(level.sound, audio.currentTime, 0.03); tune?.gain.setTargetAtTime(level.music * 0.43, audio.currentTime, 0.25);
}
function setLevel(k, v) { level[k] = v; if (v) before[k] = v; localStorage[k] = v; loudness(); }
for (const k of ['sound', 'music']) if (!(level[k] >= 0 && level[k] <= 1)) level[k] = before[k] = 0.7;
const flip = k => setLevel(k, level[k] ? 0 : before[k]);
for (const k of ['music', 'sound']) { $(k + 'vol').oninput = e => setLevel(k, e.target.value / 100); }
$('soundvol').onchange = () => play('item', 0.8);
loudness();
// In menus and in a pause the music sounds as if it plays in the next room; in a level it opens up
function mood() { far?.frequency.setTargetAtTime(game.phase === 'playing' ? game.paused < 0 ? 16000 : 500 : game.phase === 'cleared' ? 1500 : 900, audio.currentTime, 0.35); }
function play(name, loud = 1, pitch = 1) {
	if (!sounds[name] || !level.sound) return;
	const s = audio.createBufferSource(), g = audio.createGain();
	s.buffer = sounds[name]; s.playbackRate.value = pitch * (0.95 + Math.random() * 0.1); g.gain.value = 0.4 * loud;
	s.connect(g).connect(fx); s.start();
}
addEventListener('pointerdown', wake); addEventListener('keydown', wake);

// ---- Keys, touch, controller
const down = new Set(); let jump = false, act = false;
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyE: 'act', KeyF: 'act' };
addEventListener('keydown', e => {
	if (e.target.matches('input, select') || e.metaKey || e.ctrlKey || e.altKey) return;
	if (!e.repeat && (e.code === 'KeyP' || e.code === 'Escape')) { if (tuning) settings(false); else if (game.phase === 'playing') { e.preventDefault(); game.pause(game.paused < 0); } return; }
	const inRoom = (game.phase === 'playing' && game.paused < 0) || game.phase === 'cleared', k = KEYS[e.code];
	if (inRoom && k) { e.preventDefault(); if (k === 'jump' && !e.repeat) jump = true; if (k === 'act' && !e.repeat) act = true; down.add(k); }
	if (!inRoom || e.repeat) return;
	if (e.code === 'KeyR') game.restart(true);
	if (e.code === 'KeyM') flip('sound');
	if (e.code === 'KeyN') flip('music');
	if (/^Digit[1-4]$/.test(e.code)) game.say(+e.code[5] - 1);
});
addEventListener('keyup', e => down.delete(KEYS[e.code]));
addEventListener('blur', () => { down.clear(); fingers.clear(); press(); });
// Thumbs: whichever button is under the finger counts, so you can slide from one arrow to the other without lifting
const fingers = new Map();
function touch(e, start) {
	const [left, right] = ['left', 'right'].map(k => $('touch').querySelector(`[data-key=${k}]`)), old = fingers.get(e.pointerId); let k = start;
	if (!start && (old === 'left' || old === 'right')) { const a = left.getBoundingClientRect(), b = right.getBoundingClientRect(); k = e.clientX < (a.right + b.left) / 2 ? 'left' : 'right'; } else if (!start) return;
	if (k === old) return;
	fingers.set(e.pointerId, k); if (k === 'jump') jump = true; if (k === 'act') act = true; press();
}
function press() { const held = new Set(fingers.values()); for (const b of $('touch').children) { const k = b.dataset.key; b.classList.toggle('held', held.has(k)); held.has(k) ? down.add(k) : down.delete(k); } }
for (const b of $('touch').children) {
	b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); touch(e, b.dataset.key); });
	b.addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) touch(e); });
	for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, e => { if (fingers.delete(e.pointerId)) press(); });
	b.addEventListener('contextmenu', e => e.preventDefault());
}
for (const b of $('says').querySelectorAll('[data-k]')) b.onclick = () => { game.say(+b.dataset.k); b.blur(); };
// Somebody's very first level: the controls stay on the screen until they have been used
const learnt = { move: false, jump: false };
function coach() {
	const on = !localStorage.knows && game.phase === 'playing' && game.seat >= 0 && game.paused < 0;
	if (on && learnt.move && learnt.jump) { localStorage.knows = 1; play('item', 0.7, 1.2); }
	const busy = on && ['ready', 'chapter'].some(k => !$(k).hidden && $(k).getAnimations({ subtree: true }).some(a => a.playState === 'running')); // after the name of the level has gone
	$('coach').hidden = !on || busy; if (!on) return;
	$('coachmove').classList.toggle('did', learnt.move); $('coachjump').classList.toggle('did', learnt.jump);
}
let padJump = false, padAct = false, padStart = false;
// The start button of a controller
function padPause() { const on = !![...(navigator.getGamepads?.() || [])].find(Boolean)?.buttons[9]?.pressed; if (on && !padStart && game.phase === 'playing') game.pause(game.paused < 0); padStart = on; }
function keys() {
	const pad = [...(navigator.getGamepads?.() || [])].find(Boolean), stick = pad?.axes[0] || 0, press = !!pad?.buttons[0]?.pressed, toss = !!pad?.buttons[2]?.pressed;
	if (press && !padJump) jump = true;
	if (toss && !padAct) act = true;
	padJump = press; padAct = toss;
	const right = down.has('right') || stick > 0.35 || pad?.buttons[15]?.pressed, left = down.has('left') || stick < -0.35 || pad?.buttons[14]?.pressed;
	const k = { move: +!!right - +!!left, jump, act, age: 0 };
	if (k.move) learnt.move = true; if (k.jump) learnt.jump = true;
	jump = act = false;
	return k;
}

// ---- Game
// An old page fetches the new files past the browser's memory, then joins the same room again. Only once, so it can never go round in circles
async function update() {
	if (sessionStorage.updated) return;
	sessionStorage.updated = 1; note('Getting the newest version…');
	const files = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && /\.(js|css)$/.test(new URL(u).pathname));
	await Promise.allSettled([location.pathname, ...files].map(u => fetch(u, { cache: 'reload' })));
	location.href = location.pathname + '?room=' + game.code;
}
let started = false; // saved characters arrive while this file is still loading: nothing to redraw yet
const game = new Game({ changed: () => { if (started) refresh(); }, problem: text => { note(text); refresh(); } });
game.outdated = update;
const view = new View($('game'), game, play);
const note = text => { $('note').textContent = text; };
function openLobby() { history.replaceState(null, '', '?room=' + game.code); sessionStorage.hosting = game.host ? game.code : ''; sessionStorage.removeItem('updated'); }
async function busy(work, text) {
	const all = [...$('home').querySelectorAll('button')];
	all.forEach(b => b.disabled = true); note(text);
	try { await work(); note(''); openLobby(); } catch (e) { note(e.message); }
	all.forEach(b => b.disabled = false); refresh();
}
$('host').onclick = () => busy(async () => { await game.startHosting(); game.setParty(+localStorage.party || 2); wear(myHat()); }, 'Opening a room…');
$('join').onsubmit = e => { e.preventDefault(); const code = cleanCode($('code').value); code.length === 5 ? busy(async () => { await game.joinRoom(code); wear(myHat()); }, 'Joining…') : note('A code has five letters.'); };
$('copy').onclick = async () => { const link = location.origin + location.pathname + '?room=' + game.code; try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Copied. Send it!'; } catch { prompt('Send this link to your friend', link); } setTimeout(() => $('copy').textContent = 'Copy invite link', 2500); };
$('go').onclick = () => { if (game.host) after(() => game.start()); else { const s = game.seats[game.seat]; if (s) game.send(game.link, { t: 'ready', ready: !s.ready }); } };
$('retry').onclick = e => { game.restart(true); e.target.blur(); };
$('retry2').onclick = () => game.restart(true);
$('hold').onclick = e => { game.pause(true); e.target.blur(); };
// The pause card is also the settings card on the title screen
let tuning = false;
function settings(on) { tuning = on; refresh(); if (on) $('musicvol').focus(); }
$('gear').onclick = () => settings(true); $('resume').onclick = () => tuning ? settings(false) : game.pause(false);
view.steady = localStorage.steady === '1'; $('shaking').checked = !view.steady; $('shaking').onchange = e => { view.steady = !e.target.checked; localStorage.steady = view.steady ? '1' : ''; if (!view.steady) { view.shake = 1; view.buzz(35); } };
// A phone that is put away stops the clock for everybody
document.addEventListener('visibilitychange', () => { if (document.hidden && game.phase === 'playing' && matchMedia('(pointer: coarse)').matches) game.pause(true); });
$('menu').onclick = () => after(() => game.toMenu(isMix(game.room) ? -1 : LEVELS[game.room].chapter));
$('next').onclick = () => after(() => game.next()); $('again').onclick = () => after(() => game.again());

// Your own characters: trimmed, made smaller, kept in this browser, and shown to friends in your room only
const saved = (() => { try { const all = JSON.parse(localStorage.characters || '[]'); return Array.isArray(all) ? all.filter(p => p?.id && p.data) : []; } catch { return []; } })();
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
const best = (() => { try { return JSON.parse(localStorage.best || '{}') || {}; } catch { return {}; } })(), seconds = t => (t / 60).toFixed(1) + ' s', cogsOf = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
// Every cog ever found, with any number of friends, counts towards the next hat
const purse = () => Object.values(best).reduce((sum, b) => sum + (b.c || 0), 0), myHat = () => HATS[+localStorage.hat]?.[1] <= purse() ? +localStorage.hat : 0;
function wear(hat) { localStorage.hat = hat; if (game.host) game.setHat(0, hat); else game.send(game.link, { t: 'hat', hat }); }
// Medals: the time a scripted team needs, with room for people
const MEDALS = [['Gold', 1.5, '#ffcf6b', 6], ['Silver', 2.3, '#d3dcf2', 12], ['Bronze', Infinity, '#e0935f', 0]];
const parOf = (room, size) => momentsOf(size)?.[room]?.[8], medalOf = (room, size, t) => { const par = parOf(room, size); return par ? MEDALS.findIndex((m, k) => k === 2 || t / 60 <= limitOf(room, size, k)) : -1; };
const limitOf = (room, size, k) => Math.floor(parOf(room, size) * MEDALS[k][1] + MEDALS[k][3]); // whole seconds, so what the screen says is what counts
const medal = k => { const i = make('i', 'medal'); i.style.setProperty('--m', MEDALS[k][2]); i.setAttribute('role', 'img'); i.setAttribute('aria-label', MEDALS[k][0] + ' medal'); i.title = MEDALS[k][0]; i.innerHTML = '<svg viewBox="0 0 40 48"><path class="band" d="M8 0h9l7 18h-9zM32 0h-9l-7 18h9z"/><circle class="rim" cx="20" cy="31" r="16"/><circle class="coin" cx="20" cy="31" r="12.6"/><path class="star" d="M20 21.5l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4-5.7-3.1-5.7 3.1 1.2-6.4-4.7-4.5 6.4-.8z"/></svg>'; return i; };
const golds = (size, chapter) => LEVELS.reduce((sum, l, i) => { const r = (chapter === undefined || l.chapter === chapter) && record(i, size); return sum + (r && medalOf(i, size, r.t) === 0 ? 1 : 0); }, 0);
const prize = (k, words) => { const p = make('span', 'prize' + (words ? '' : ' won')); if (k >= 0) p.append(medal(k)); if (words) { const [name, ...rest] = words.split(/ (?=\d+ s)/); if (rest.length) p.append(make('span', 'metal', name)); p.append(make('span', '', rest[0] || name)); } return p; };
const hatPic = kind => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 96; g.setTransform(100, 0, 0, -100, 48, 68); drawHat(kind, brush(g)); return c; };
const brush = g => ({ g, box: (q, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.roundRect(q.x, q.y, q.w, q.h, r); g.fill(); }, disc: (x, y, rx, f, ry = rx) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }, line: (ax, ay, bx, by, w, f) => { g.strokeStyle = f; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); } });
// Deaths since the room opened
const skulls = s => { const n = +s.deaths || 0, x = make('em', 'deaths', `💀 ${n}`); x.setAttribute('aria-label', `${n} death${n === 1 ? '' : 's'}`); x.title = x.getAttribute('aria-label'); return x; }, deathsLine = () => `${game.deaths} death${game.deaths === 1 ? '' : 's'} in total`;
let shown = '', shownHats = '', result = null;
function finish() {
	const s = game.sim.s, name = levelOf(game.room).name + '|' + game.size, old = best[name], cogs = cogsOf(s.cogs), record = !old || s.total < old.t, had = purse();
	best[name] = { t: record ? s.total : old.t, c: Math.max(cogs, old?.c || 0) };
	localStorage.best = JSON.stringify(best); if (!isMix(game.room)) localStorage['next' + game.size] = (game.room + 1) % LEVELS.length;
	const now = purse(), hat = HATS.findLastIndex(h => h[1] > had && h[1] <= now); result = { at: performance.now() };
	const k = medalOf(game.room, game.size, s.total), away = k > 0 ? s.total / 60 - limitOf(game.room, game.size, k - 1) : 0;
	$('medals').hidden = k < 0; if (k >= 0) $('medals').replaceChildren(...[2, 1, 0].map(n => { const li = make('li', n === k ? 'won' : n < k ? 'missed' : 'passed'); li.style.setProperty('--m', MEDALS[n][2]); li.append(medal(n), make('b', '', MEDALS[n][0]), make('small', '', n === 2 ? 'Finish' : `${limitOf(game.room, game.size, n)} s`)); return li; })); $('donename').textContent = isMix(game.room) ? 'Surprise level cleared!' : game.room + 1 === LEVELS.length ? 'You finished every level!' : LEVELS[game.room + 1].first ? 'Chapter complete!' : 'You did it together!';
	$('doneline').textContent = `${seconds(s.total)}${old && record ? ', new best time' : ''}. ${cogs} of 3 cogs. ${game.deaths ? deathsLine() : 'No deaths yet'}.${away ? ` ${MEDALS[k - 1][0]} was ${Math.max(0.1, away).toFixed(1)} s away!` : ''}`;
	const clean = game.streak > 1; $('streak').hidden = !clean; if (clean) $('streak').textContent = `${game.streak} levels in a row without a death`;
	// The last level of a chapter: what the group did in all of it, and where the road goes
	const l = levelOf(game.room), last = !isMix(game.room) && (LEVELS[game.room + 1]?.first ?? true); $('chapterend').hidden = !last; $('done').classList.toggle('crowd', last && game.awards.length > 6);
	if (last) { const all = LEVELS.filter(q => q.chapter === l.chapter).length, sum = progress(game.size, l.chapter), after = CHAPTERS[l.chapter + 1]; $('chapterend').replaceChildren(make('b', '', CHAPTERS[l.chapter].name), make('span', '', `${sum.done} of ${all} levels, ${golds(game.size, l.chapter)} gold, ${sum.cogs} of ${all * 3} cogs`), make('small', '', after ? `Next chapter: ${after.name}` : 'That was the last chapter. Thank you for playing!')); view.party = 6; }
	$('awards').replaceChildren(...game.awards.filter(([i]) => game.seats[i].taken).map(([i, a]) => { const li = make('li'), t = make('span'); t.append(make('b', '', AWARDS[a][0]), make('small', '', (i === game.seat ? 'You ' : '') + AWARDS[a][1])); li.append(face(i), t, skulls(game.seats[i])); return li; }));
	$('newhat').hidden = hat < 1; if (hat > 0) { $('newhat').replaceChildren(hatPic(hat), `New hat: ${HATS[hat][0]}. Put it on`); $('newhat').onclick = () => { wear(hat); $('newhat').hidden = true; }; }
}

// ---- The picture menus. Every group size has its own levels, so it has its own progress and its own times
const make = (tag, cls, words) => { const x = document.createElement(tag); if (cls) x.className = cls; if (words !== undefined) x.textContent = words; return x; };
const upNext = size => LEVELS[+localStorage['next' + size]] ? +localStorage['next' + size] : 0;
const record = (level, size) => best[levelOf(level).name + '|' + size];
const progress = (size, chapter) => LEVELS.reduce((sum, l, i) => { const b = (chapter === undefined || l.chapter === chapter) && record(i, size); if (b) { ++sum.done; sum.cogs += b.c; } return sum; }, { done: 0, cogs: 0 });
const picsReady = () => [...view.images.values()].filter(im => im.complete).length;
const cast = size => Array.from({ length: size }, (_, i) => game.seats[i]?.taken ? game.seats[i] : { skin: FIRST[i] });
const face = seat => { const s = game.seats[seat], im = new Image(); im.alt = nameOf(s.skin); im.src = typeof s.skin === 'string' ? game.pics.get(s.skin)?.data || '' : s.skin >= 4 ? builtIn(s.skin) : ''; const f = make('i', 'face'); f.style.setProperty('--c', COLOURS[seat]); if (im.src && !im.src.endsWith('/')) f.append(im); else f.textContent = seat + 1; return f; };
const moments = new Map(); // size -> one moment from a real run of every level
function momentsOf(size) { if (!moments.has(size)) { moments.set(size, null); fetch(`shots/${size}.json`).then(r => r.json()).then(all => moments.set(size, all)).catch(() => moments.set(size, [])); } return moments.get(size); }
const shots = new Map(); let moving = null; // canvas -> { room, size, pic }
const watch = new IntersectionObserver(all => { for (const e of all) { const q = shots.get(e.target); if (q) q.seen = e.isIntersecting; } }, { rootMargin: '400px' });
function shoot(canvas, room, size) { shots.set(canvas, { room, size, drawn: -1 }); watch.observe(canvas); return canvas; }
// One new picture a frame keeps the menu smooth. The card you point at looks along its level.
function develop(dt) {
	for (const [canvas, q] of shots) {
		if (!canvas.isConnected) { shots.delete(canvas); watch.unobserve(canvas); continue; }
		if (canvas === moving?.canvas || !q.seen || q.drawn === picsReady() || !canvas.clientWidth) continue;
		const all = momentsOf(q.size); if (!all) continue;
		(q.pic ||= new Preview(canvas, q.room, q.size, cast(q.size), game.pics, view.images, all[q.room])).draw(); q.drawn = picsReady(); break;
	}
	if (moving && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const q = shots.get(moving.canvas); if (!q) moving = null; else if (q.pic) { moving.t += dt; q.pic.draw(moving.t / 14 % 1, dt); } }
}
const still = canvas => { const q = shots.get(canvas); if (moving?.canvas === canvas) moving = null; if (q) q.drawn = -1; };
function card(cls, room, at, open) {
	const b = make('button', cls), canvas = shoot(document.createElement('canvas'), room, game.here()); b.dataset.at = at; b.append(canvas);
	for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => { if (moving) still(moving.canvas); moving = { canvas, t: 0 }; });
	for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => still(canvas));
	b.onclick = () => { game.host ? open() : game.like(at); };
	return b;
}
const cogRow = n => { const c = make('span', 'cogs'); c.setAttribute('aria-label', `${n} of 3 cogs`); for (let i = 0; i < 3; ++i) c.append(make('i', i < n ? 'got' : '')); return c; };
let menuKey = ''; const TONES = ['#7df5dc', '#ffa9c6', '#cbb8ff', '#a3bfff', '#a8ecff', '#ffd27a', '#ff6fc0', '#ffe08a'];
function menu() {
	const size = game.here(), ch = game.menu.chapter, all = progress(size), next = upNext(size), key = [size, ch, all.done, all.cogs, game.host, !!momentsOf(size), game.menu.mixes, game.seats.map(s => s.taken ? s.skin + '/' + s.hat : '-')].join();
	$('back').textContent = ch < 0 ? '‹ Lobby' : '‹ Chapters'; $('back').hidden = !game.host;
	$('picktitle').textContent = ch < 0 ? page() ? 'Surprise levels' : 'Choose a chapter' : CHAPTERS[ch].name;
	$('pickline').textContent = ch < 0 ? `Made for ${size} players. So far: ${all.done} of ${LEVELS.length} levels, ${all.cogs} cogs, ${golds(size)} gold.` : CHAPTERS[ch].line;
	const here = game.seats.filter(s => s.here).length;
	$('pickhint').textContent = here < 2 ? 'Your friend left. Go back to the lobby to invite them again.' : game.host ? '' : 'Tap a card to show the others what you would like. The host opens it.';
	$('crew').replaceChildren(...game.seats.flatMap((s, i) => { if (!s.here) return []; const li = make('li'); li.append(face(i)); return [li]; }));
	if (key !== menuKey) {
		menuKey = key; moving = null; const cards = [];
		if (ch < 0) {
			const go = card('card wide', next, next, () => after(() => game.enter(next))), t = make('span', 'words'); t.append(make('small', '', all.done ? 'Keep going' : 'Start here'), make('b', '', names[next]), make('span', '', `Chapter ${LEVELS[next].chapter + 1}: ${CHAPTERS[LEVELS[next].chapter].name}`)); go.append(t); go.style.setProperty('--tone', TONES[LEVELS[next].chapter]); cards.push(go);
			CHAPTERS.forEach((c, k) => {
				const first = LEVELS.findIndex(l => l.chapter === k), n = c.levels.length, done = progress(size, k), b = card('card chapter', first + [6, 9, 3, 2, 1, 4, 5, 6][k], first, () => after(() => game.toMenu(k))), t = make('span', 'words'), bar = make('span', 'bar'); b.style.setProperty('--tone', TONES[k]);
				bar.style.setProperty('--part', done.done / n); t.append(make('b', '', c.name), make('span', 'line', c.line), bar, make('span', 'count', `${done.done} / ${n} levels, ${done.cogs} / ${n * 3} cogs`)); b.append(make('i', 'badge', k + 1), prize(0, `${golds(size, k)} / ${n}`), t); cards.push(b);
			});
			// The second page: levels nobody has seen before
			(game.menu.mixes || []).forEach((n, k) => {
				const l = levelOf(n), like = LEVELS.findIndex(q => q.chapter === l.chapter) + 7 + k, b = card('card mix', like, n, () => after(() => game.enter(n))), t = make('span', 'words'), r = record(n, size); b.style.setProperty('--tone', TONES[l.chapter]);
				t.append(make('small', '', ['Level of the day', 'Quick surprise', 'Big surprise', 'Wild surprise'][k]), make('b', '', l.name), make('span', '', r ? `Done in ${seconds(r.t)}` : ['The same for everybody, new tomorrow', 'Two puzzles, a minute or so', 'Four puzzles in a row', 'Six puzzles. Good luck!'][k])); b.append(t); cards.push(b);
			});
		}
		else LEVELS.forEach((l, i) => {
			if (l.chapter !== ch) return;
			const b = card('card level' + (i === next ? ' next' : ''), i, i, () => after(() => game.enter(i))); b.style.setProperty('--tone', TONES[ch]); const r = record(i, size), t = make('span', 'words'), foot = make('span', 'foot'); const time = make('span', '', r ? seconds(r.t) : i === next ? 'Up next' : 'New'), k = r ? medalOf(i, size, r.t) : -1; if (k > 0) time.prepend(medal(k)); foot.append(time, cogRow(r?.c || 0)); t.append(make('b', '', l.name), foot); b.append(make('i', 'badge', i - LEVELS.findIndex(q => q.chapter === ch) + 1), ...parOf(i, size) ? [k === 0 ? prize(0) : prize(k > 0 ? k - 1 : 0, `${MEDALS[k > 0 ? k - 1 : 0][0]} ${limitOf(i, size, k > 0 ? k - 1 : 0)} s`)] : [], t); if (r) b.classList.add('done'); cards.push(b);
		});
		// Never more than nine on a page; swipe, scroll or use the arrows for the next one
		const pages = []; for (let i = 0; i < cards.length; i += 9) { const g = make('div', 'page' + (ch >= 0 ? '' : i ? ' mixes' : ' chapters')); g.append(...cards.slice(i, i + 9)); pages.push(g); }
		$('cards').replaceChildren(...pages); $('cards').scrollLeft = 0; const at = pages.findIndex(g => g.querySelector('.next')); if (at > 0) $('cards').scrollLeft = pages[at].offsetLeft;
		$('dots').replaceChildren(...pages.map((_, i) => { const d = make('button'); d.setAttribute('aria-label', `Page ${i + 1}`); d.onclick = () => turn(i); return d; })); $('pages').hidden = pages.length < 2; turned();
	}
	for (const b of $('cards').querySelectorAll('.card')) { b.querySelector('.likes')?.remove(); const who = Object.keys(game.menu.likes).filter(i => game.menu.likes[i] === +b.dataset.at && game.seats[i]?.here && !b.classList.contains('wide')); if (who.length) { const l = make('span', 'likes'); l.append(...who.map(i => face(+i))); b.append(l); } }
}
const page = () => Math.round($('cards').scrollLeft / ($('cards').clientWidth || 1));
function turn(n) { $('cards').scrollTo({ left: n * $('cards').clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
function turned() { const n = page(), all = $('dots').children; if (game.menu.chapter < 0) $('picktitle').textContent = n ? 'Surprise levels' : 'Choose a chapter'; [...all].forEach((d, i) => d.setAttribute('aria-current', i === n)); $('prev').disabled = n < 1; $('nextpage').disabled = n >= all.length - 1; }
$('cards').addEventListener('scroll', turned); $('prev').onclick = () => turn(page() - 1); $('nextpage').onclick = () => turn(page() + 1);
$('cards').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && Math.abs(e.deltaY) > 12 && performance.now() - (turn.last || 0) > 450) { turn.last = performance.now(); turn(page() + Math.sign(e.deltaY)); } }, { passive: true });
$('back').onclick = () => after(() => game.menu.chapter < 0 ? game.toLobby() : game.toMenu(-1));
// Arrow keys walk over the cards
$('cards').addEventListener('keydown', e => {
	const all = [...$('cards').querySelectorAll('.card')], at = document.activeElement, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!d || !all.includes(at)) return;
	e.preventDefault(); const a = at.getBoundingClientRect(), mid = r => [r.left + r.width / 2, r.top + r.height / 2], [ax, ay] = mid(a);
	const to = all.filter(b => b !== at).map(b => { const [x, y] = mid(b.getBoundingClientRect()), along = (x - ax) * d[0] + (y - ay) * d[1], off = Math.abs((x - ax) * d[1]) + Math.abs((y - ay) * d[0]); return { b, along, far: along + off * 3 }; }).filter(q => q.along > 10).sort((p, q) => p.far - q.far)[0]; to?.b.focus();
});
for (let n = 2; n <= game.seats.length; ++n) { const b = make('button', '', n); b.setAttribute('aria-label', n + ' players'); b.onclick = () => { localStorage.party = n; game.setParty(n); }; $('sizes').append(b); }
// ---- The curtain between two screens. It falls first, the host changes the screen behind it, and the change lifts it again
const CLOSE = 260; let shutAt = 0, scene = '';
function drop() { if (shutAt) return; shutAt = performance.now(); $('curtain').className = 'shut'; clearTimeout(drop.late); drop.late = setTimeout(lift, 1400); play('raft', 0.25, 1.7); } // never stays down
function lift() { if (!shutAt) return; shutAt = 0; clearTimeout(drop.late); $('curtain').className = 'open'; }
function after(change) { if (shutAt) return; game.cue(); setTimeout(change, CLOSE); }
function raise() {
	const now = [game.phase === 'cleared' || game.phase === 'lost' ? 'playing' : game.phase, game.phase === 'menu' ? game.menu.chapter : game.phase === 'lobby' || game.phase === 'off' ? '' : game.room].join(); 
	if (now !== scene || (shutAt && game.phase === 'playing')) { scene = now; const wait = shutAt ? Math.max(0, CLOSE + 40 - (performance.now() - shutAt)) : 0; if (shutAt) setTimeout(lift, wait); }
}
game.curtain = drop;
// Every button answers to the hand
document.addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && !b.closest('#touch, #says')) play('click', 0.6, b.classList.contains('big') ? 0.9 : 1.25); });
document.addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' && e.target.closest?.('button:not(:disabled)'); if (b && !b.contains(e.relatedTarget)) play('click', 0.1, 1.9); });
let upKey = '';
function refresh() {
	raise(); mood();
	if (game.phase !== 'cleared') result = null; else if (!result) finish(); $('done').hidden = game.phase !== 'cleared'; $('done').classList.toggle('guest', !game.host);
	const p = game.phase, inRoom = p === 'playing' || p === 'cleared' || (p === 'lost');
	$('home').hidden = p !== 'off'; $('lobby').hidden = p !== 'lobby'; $('pick').hidden = p !== 'menu'; if (p === 'menu') menu(); else menuKey = '';
	$('top').hidden = $('corner').hidden = $('says').hidden = !inRoom; $('menu').hidden = !game.host;
	const stopped = p === 'playing' && game.paused >= 0, asking = tuning || (stopped && !game.resumeAt), was = !$('paused').hidden; if (p !== 'off') tuning = false; $('gear').hidden = p !== 'off' || tuning; $('corner').hidden ||= p === 'cleared';
	$('paused').hidden = !asking; $('paused').classList.toggle('tuning', tuning); $('pausename').textContent = tuning ? 'Settings' : 'Paused'; $('pauseline').hidden = $('leaving').hidden = tuning; $('resume').textContent = tuning ? 'Done' : 'Keep playing'; if (stopped) $('pauseline').textContent = game.paused === game.seat ? 'You stopped the clock for everybody.' : `${nameOf(game.seats[game.paused].skin)} stopped the clock.`;
	if (asking && !was && !tuning) { play('door', 0.5, 0.8); $('resume').focus({ preventScroll: true }); } if (!stopped && refresh.stopped) jump = act = false; refresh.stopped = stopped; if (asking) $('home').hidden = true;
	const thumbs = inRoom && matchMedia('(pointer: coarse)').matches; $('touch').hidden = !thumbs; document.body.classList.toggle('thumbs', thumbs); document.body.classList.toggle('over', p === 'cleared' || asking); frameUp();
	$('title').textContent = isMix(game.room) ? levelOf(game.room).name : `${game.room + 1}  ${names[game.room]}`; tip();
	const l = levelOf(game.room), opening = p === 'playing' && l.first && refresh.intro !== game.room;
	if (p !== 'cleared') refresh.intro = p === 'playing' ? game.room : -1;
	if (opening) { const ch = CHAPTERS[l.chapter]; $('chapter').replaceChildren(...[['small', `Chapter ${l.chapter + 1}`], ['b', ch.name], ['span', ch.line]].map(([tag, words]) => { const x = document.createElement(tag); x.textContent = words; return x; })); $('chapter').hidden = false; $('chapter').getAnimations().forEach(a => { a.cancel(); a.play(); }); }
	if (!inRoom) $('chapter').hidden = true;
	// The name of the level, for a moment
	const start = p === 'playing' ? game.room + '|' + game.sim.r.name : ''; if (start && start !== refresh.start && !opening) { $('ready').replaceChildren(make('b', '', names[game.room] ?? l.name)); $('ready').hidden = false; $('ready').getAnimations({ subtree: true }).forEach(a => { a.cancel(); a.play(); }); } if (!start || opening) $('ready').hidden = true; if (p !== 'lost') refresh.start = start;
	const missing = game.seats.some(s => s.taken && !s.here);
	const words = p === 'lost' ? 'Connection lost. Getting you back in…' : p === 'playing' && game.seat < 0 ? 'They are in the middle of a room. You join at the next one.' : p === 'playing' && missing ? 'A friend lost connection. Their place is kept.' + (game.host ? ' Restart to go on without them.' : '') : '';
	$('banner').hidden = !words; $('banner').textContent = words;
	if (p !== 'lobby') return;
	$('roomcode').textContent = game.code;
	const me = game.seats[game.seat], here = game.seats.filter(s => s.here).length;
	const party = Math.max(game.party, here); [...$('sizes').children].forEach((b, i) => { b.setAttribute('aria-pressed', i + 2 === party); b.disabled = !game.host || i + 2 < here; }); $('partyname').textContent = game.host ? 'How many are playing?' : `Playing with ${party}`;
	const next = upNext(party), k = progress(party); $('upnextwhen').textContent = `${k.done ? 'Up next' : 'First up'} for ${party} players`; $('upnextname').textContent = names[next]; $('upnextline').textContent = k.done ? `${k.done} of ${LEVELS.length} levels done, ${k.cogs} cogs found` : `${LEVELS.length} levels, built for ${party}`;
	const up = [next, party, game.seats.map(s => s.taken ? s.skin + '/' + s.hat : '-')].join(); if (up !== upKey) { upKey = up; const c = document.createElement('canvas'); c.id = 'upnextpic'; $('upnextpic').replaceWith(c); shoot(c, next, party); }
	$('deaths').textContent = game.deaths ? `💀 ${deathsLine()}` : 'No deaths yet';
	$('seats').replaceChildren(...game.seats.flatMap((s, i) => {
		if (!s.taken && i < party) { const li = make('li', 'empty'); li.append(make('i'), 'Waiting for a friend'); return [li]; }
		if (!s.taken) return [];
		const li = document.createElement('li'), dot = document.createElement('i'), state = document.createElement('span');
		dot.style.background = COLOURS[i]; state.textContent = i === 0 ? 'host' : s.ready ? 'ready' : 'choosing';
		li.append(dot, nameOf(s.skin) + (i === game.seat ? ' (you)' : ''), skulls(s), state);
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
				drawToy(skin, brush(g)); b.append(c);
			}
			return b;
		}));
	}
	const have = purse(), hats = have + '|' + me?.hat;
	if (hats !== shownHats) {
		shownHats = hats; const goal = HATS.find(h => h[1] > have); $('hatline').textContent = `${have} cogs found. ${goal ? `${goal[1] - have} more for the next hat.` : 'You have every hat!'}`;
		$('hats').replaceChildren(...HATS.map(([name, cost], k) => { const b = make('button', cost > have ? 'locked' : ''); b.title = cost > have ? `${name}: ${cost} cogs` : name; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', (me?.hat || 0) === k); b.disabled = cost > have; b.onclick = () => wear(k); if (k) b.append(hatPic(k)); else b.append(make('span', '', 'None')); if (cost > have) b.append(make('small', '', cost)); return b; }));
	}
	$('go').textContent = game.host ? here > 1 && here < party ? `Start with ${here}` : 'Start' : me?.ready ? 'Ready! (tap to change)' : 'I’m ready';
	$('go').disabled = game.host && !game.canStart();
	if (game.host) $('hint').textContent = here < 2 ? 'Send the invite link to a friend.' : game.canStart() ? '' : 'Waiting for everyone to be ready.';
	else $('hint').textContent = me?.ready ? 'Waiting for the host to start.' : '';
}

// ---- Clocks. The game runs with the screen; a worker keeps the host's room going when its tab is in the background.
let last = performance.now();
function advance() { const now = performance.now(), dt = Math.min((now - last) / 1000, 0.25); last = now; if (game.phase !== 'off') game.run(dt, keys); return dt; }
// Three, two, one
function countdown() { const left = game.phase === 'playing' && game.paused >= 0 && game.resumeAt ? Math.ceil((game.resumeAt - performance.now()) / COUNT * 3) : 0; if (left === countdown.old) return; countdown.old = left; $('count').hidden = left < 1; if (left > 0) { $('count').replaceChildren(make('b', '', left)); play('click', 0.9, 1.6 - left * 0.2); } }
function score() { const s = game.sim.s, words = `${cogsOf(s.cogs)} / 3 cogs, ${Math.floor(s.total / 60)} s`; if (words !== score.old) { const n = cogsOf(s.cogs); if (n > (score.n ?? 0)) nudge($('score')); score.n = n; $('score').textContent = score.old = words; tip(); aim(s.total); } }
// The medal you still have, and how long you have it for
const nudge = x => x.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, delay: 420, easing: 'cubic-bezier(.2, 1.5, .4, 1)' });
let aimed = '';
function aim(t) {
	const k = medalOf(game.room, game.size, t); $('goal').hidden = k < 0; if (k < 0) { aimed = ''; return; }
	const end = k < 2 && limitOf(game.room, game.size, k), from = k === 1 ? limitOf(game.room, game.size, 0) : 0, key = k + '|' + game.room;
	if (key !== aimed) { aimed = key; $('goalmedal').replaceChildren(medal(k)); $('goal').style.setProperty('--tone', MEDALS[k][2]); }
	$('goalwords').textContent = end ? `${MEDALS[k][0]} ${Math.max(0, Math.ceil(end - t / 60))} s left` : 'Bronze'; $('goal').classList.toggle('hurry', !!end && end - t / 60 < 5); $('goalbar').hidden = !end; $('goalbar').style.setProperty('--part', end ? Math.max(0, (end - t / 60) / (end - from)) : 0);
}
// Tells the picture how much of the screen the touch buttons take
let spots = [];
function frameUp() {
	if (!document.body.classList.contains('thumbs')) { view.inset = null; return; }
	document.body.style.setProperty('--hud', $('top').offsetHeight + 'px'); // upright, the small buttons sit right below the title
	spots = [...$('touch').children].map(b => [b, b.getBoundingClientRect()]);
	view.inset = { bottom: innerHeight - Math.min(...spots.map(q => q[1].top)) };
}
// A button nearly disappears while somebody is behind it
function peek() {
	if (!view.inset || !view.cam || game.phase !== 'playing') return;
	const c = view.c, z = c.clientWidth / view.cam.w, mid = view.mid * c.clientHeight / c.height;
	const toys = game.sim.s.players.flatMap((p, i) => { if (!p.present) return []; const q = game.at(i); return [[(q.x - view.cam.x) * z + c.clientWidth / 2, mid - (q.y - view.cam.y) * z]]; });
	for (const [b, r] of spots) b.classList.toggle('thin', toys.some(([x, y]) => x + z * 0.5 > r.left && x - z * 0.5 < r.right && y > r.top && y - z < r.bottom));
}
new ResizeObserver(frameUp).observe($('top')); addEventListener('resize', frameUp);
// The hint for the puzzle you stand at, or else the next one
function tip() { const acts = game.acts, x = game.sim.s.players[Math.max(0, game.seat)].x, at = acts ? acts.findLastIndex(a => a.from <= x) : 0, words = acts?.slice(Math.max(0, at)).find(a => a.tip)?.tip ?? game.tip ?? ''; if ($('tip').textContent !== words) $('tip').textContent = words; }
(function frame() { requestAnimationFrame(frame); const dt = advance(); view.draw(dt); peek(); padPause(); countdown(); coach(); if (game.phase === 'menu' || game.phase === 'lobby') develop(dt); score(); if (result && !result.cued && performance.now() - result.at > REST - 320 && game.host) { result.cued = true; game.cue(); } if (result) $('nextbar').style.setProperty('--part', Math.min(1, (performance.now() - result.at) / REST)); })();
new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)']))).onmessage = () => { if (document.hidden) advance(); };
addEventListener('resize', () => { for (const q of shots.values()) { q.pic = null; q.drawn = -1; } });
addEventListener('pagehide', () => { game.link?.close(); });

// Links: ?room=CODE joins straight away. After a reload, the host gets the same room back.
started = true;
const invited = cleanCode(query.get('room'));
sessionStorage.removeItem('again'); // it loaded, so a later miss may reload once more
if (query.has('bot')) { game.bot = testBot; game.lag = +query.get('lag') || 0; game.loss = +query.get('loss') || 0; window.game = game; window.view = view; }
if (invited.length === 5) { $('code').value = invited; busy(async () => { await (sessionStorage.hosting === invited ? game.startHosting(invited) : game.joinRoom(invited)); wear(myHat()); }, 'Joining…'); }
refresh();
