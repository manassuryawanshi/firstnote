import * as strings from './strings.js';
import { load as loadGuitar, wake, pluck, strum } from './pluck.js';
import { knob } from './gear.js';
import { home as build } from './home.js';
import { note } from './note.js';
import { flow } from './flow.js';
import { clicks, tick as click } from './click.js';
import { $, make, store, calm, again, press, fretboard, flip, tempo } from './kit.js';
import { SONGS, parse, shift, keyAfter, chordsIn, describe, TUNING } from './songs.js';
import { fingers } from './ways.js';
import { look } from './look.js';
import { mine, local, search, load } from './find.js';
import { refresh, outdated } from './fresh.js';

// Apple's own typeface where the device has it. Other systems map the name to something else, so ask first.
if (/Mac|iPhone|iPad/.test(navigator.platform)) document.documentElement.style.setProperty('--show', '-apple-system, Instrument');

/* ---------- strings ---------- */
const canvas = $('strings'), home = $('home');
const works = strings.init(canvas);
// Four octaves of a five-note scale: no two strings can clash.
const NOTES = Array.from({ length: 21 }, (_, i) => 43 + Math.floor(i / 5) * 12 + [0, 2, 4, 7, 9][i % 5]);
let frame = 0, last = 0, leave = null, seen = 0;
let hidden = false, seeking = false, under = 0;
function fit() {
  if (!works || home.hidden) return;
  const w = innerWidth, h = canvas.clientHeight, safe = document.querySelector('.first').clientHeight, bar = $('find').getBoundingClientRect(), tall = w <= 640;
  if (!seeking) under = Math.max($('quick').getBoundingClientRect().bottom, $('again').getBoundingClientRect().bottom) + scrollY;
  strings.resize(w, h, Math.min(safe * 0.86, under + (tall ? 14 : safe * 0.03)), [bar.left + bar.width / 2, bar.top + scrollY + bar.height / 2, bar.width / 2, bar.height / 2]);
  move(); strings.draw(0, true); run();
}
/* the net belongs to the search bar: scrolling on hands over to the string */
const tabs = [...document.querySelectorAll('nav a')], menu = tabs[0].parentElement;
function move() {
  if (home.hidden) return; const h = document.querySelector('.first').clientHeight, y = scrollY; strings.show(y); hidden = y > h; canvas.style.setProperty('--m', Math.min(h, y * 2.5) + 'px'); /* its lower edge melts into the studio */ canvas.style.opacity = Math.min(1, Math.max(0, 1.9 - y / h * 2.2)); document.body.classList.toggle('past', y > h * 0.36);
  const near = seeking ? 1 : Math.max(0, 1 - y / h * 2.7); $('hero').style.setProperty('--h', near); const about = noteBox.getBoundingClientRect().top < innerHeight * 0.7, c = $('flow'); if (about !== (c.parentElement === noteBox)) about ? noteBox.prepend(c) : canvas.after(c); c.style.opacity = about ? 1 : near; seen = 1; run();
}
addEventListener('scroll', move, { passive: true });
// The highlight in the menu slides to the page that is open.
function lit(i) { menu.style.setProperty('--k', `var(--${['amber', 'green', 'pink', 'blue'][i]})`); tabs.forEach((t, k) => k === i ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')); }
function mark(i) { if (i !== +menu.style.getPropertyValue('--i')) again(menu, 'go'); menu.style.setProperty('--i', i); lit(i); }
// The key can also be dragged to another page.
{ let x = null, from = 0, at = null, to = 0, done = false;
  menu.onpointerdown = e => { const a = e.target.closest('a'); if (e.button || !a?.hasAttribute('aria-current')) return; x = e.clientX; from = to = tabs.indexOf(a); at = null; };
  menu.onpointermove = e => { if (x === null || (at === null && Math.abs(e.clientX - x) < 8)) return; if (at === null) { menu.setPointerCapture(e.pointerId); menu.classList.add('held'); }
    at = Math.min(3, Math.max(0, from + (e.clientX - x) / tabs[0].offsetWidth)); menu.style.setProperty('--i', at); if (Math.round(at) !== to) { to = Math.round(at); lit(to); click(); } };
  const drop = e => { if (x === null) return; x = null; if (at === null) return; menu.classList.remove('held'); if (e.type === 'pointercancel') return mark(from); menu.style.setProperty('--i', to); done = true; setTimeout(() => { done = false; }); if (to !== from) tabs[to].click(); };
  menu.onpointerup = menu.onpointercancel = drop; menu.ondragstart = e => e.preventDefault();
  menu.addEventListener('click', e => { if (done && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, true); }
for (const a of [tabs[0], document.querySelector('.brand')]) a.onclick = e => { e.preventDefault(); if (home.hidden) location.hash = ''; else scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); };

/* lines of a song */
const piece = (parts, name) => parts.map(p => make('p', { className: 'line' }, ...p.words.flatMap(w => [make('span', { className: 'w' + (w.some(s => s.chord) ? ' has' : '') }, ...w.map(s => {
  const e = make('span', { className: 's' }); if (s.chord) { const b = make('button', { type: 'button', className: 'ch', textContent: name(s.chord) }); b.dataset.c = s.chord; e.append(b); } e.append(s.text || '\u00a0'); return e; })), ' '])));
// Chords sit over their own letters. Only where two would touch, or one would leave the page, the letters move apart.
function spread(box) {
  const all = [...box.querySelectorAll('.s>.ch')]; for (const c of all) c.parentNode.style.paddingRight = '';
  for (let pass = 0; pass < 4; pass++) { // moving one can bring a new pair together on the next row
    const edge = box.getBoundingClientRect().right, at = all.map(c => { const r = c.parentNode.getBoundingClientRect(); return { x: r.left, y: r.top, w: c.scrollWidth + 7, own: r.width }; }), more = [];
    at.forEach((a, i) => { const b = at[i + 1], gap = b && Math.abs(b.y - a.y) < 3 && b.x > a.x ? a.w - (b.x - a.x) : 0, out = a.x + a.w > edge + 1 ? a.w - a.own : 0; if (Math.max(gap, out) > 0.5) more.push([all[i].parentNode, Math.max(gap, out)]); });
    if (!more.length) return; for (const [e, n] of more) e.style.paddingRight = (parseFloat(e.style.paddingRight) || 0) + n + 'px';
  }
}
addEventListener('resize', () => { if (song) { spread($('sheet')); measure(); } });
const strumChord = (c, up = 0) => { const d = describe(c); if (d) { wake(); strum(d.frets.flatMap((f, i) => f < 0 ? [] : [TUNING[i] + f + up])); } return d; };
const front = build(); const noteBox = document.querySelector('.note'); note(noteBox);
$('ends').append(...tabs.map(t => make('a', { href: t.getAttribute('href'), textContent: t.textContent, onclick: t.onclick })));
{ const b = $('clicks'), show = () => b.setAttribute('aria-checked', clicks()); show(); b.onclick = () => { clicks(!clicks()); show(); click(); }; }

function run() { if (!frame && works && !home.hidden && !hidden && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } }
function tick(now) {
  frame = 0; if (home.hidden || hidden || document.hidden) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  // At rest the strings only drift, so half the frames are enough and the battery lasts longer.
  if (seen > 0 || leave || dt > 0.028) {
    last = now;
    if (leave) { leave.t += dt; const p = Math.min(1, leave.t / 1.2); strings.open(Math.max(0, p - 0.52) ** 2 * 5, p); if (p >= 1) { const then = leave.then; leave = null; then(); return; } }
    seen = strings.draw(dt, calm, document.activeElement === q) ? 1 : 0;
  }
  if (!calm || seen || leave) frame = requestAnimationFrame(tick);
}
function touch(x0, y0, x1, y1, sound) {
  const speed = Math.min(1, Math.hypot(x1 - x0, y1 - y0) / 60);
  let before = null; strings.crossed(x0, y0, x1, y1).forEach((hit, n) => {
    strings.pull(hit.i, hit.s, hit.way * (sound ? 8 + speed * 22 : 5), sound ? 0.6 + speed * 0.4 : 0.35);
    const note = NOTES[Math.min(NOTES.length - 1, Math.max(0, Math.floor(hit.x * NOTES.length)))]; // low on the left, like a piano
    if (sound && note !== before) pluck(note, 0.35 + speed * 0.4, n * 0.012); before = note;
  });
  seen = 1; run();
}
// The panel under the pointer glows round its edge, nearest the pointer, like the search bar.
let near = null;
addEventListener('pointermove', e => {
  const on = e.pointerType === 'mouse' && e.target.closest?.('.unit,label.deck') || null;
  if (on !== near) { near?.querySelector(':scope>.halo')?.classList.remove('on'); near = on; } if (!on) return;
  let halo = on.querySelector(':scope>.halo'); if (!halo) { halo = on.appendChild(make('i', { className: 'halo' }, make('b'))); halo.firstChild.style.borderRadius = getComputedStyle(on).borderRadius; }
  const b = on.getBoundingClientRect(); halo.style.setProperty('--mx', e.clientX - b.left + 90 + 'px'); halo.style.setProperty('--my', e.clientY - b.top + 90 + 'px'); requestAnimationFrame(() => halo.classList.toggle('on', near === on));
});
const points = new Map();
// Moving over the strings lights them silently. Pressing or touching plays them.
home.addEventListener('pointerdown', e => { if (e.target !== canvas) return; $('q').blur(); wake(); points.set(e.pointerId, [e.clientX, e.clientY, true]); strings.reach(e.clientX, e.clientY, true); });
press(home, e => { if (e.target === canvas) touch(e.clientX - 14, e.clientY, e.clientX + 14, e.clientY, true); });
addEventListener('pointermove', e => {
  if (home.hidden || leave) return; const p = points.get(e.pointerId), y = e.clientY;
  if (e.pointerType === 'mouse' || p) { strings.reach(e.clientX, y, e.target === canvas); if (e.pointerType === 'mouse') { strings.light(e.clientX, y); const b = $('find').getBoundingClientRect(); $('find').style.setProperty('--mx', e.clientX - b.left + 'px'); $('find').style.setProperty('--my', y - b.top + 'px'); } seen = 1; run(); }
  if (p) touch(p[0], p[1], e.clientX, y, p[2] && (e.pointerType === 'mouse' || Math.abs(e.clientX - p[0]) > Math.abs(y - p[1]))); // a finger going up or down is scrolling
  if (p || e.pointerType === 'mouse') points.set(e.pointerId, [e.clientX, y, p?.[2] ?? false]);
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType === 'mouse') { const p = points.get(e.pointerId); if (p) p[2] = false; } else { points.delete(e.pointerId); strings.reach(e.clientX, e.clientY, false); } });
document.documentElement.addEventListener('pointerleave', () => { strings.reach(0, 0, false); strings.light(-999, -999); });
document.addEventListener('visibilitychange', run);
addEventListener('resize', fit);

/* ---------- search ---------- */
const q = $('q'), results = $('results'); let picked = -1, far = { words: '', songs: [], state: '' }, asking = null;
// Asks the real search once typing pauses. An older answer never replaces a newer one.
function ask(ms) {
  const words = q.value.trim(); if (words === far.words && far.state !== 'failed') return; clearTimeout(asking?.t); asking?.stop.abort(); asking = null; far = { words, songs: [], state: '' };
  if (words.length < 2) return; far.state = 'wait'; const mineNow = asking = { stop: new AbortController() };
  asking.t = setTimeout(async () => {
    try { const songs = await search(words, mineNow.stop.signal); if (asking === mineNow) far = { words, songs, state: '' }; } catch (e) { if (asking !== mineNow) return; console.warn('Search failed:', e); far = { words, songs: [], state: 'failed' }; }
    if (asking === mineNow && !results.hidden) list();
  }, ms);
}
function list() {
  const typed = q.value.trim(), words = typed.toLowerCase(), { top, end } = look(typed, lessons), found = [...top, ...[...mine(), ...SONGS].filter(s => (s.title + ' ' + s.by).toLowerCase().includes(words)), ...far.songs, ...end]; picked = words && found.length ? 0 : -1; $('openit').ariaLabel = words ? 'Open the chosen result' : `Open ${now.title}`;
  const said = far.state === 'wait' ? 'Searching…' : far.state === 'failed' ? 'The search did not answer.' : typed.length > 1 && !found.length ? `Nothing here for “${typed}”.` : '';
  results.replaceChildren(...found.map((s, i) => make('a', { href: '#' + s.id, className: 'hit' + (i === picked ? ' on' : '') + (s.color ? ' in' : ''), style: s.color ? `--c:var(--${s.color})` : '' }, make('b', { textContent: s.title }), make('span', { textContent: s.by + (s.votes ? `, ${s.rating} ★` : '') }))),
    ...(said ? [make('p', { textContent: said, role: 'status' })] : []),
    make('p', { className: 'more' }, make('a', { href: '#write' + (typed ? '/' + encodeURIComponent(typed) : ''), textContent: 'Paste or write a song' })));
  results.hidden = false;
}
// On a phone the keyboard covers half the page, and the page would scroll the search away to make room. So the search goes to the top first and has the screen to itself.
const small = matchMedia('(max-width:640px)'), view = window.visualViewport;
function seek(on) { on &&= small.matches; if (on === seeking) return; seeking = on; document.body.classList.toggle('seek', on); if (on) scrollTo(0, 0); fit(); }
view?.addEventListener('resize', () => { document.body.style.setProperty('--see', view.height + 'px'); if (seeking && document.activeElement === q) scrollTo(0, 0); });
let lessons = []; // the chapters, for the search
q.addEventListener('focus', () => { seek(true); list(); if (!lessons.length) import('./learn.js').then(m => { lessons = m.ALL; if (q.value && !results.hidden) list(); }).catch(() => {}); });
q.addEventListener('input', () => { ask(350); list(); });
q.addEventListener('keydown', e => {
  const links = [...results.querySelectorAll('.hit')];
  if (e.key === 'Escape') { results.hidden = true; q.blur(); seek(false); }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && links.length) { e.preventDefault(); picked = (picked + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length; links.forEach((l, i) => l.classList.toggle('on', i === picked)); }
});
$('find').addEventListener('submit', e => { e.preventDefault(); if (!q.value.trim()) { location.hash = now.id; return; } const l = results.querySelectorAll('.hit')[Math.max(0, picked)]; if (l) location.hash = l.hash; else { ask(0); list(); } });
document.addEventListener('pointerdown', e => { if (!$('hero').contains(e.target)) { results.hidden = true; q.blur(); seek(false); } });

/* ---------- the search bar types songs you could play ---------- */
let now = SONGS[0];
const nap = ms => new Promise(r => setTimeout(r, ms));
const playing = () => !home.hidden && scrollY < innerHeight / 2 && !document.hidden && !leave && document.activeElement !== q;
// Counts only time in which nobody is using the page.
async function wait(ms) { while (ms > 0 || !playing()) { const on = playing(); await nap(on ? Math.min(ms, 80) : 250); if (on) ms -= 80; } }
async function type(put, from, to, ms) { let i = from.length; while (!to.startsWith(from.slice(0, i))) { put(from.slice(0, --i)); await wait(ms / 2); } while (i < to.length) { put(to.slice(0, ++i)); await wait(ms); } }
// The end of the title is typed again and again: there is more than one way to play a song.
const ENDS = ['Under your fingers.', 'In your key.', 'On your guitar.', 'On your piano.'], [end1, end2] = document.querySelectorAll('h1 .end'), caret = make('i', { className: 'caret' });
function ending(t) { const n = t.indexOf('your ') < 0 ? t.length : t.indexOf('your ') + 5; end1.textContent = t.slice(0, n); end2.textContent = t.slice(n); (end2.textContent ? end2 : end1).append(caret); }
async function perform() {
  const put = t => { if (document.activeElement !== q) q.placeholder = t; }; ending(ENDS[0]);
  for (let i = 0; ; i++) {
    const s = SONGS[i % SONGS.length]; await type(put, q.placeholder, s.title, 60); now = s; $('openit').ariaLabel = `Open ${s.title}`; await wait(3200);
    caret.classList.add('busy'); await type(ending, ENDS[i % ENDS.length], ENDS[(i + 1) % ENDS.length], 75); caret.classList.remove('busy'); await wait(3200);
  }
}
q.addEventListener('focus', () => { q.placeholder = 'Song, chord or lesson'; });
q.addEventListener('blur', () => { q.placeholder = now.title; });

/* ---------- song ---------- */
let song = null, parts = [], set = null, tray = null, size = store.get('size') ?? (innerWidth <= 640 ? 20 : 26);
const by = () => set.key - set.capo + song.capo; // a higher capo needs lower shapes for the same sound
const sounds = up => keyAfter(song.key, (song.capo + up) % 12); // song.key is the key of the shapes as written
const shapesIn = () => keyAfter(song.key, by());
const name = ch => shift(ch, by(), shapesIn());
const chordButton = ch => { const b = make('button', { type: 'button', className: 'ch', textContent: name(ch) }); b.dataset.c = ch; return b; };

// The guitar shape alone, small enough to stand beside the others or at the pointer.
const mini = n => { const d = describe(n); return d ? fretboard(d.frets) + (d.plain ? '<small>Easier</small>' : '') : ''; };

function render() {
  peek(); $('used').replaceChildren(...chordsIn(parts).filter(c => describe(name(c))).map(c => { const b = chordButton(c); b.className = 'pad'; b.innerHTML += mini(name(c)); return b; }));
  $('sheet').replaceChildren(...parts.map(p => {
    if (p.type === 'part') return make('h3', { textContent: p.name });
    if (p.type === 'gap') return make('div', { className: 'gap' });
    if (p.type === 'tab') return make('div', { className: 'tab', textContent: p.text, tabIndex: 0 });
    if (p.type === 'chords') return make('p', { className: 'line chords' }, ...p.chords.map(chordButton));
    return piece([p], name)[0];
  }));
  document.documentElement.style.setProperty('--size', size + 'px'); spread($('sheet')); measure();
}
const signed = n => n > 6 ? n - 12 : n, plus = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
const TOOLS = {
  speed: { label: 'Speed', count: 10, value: () => set.speed - 1, put: v => { set.speed = v + 1; }, show: () => String(set.speed), note: () => 'How fast the words move' },
  key: { label: 'Transpose', count: 12, round: true, value: () => set.key, put: v => { set.key = v; }, show: () => plus(signed(set.key)), note: () => set.key ? `Now in ${sounds(set.key)}. The original is ${sounds(0)}` : `The original key, ${sounds(0)}` },
  capo: { label: 'Capo', count: 12, value: () => set.capo, put: v => { set.capo = v; }, show: () => set.capo ? String(set.capo) : 'None', note: () => set.capo ? `Still in ${sounds(set.key)}. You play ${shapesIn()} shapes` : `No capo. You play ${shapesIn()} shapes` },
};
const dials = {};
function bar() {
  const go = make('button', { type: 'button', id: 'go', className: 'pad', onclick: () => scroll(!rolling) });
  $('row').replaceChildren(go, ...Object.entries(TOOLS).map(([id, t]) => {
    const k = dials[id] = knob({ label: t.label, count: t.count, round: t.round, value: t.value, read: t.show, tap: () => { tray = tray === id ? null : id; update(); }, change: v => { t.put(v); tray = id; store.set('song-' + song.id, set); if (id !== 'speed') { keepPlace(render); if (!$('shape').hidden) drawShape(shown); } update(); } });
    return make('div', { className: 'dial', id: 't-' + id }, k, make('span', {}, make('strong'), id === 'speed' ? ' Speed' : ' ' + t.label));
  })); update();
}
const step = by => { dials[tray].dispatchEvent(new KeyboardEvent('keydown', { key: by > 0 ? 'ArrowUp' : 'ArrowDown' })); $('say').textContent = `${TOOLS[tray].label} ${TOOLS[tray].show()}`; };
$('tray').append(make('p'), ...[[-1, '−', 'Down'], [1, '+', 'Up']].map(([d, sign, word]) => make('button', { type: 'button', id: 'step' + d, className: 'pad', textContent: sign, ariaLabel: word, onclick: () => step(d) })));
function update() {
  for (const [id, t] of Object.entries(TOOLS)) $('t-' + id).querySelector('strong').textContent = t.show(); dials.key.show(); dials.capo.show();
  $('go').textContent = rolling ? 'Pause' : 'Scroll'; $('go').setAttribute('aria-pressed', rolling); document.body.classList.toggle('rolling', rolling);
  $('inkey').textContent = sounds(set.key); $('shapes').textContent = shapesIn(); $('bpm').textContent = set.bpm ? `${set.bpm} BPM` : 'Tap the beat'; $('beat').style.setProperty('--beat', set.bpm ? 60 / set.bpm + 's' : '0s'); $('beat').classList.toggle('on', !!set.bpm);
  $('tray').hidden = !tray; if (tray) $('tray').firstChild.textContent = TOOLS[tray].note(); document.body.classList.toggle('trayed', !!tray);
}
for (const [id, d] of [['smaller', -1], ['bigger', 1]]) $(id).onclick = () => { size = Math.min(40, Math.max(14, size + d)); store.set('size', size); keepPlace(render); $('sized').textContent = size; $('say').textContent = `Text size ${size}`; };
$('sized').textContent = size;
{ const f = flip('Highlight the line', () => store.get('follow') ?? true, v => { store.set('follow', v); document.body.classList.toggle('plain', !v); }); $('about-song').append(f); document.body.classList.toggle('plain', store.get('follow') === false); }
// Tap along for the tempo: the average of the last taps. A pause starts a new count.
let taps = [];
$('beat').onclick = () => { const t = performance.now(); if (t - taps.at(-1) > 2500) taps = []; taps = [...taps, t].slice(-9); const n = tempo(taps); if (n) { set.bpm = n; store.set('song-' + song.id, set); update(); } else $('bpm').textContent = 'Keep tapping'; };
// Changing key or size redraws the sheet, so hold on to the line being read.
function keepPlace(change) {
  const all = () => [...$('sheet').children], i = all().findIndex(e => e.getBoundingClientRect().bottom > innerHeight * 0.3), top = all()[i]?.getBoundingClientRect().top;
  change(); if (i >= 0 && scrollY > 0) scrollBy(0, all()[i].getBoundingClientRect().top - top); pos = scrollY;
}

/* scrolling, with the screen kept on */
let rolling = false, pos = 0, rollLast = 0, lock = null;
async function awake(on) { try { if (on && !lock) { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); if (!song) awake(false); } else if (!on) { await lock?.release(); lock = null; } } catch { lock = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && song) awake(true); });
// The line being sung: the last one above a point two fifths down the screen.
let marks = [], sung = null;
function measure() { marks = [...$('sheet').querySelectorAll('.line')].map(e => [e.getBoundingClientRect().top + scrollY, e]); sung = null; }
function follow() { const y = pos + innerHeight * 0.4; let i = marks.findIndex(m => m[0] > y); i = i < 0 ? marks.length - 1 : Math.max(0, i - 1); const e = marks[i]?.[1]; if (e !== sung) { sung?.classList.remove('now'); $('sheet').querySelector('.now')?.classList.remove('now'); e?.classList.add('now'); sung = e; ready(e); } }
// The row of shapes lights the chords of the line being sung, and brings them into view when the song has more than fit.
function ready(line) {
  const names = [...line?.querySelectorAll('.ch') ?? []].map(b => b.dataset.c), row = $('used'); if (!names.length) return;
  const on = [...row.children].filter(b => { const is = names.includes(b.dataset.c); b.classList.toggle('near', is); return is; });
  if (on.length) row.scrollTo({ left: on[0].offsetLeft - 24, behavior: calm ? 'auto' : 'smooth' });
}
function scroll(on) { if (rolling === on) return; rolling = on; pos = scrollY; rollLast = performance.now(); if (on) { tray = null; if (!wide.matches) hideShape(); measure(); follow(); requestAnimationFrame(roll); } update(); }
function roll(now) {
  if (!rolling) return;
  if (Math.abs(scrollY - pos) > 3) pos = scrollY; // the reader moved the page: carry on from there
  pos += (now - rollLast) / 1000 * (4 + set.speed * 5) * size / 20; rollLast = now; scrollTo({ top: pos, behavior: 'instant' }); follow();
  if (pos >= document.documentElement.scrollHeight - innerHeight - 1) return scroll(false);
  requestAnimationFrame(roll);
}

/* chord shapes */
function piano(root, notes) {
  const lit = new Set(); let prev = root - 1; for (const n of notes) { let m = n; while (m <= prev) m += 12; lit.add(m); prev = m; }
  const white = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23], top = Math.max(...lit), n = top > 16 ? 14 : 10; let s = '';
  const glow = 'fill="#c9ffd9" style="filter:drop-shadow(0 0 4px #0cff58)"';
  white.slice(0, n).forEach((m, i) => { s += `<rect x="${i * 22 + 1}" y="1" width="20" height="72" rx="3" ${lit.has(m) ? glow : 'fill="#262928"'}/>`; });
  white.slice(0, n - 1).forEach((m, i) => { if (white[i + 1] - m === 2) s += `<rect x="${i * 22 + 15.5}" y="1" width="13" height="44" rx="2" ${lit.has(m + 1) ? glow : 'fill="#050505"'}/>`; });
  return `<svg class="keys" viewBox="0 0 ${n * 22} 74" stroke="none" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style="stroke:none">${s}</svg>`;
}
let shown = null; const wide = matchMedia('(min-width:1100px)');
const hear = () => strumChord(name(shown), set.capo);
function drawShape(c) {
  if (!c) return hideShape(); shown = c; const n = name(c), d = describe(n), box = $('shape'); if (!d) return hideShape(); const { bar } = fingers(d.frets);
  box.innerHTML = fretboard(d.frets, true) + '<div class="what"><strong></strong><small></small><button type="button" class="hear pad">Hear it</button></div>' + piano(d.root, d.notes) + '<button type="button" class="x" aria-label="Close chord shape">×</button>';
  box.querySelector('strong').textContent = n; box.querySelector('small').textContent = [d.plain && 'Easier version', bar && `Barre on fret ${bar.fret}`, set.capo && `Capo ${set.capo}`].filter(Boolean).map(t => t.replaceAll(' ', '\u00a0')).join('. '); box.querySelector('small').hidden = !box.querySelector('small').textContent;
  box.querySelector('.hear').onclick = hear; box.querySelector('.x').onclick = hideShape; box.hidden = false; return true;
}
function showShape(c, from) { for (const e of $('song').querySelectorAll('.lit')) e.classList.remove('lit'); again(from, 'lit'); if (drawShape(c)) { hear(); $('say').textContent = name(c); } }
function hideShape() { $('shape').hidden = true; shown = null; }
$('song').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) showShape(b.dataset.c, b); });

// With a mouse, resting on a chord shows its shape right there, without a sound. It lies in the page, so it moves with the words.
const tip = document.body.appendChild(make('div', { id: 'peek', className: 'deck', hidden: true, ariaHidden: 'true' }));
function peek(b) {
  const svg = b ? mini(name(b.dataset.c)) : ''; tip.hidden = !svg; if (!svg) return; tip.innerHTML = svg;
  const r = b.getBoundingClientRect(), roof = $('used').getBoundingClientRect().bottom, over = r.top - tip.offsetHeight - 6, top = over > Math.max(0, roof - 20) ? over : b.parentNode.getBoundingClientRect().bottom + 8;
  tip.style.top = top + scrollY + 'px'; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + b.scrollWidth / 2 - tip.offsetWidth / 2)) + 'px';
}
$('sheet').addEventListener('pointerover', e => { if (e.pointerType === 'mouse') peek(e.target.closest('[data-c]')); }); $('sheet').addEventListener('pointerleave', () => peek());

/* clean view */
let idle; const stir = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2500); };
function pure(on) { document.body.classList.toggle('pure', on); $('unclean').hidden = !on; if (on) { stir(); if (!wide.matches) hideShape(); } }
{ const b = $('tools'), box = $('doors'), open = on => { box.hidden = !on; b.setAttribute('aria-expanded', on); if (on) { results.hidden = true; box.querySelector('a').focus({ preventScroll: true }); } }; b.onclick = () => open(box.hidden); addEventListener('hashchange', () => open(false)); document.addEventListener('pointerdown', e => { if (!$('quick').contains(e.target)) open(false); }); $('quick').addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { open(false); b.focus(); } }); }
$('clean').onclick = () => pure(true); $('unclean').onclick = () => pure(false);
for (const n of ['pointerdown', 'pointermove']) addEventListener(n, () => { if (document.body.classList.contains('pure')) stir(); });
addEventListener('keydown', e => {
  if (!song || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space' && !e.target.closest?.('button,a,input')) { e.preventDefault(); if (!e.repeat) scroll(!rolling); }
  if (e.key === 'Escape') { if (document.body.classList.contains('pure')) pure(false); else if (!wide.matches && !$('shape').hidden) hideShape(); else location.hash = ''; }
});

/* ---------- moving between the two ---------- */
const recall = () => { const s = store.get('last'), a = $('again'); a.hidden = !s?.title; if (s?.title) { a.href = '#' + s.id; a.textContent = `Carry on with ${s.title}`; } fit(); };
function openSong(s) {
  loadGuitar();
  store.set('last', { id: s.id, title: s.title });
  close(); $('edit').hidden = !s.id.startsWith('mine/'); $('edit').href = '#edit/' + s.id.slice(5); $('head').hidden = true; document.body.classList.remove('home'); song = s; parts = parse(s.text); $('about-song').hidden = false; set = { key: 0, capo: s.capo, speed: 3, bpm: +s.text.match(/\b(\d{2,3})\s*bpm\b/i)?.[1] || null, ...store.get('song-' + s.id) }; tray = null; taps = [];
  $('title').textContent = $('small').textContent = s.title; $('by').textContent = s.by; home.hidden = true; home.classList.remove('leaving'); $('song').hidden = $('bar').hidden = false; scrollTo(0, 0); render(); bar(); if (wide.matches) drawShape(chordsIn(parts)[0]); strings.open(0, -1); $('song').focus({ preventScroll: true }); awake(true);
}
// A song from the search has to arrive first. The page says so, and says what to do when it does not.
async function fetchSong(id) {
  const here = location.hash, known = far.songs.find(s => s.id === id), say = (...kids) => { $('sheet').replaceChildren(make('p', { className: 'lead', role: 'status' }, ...kids)); };
  close(); $('head').hidden = home.hidden = true; home.classList.remove('leaving'); document.body.classList.remove('home'); $('song').hidden = false; $('edit').hidden = true; $('title').textContent = $('small').textContent = known?.title ?? ''; $('by').textContent = known?.by ?? ''; $('used').replaceChildren(); $('about-song').hidden = true; say('Getting the song…'); strings.open(0, -1); scrollTo(0, 0);
  try { const s = await load(id); if (location.hash === here) openSong(s); }
  catch (e) { console.warn('Song did not load:', e); if (location.hash === here) say('This song did not load. ', make('button', { type: 'button', className: 'pad', textContent: 'Try again', onclick: () => fetchSong(id) }), make('a', { className: 'pad', href: '#write' + (known ? '/' + encodeURIComponent(known.title) : ''), textContent: 'Paste it instead' })); }
}
/* Guitar, Piano and Learn are built the first time they are opened, then only shown and hidden. */
const NAMES = ['', 'piano', 'guitar', 'learn'], pages = {}, FILES = { piano: () => import('./piano.js'), guitar: () => import('./guitar.js'), learn: () => import('./learn.js'), write: () => import('./write.js') }; let open = null;
// The other pages are fetched while Home is being read, and mounted only when opened.
const soon = () => [...Object.values(FILES), () => import('./sandbox.js')].forEach(f => f().catch(() => {})); setTimeout(() => window.requestIdleCallback ? requestIdleCallback(soon, { timeout: 1500 }) : soon(), 600);
const light = flow($('flow'), page => { if (page === 'home') return [$('find'), noteBox.firstElementChild === $('flow') ? noteBox.children[1] : noteBox.firstElementChild]; const box = pages[page]?.box; if (!box || box.hidden) return []; return page === 'piano' ? [pages.piano.outline, box.querySelector('.wideunit')].filter(Boolean) : [...box.querySelectorAll(page === 'guitar' ? '#p-tuner .unit,#p-ways .mid .unit,#p-neck .unit,#p-board .unit' : '.learnpage:not(.reading) label.deck,.reading #chapter .unit')]; });
function pour(page) { const c = $('flow'); if (page === 'home') canvas.after(c); else if (page) { $('pages').before(c); c.style.opacity = 1; } light(page); }
async function openPage(n, what) {
  close(); $('head').hidden = false; home.hidden = true; home.classList.remove('leaving'); document.body.classList.remove('home'); mark(Math.max(0, NAMES.indexOf(n))); open = n; pour(n); let p = pages[n];
  if (!p) { p = pages[n] = { box: make('main', { className: 'page', id: 'page-' + n, hidden: true }) }; $('pages').append(p.box); p.ready = FILES[n]().then(async m => { p.box.hidden = false; Object.assign(p, await m.mount(p.box)); }).catch(e => { console.error(e); p.box.replaceChildren(make('p', { className: 'lead', textContent: 'This page did not load. Check your connection and open it again.' })); p.box.hidden = open !== n; pages[n] = null; }); }
  await p.ready; if (open !== n) { p.box.hidden = true; return; }
  const was = p.box.hidden; p.box.hidden = false; if (was || !p.seen) again(p.box, 'come'); p.seen = true; place(p, what); pour(n);
}
// Opens a page at the tool that was asked for.
function place(p, what) { scrollTo(0, 0); p.enter?.(what); p.open?.(what); const to = p.at?.[what?.split('-')[0]] && $(p.at[what.split('-')[0]]); if (to && to.previousElementSibling?.matches('section')) scrollTo(0, to.offsetTop - 70); }
function close() {
  if (rolling) scroll(false); if (open) { const p = pages[open]; p?.leave?.(); if (p) p.box.hidden = true; open = null; pour(null); }
  song = null; tray = null; document.body.classList.remove('trayed'); awake(false); pure(false); hideShape(); $('song').hidden = $('bar').hidden = true; results.hidden = true;
}
const read = s => { try { return decodeURIComponent(s ?? ''); } catch { return s; } };
function route(first) {
  const id = location.hash.slice(1), [page, what] = id.split('/'), n = NAMES.indexOf(page), s = local(id), away = page === 'song' && what; leave = null;
  if (page === 'write') return openPage('write', { words: read(what) }); if (page === 'edit') return openPage('write', { edit: 'mine/' + what });
  const still = first || home.hidden || !works || calm;
  if (s || away) { pour(null); const go = () => s ? openSong(s) : fetchSong(id); if (still || scrollY > innerHeight * 0.4) return go(); if (away) load(id).catch(() => {}); q.blur(); results.hidden = true; home.classList.add('leaving'); leave = { t: 0, then: go }; return run(); }
  if (n > 0) { if (open === page && pages[page]?.box) { results.hidden = true; return pages[page].ready.then(() => { if (open === page) place(pages[page], what); }); } return openPage(page, what); }
  close(); document.body.classList.add('home'); $('head').hidden = false; home.hidden = false; home.classList.remove('leaving'); q.value = ''; seek(false); strings.open(0, -1); scrollTo(0, 0); mark(0); fit(); recall(); front.enter(); pour('home');
}
$('back').onclick = e => { e.preventDefault(); location.hash = ''; };
addEventListener('hashchange', () => outdated() ? location.reload() : route(false));
refresh(() => !home.hidden && !leave && !q.value && scrollY < innerHeight / 2);
new IntersectionObserver(([e]) => $('song').classList.toggle('past', !e.isIntersecting), { rootMargin: '-60px 0px 0px' }).observe($('title'));
await Promise.race([document.fonts.load('700 100px Instrument'), new Promise(r => setTimeout(r, 1500))]);
route(true);
q.placeholder = ''; if (calm) q.placeholder = now.title; else perform();
