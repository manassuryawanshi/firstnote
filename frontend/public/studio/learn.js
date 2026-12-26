// The Learn page: every chapter of the course, a place to search it, and something to play in each one.
import { $, make, pad, choice, dial, keyboard, store, again, notes as octave, menu, stepper, flip, shape } from './kit.js';
import { knob } from './gear.js';
import { bell } from './click.js';
import { audio, awaken, clock, kick, snare, hat, block } from './audio.js';
import { pluck, wake } from './pluck.js';
import { describe, TUNING } from './songs.js';
import { shapes } from './ways.js';
import { listen } from './tuner.js';
import { LEVELS } from './levels.js';
import NEW from './chapters.js';
import * as piano from './sound.js';
import { ROOTS, TYPES, SCALES, DISTANCE, steps, names, voice } from './theory.js';
import { GENRES, BORROWED } from './facts.js';
import OLD from './course.js';

const BY = new Map(OLD.flatMap(m => m.chapters).map(c => [c.id, c])), ALL = LEVELS.flatMap(([title, , ids], part) => ids.map(id => { const c = NEW[id] ?? BY.get(id); return { ...c, id, part, module: title, title: c.title.replace(/ [A-Z](?=[a-z])/g, x => x.toLowerCase()).replace('&', 'and') }; }));
const parse = n => { const r = n.match(/^[A-G][#b]?/)[0]; return { root: 'C D EF G A B'.indexOf(r[0]) + (r[1] === '#' ? 1 : r[1] === 'b' ? -1 : 0), kind: n.slice(r.length) }; };
const notes = n => voice(parse(n)), nameOf = m => ROOTS[m % 12];
let ending = []; const quiet = () => { ending.forEach(f => f()); ending = []; }; // whatever the open chapter is playing
const later = (f, ms) => { const id = setTimeout(f, ms); ending.push(() => clearTimeout(id)); };
const hold = (list, o) => { const f = piano.chord(list, o); ending.push(f); return f; };
// Plays a list of note groups on the keyboard, `gap` seconds apart.
function walk(keys, list, gap, each, done) { quiet(); piano.load().then(() => { list.forEach((n, i) => { hold(n, { delay: i * gap, long: gap * 1.15 }); later(() => { keys.hit(n); each?.(i); }, i * gap * 1000); }); later(() => { each?.(-1); done?.(); }, list.length * gap * 1000); }); }
const tap = (low, high, all) => keyboard(low, high, m => piano.chord([m], { long: 1.4 }), all);
const unit = (...kids) => make('div', { className: 'unit' }, ...kids), glass = (...kids) => make('div', { className: 'glass' }, ...kids), panel = (...kids) => make('div', { className: 'panel' }, ...kids), line = (t = '') => make('p', { className: 'tell', textContent: t, ariaLive: 'polite' });
const rootKeys = (s, show) => octave(() => s.root, v => { s.root = v; show(); });
const kindMenu = (s, list, label, show) => menu(label, list.map(l => l[0]), () => s.at, v => { s.at = v; show(); });
// Lamps for a rhythm: one row for each sound.
function grid(rows, count, beat) {
  const e = make('div', { className: 'grid' }), all = rows.map(([name, on]) => { const cells = Array.from({ length: count }, (_, i) => make('i', { className: (on.some(b => Math.floor(b * beat + 0.001) === i) ? 'on ' : '') + (i % beat ? '' : 'beat') })); e.append(make('span', { textContent: name }), make('div', {}, ...cells)); return cells; });
  e.at = n => all.forEach(r => r.forEach((c, i) => c.classList.toggle('now', i === n))); return e;
}
const switchPad = (text, start) => { let end = null; const b = pad(text, () => { if (end) return b.off(); quiet(); end = start(); b.textContent = 'Stop'; b.setAttribute('aria-pressed', true); ending.push(b.off); }, 'go'); b.off = () => { end?.(); end = null; b.textContent = text; b.setAttribute('aria-pressed', false); }; b.off(); return b; };

/* a chord as a guitar shape, and strumming the picture of it */
const guitarOf = (root, kind) => { const d = describe(ROOTS[root] + kind), w = shapes(TUNING, root, kind, d.plain ? null : d.frets)[0]; return { w, html: shape(w, TUNING, `${ROOTS[root]}${kind} on guitar`) }; };
const strumOf = (box, w, { up = false, loud = 0.75, delay = 0 } = {}) => { wake(); let l = w.frets.flatMap((f, i) => f < 0 ? [] : [[TUNING[i] + f, i]]); if (up) l = l.reverse().slice(0, 4); l.forEach(([m, i], n) => { const t = delay + n * 0.022; pluck(m, loud, t); later(() => box?.querySelectorAll(`[data-s="${i}"]`).forEach(e => again(e, 'hit')), t * 1000); }); };

/* cards: a few things to hear, side by side */
function cards(list, low = 36, high = 76) {
  const k = tap(low, high), tell = line('Press one to hear it'), chordal = list.some(c => c.plays.some(p => p[3])), hands = make('div', { className: 'row4', hidden: true }); let on = 0;
  const strumAll = (names, b) => { quiet(); const all = names.map(n => { const c = parse(n); return guitarOf((c.root + 12) % 12, c.kind); }); hands.replaceChildren(...all.map((g, i) => { const e = make('div'); e.innerHTML = g.html; e.append(make('strong', { textContent: names[i] })); return e; })); all.forEach((g, i) => later(() => { b.classList.add('on'); tell.textContent = names[i]; [...hands.children].forEach((e, n) => e.classList.toggle('now', n === i)); strumOf(hands.children[i], g.w); }, i * 1100)); later(() => { b.classList.remove('on'); }, all.length * 1100); };
  return unit(glass(k, hands, tell), chordal ? panel(choice('Sound', ['Piano', 'Guitar'], () => on, i => { quiet(); on = i; k.hidden = !!i; hands.hidden = !i; if (i && !hands.children.length) hands.textContent = 'Press Play on a card to see the shapes.'; })) : '', make('div', { className: 'cards' }, ...list.map(({ title, about, plays }) => make('div', {}, make('h4', { textContent: title }), make('p', { textContent: about }), ...plays.map(([text, list, gap = 1.1, labels]) => { const b = pad(text, () => { if (on && labels) return strumAll(labels, b); walk(k, list, gap, i => { b.classList.toggle('on', i >= 0); tell.textContent = i < 0 ? 'Press one to hear it' : labels?.[i] ?? nameOf(list[i][0]); }); }); return b; })))));
}
const row = (text, chords) => [text, chords.map(notes), 1.1, chords];
/* names what it plays and keeps count */
function quiz(sets) {
  let set = 0, q = null, score = 0, streak = 0; const k = tap(48, 84), tell = line('Press Play, listen, then choose'), count = line(), answers = make('div', { className: 'answers' }), best = () => { count.textContent = score + streak + (store.get('streak') ?? 0) === 0 ? '' : `${score} right, ${streak} in a row, best ${store.get('streak') ?? 0}`; };
  const play = () => walk({ hit() {} }, q.play, q.gap), ask = () => { const items = sets[set][1], i = Math.floor(Math.random() * items.length); q = { i, ...items[i][1](52 + Math.floor(Math.random() * 10)) }; tell.textContent = 'Which one is it?'; k.mark([]); play(); go.textContent = 'Again'; };
  const go = pad('Play', () => { q ? play() : ask(); }, 'go'), fill = () => { q = null; go.textContent = 'Play'; k.mark([]); tell.textContent = 'Press Play, listen, then choose'; answers.replaceChildren(...sets[set][1].map(([n], i) => pad(n, b => { if (!q) { tell.textContent = 'Press Play first'; return; }
    if (i === q.i) { score++; streak++; if (streak > (store.get('streak') ?? 0)) store.set('streak', streak); tell.textContent = `Yes, ${n.toLowerCase()}`; b.classList.add('on'); later(() => b.classList.remove('on'), 900); bell(); k.mark([...new Set(q.play.flat())]); q = null; go.textContent = 'Next'; } else { streak = 0; tell.textContent = 'Not that one. Listen again'; play(); } best(); }))); };
  fill(); best(); return unit(glass(k, tell), panel(go, ...(sets.length > 1 ? [choice('What to train', sets.map(s => s[0]), () => set, i => { quiet(); set = i; fill(); })] : []), count), answers);
}
const gaps = list => list.map(n => [DISTANCE[n], low => ({ play: [[low], [low + n], [low, low + n]], gap: 0.6 })]);
const kinds = list => list.map(([n, k]) => [n, low => ({ play: [steps(k).map(s => low + s)], gap: 1.6 })]);
function intervals(from, to) {
  const k = tap(60, 84), tell = line('Press a distance, then find it yourself'); let test = false;
  const e = unit(glass(k, tell), make('div', { className: 'answers' }, ...DISTANCE.slice(from, to + 1).map((n, i) => pad(n, () => { const d = from + i; k.mark([60, 60 + d], [60]); tell.textContent = `C to ${nameOf(60 + d)}, ${d} ${d === 1 ? 'key' : 'keys'} apart`; walk(k, [[60], [60 + d], [60, 60 + d]], 0.55); })))), t = pad('Test me', () => { quiet(); test = !test; t.textContent = test ? 'Back to listening' : 'Test me'; box.replaceChildren(test ? quiz([['', gaps(DISTANCE.map((_, i) => i).slice(Math.max(1, from), to + 1))]]) : e); }, 'wide'), box = make('div', {}, e);
  return make('div', {}, box, make('div', { className: 'under' }, t));
}
function scales(pick, info, start = 0) {
  const s = { root: 0, at: start }, k = tap(60, 83), tell = line(); let dials = [];
  const list = () => pick[s.at], show = () => { const [, st] = list(), n = names(s.root, st), own = info?.[s.at]?.[1]; k.mark(st.concat(12).map(x => 60 + s.root + x), own == null ? [60 + s.root, 72 + s.root] : [60 + s.root + st[own]]); k.name(m => { const i = st.indexOf((m - 60 - s.root + 12) % 12); return i < 0 || m < 60 + s.root || m > 72 + s.root ? '' : n[i]; }); tell.textContent = info ? `${info[s.at][0]}. ${n.join(' ')}` : `${n.join(' ')}. Steps: ${st.concat(12).slice(1).map((x, i) => x - st[i]).map(d => ({ 1: 'half', 2: 'whole', 3: 'one and a half' })[d]).join(', ')}`; dials.forEach(d => d.show()); };
  dials = [rootKeys(s, show), kindMenu(s, pick, 'Scale', show)]; show();
  return unit(glass(k, tell), panel(pad('Play', () => walk(k, list()[1].concat(12).map(x => [60 + s.root + x]), 0.32), 'go'), ...dials));
}
function chords(pick) {
  const s = { root: 0, at: 0 }, k = tap(60, 84), tell = line(), hand = make('div', { className: 'hands' }); let dials = []; const up = () => steps(pick[s.at][1]).map(x => 60 + s.root + x);
  const show = () => { const n = names(s.root, steps(pick[s.at][1])); k.mark(up(), [60 + s.root]); k.name(m => { const i = up().indexOf(m); return i < 0 ? '' : n[i]; }); tell.textContent = `${ROOTS[s.root]}${pick[s.at][1]}: ${n.join(' ')}. Keys from the root: ${steps(pick[s.at][1]).slice(1).join(', ')}`; dials.forEach(d => d.show()); hand.innerHTML = guitarOf(s.root, pick[s.at][1]).html; };
  dials = [rootKeys(s, show), kindMenu(s, pick, 'Chord', show)]; show();
  return unit(glass(make('div', { className: 'pair' }, k, hand), tell), panel(pad('On piano', () => walk(k, [...up().map(m => [m]), up()], 0.4), 'go'), pad('On guitar', () => { quiet(); strumOf(hand, guitarOf(s.root, pick[s.at][1]).w); }, 'go'), ...dials));
}
function circle() {
  const MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'], MIN = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'], tell = line('Press a key. The six that light up belong together'), ring = make('div', { className: 'ring' });
  const all = [MAJ, MIN].map((l, inner) => l.map((n, i) => { const b = pad(n, () => { all.flat().forEach(x => x.classList.remove('on', 'dim')); for (const j of [i, (i + 1) % 12, (i + 11) % 12]) for (const r of all) r[j].classList.add(r === all[inner] && j === i ? 'on' : 'dim');
    const count = i < 7 ? i : 12 - i; tell.textContent = `${n}: ${count ? `${count} ${i < 7 ? 'sharp' : 'flat'}${count > 1 ? 's' : ''}` : 'no sharps or flats'}. ${inner ? 'Major' : 'Minor'} twin: ${inner ? MAJ[i] : MIN[i]}`; quiet(); hold(notes(n)); }, inner ? 'in' : ''); b.style.setProperty('--a', i * 30 + 'deg'); return b; })); ring.append(...all.flat(), make('p', {}, tell)); return make('div', { className: 'unit round' }, ring);
}
function rhythm() {
  const KIND = [['4/4', 4, 'Most songs', 120], ['3/4', 3, 'A waltz', 120], ['5/4', 5, 'Three and two', 120], ['6/8', 6, 'Two groups of three', 200], ['7/8', 7, 'Two, two and three', 220]]; let at = 0; const box = glass(), tell = line();
  const strong = b => ({ 5: [0, 3], 6: [0, 3], 7: [0, 2, 4] })[b] ?? [0]; let lamps; const show = () => { const [, n, about] = KIND[at]; lamps = grid([['Beat', Array.from({ length: n }, (_, i) => i)], ['Strong', strong(n)]], n, 1); tell.textContent = about; box.replaceChildren(lamps, tell); };
  show(); const go = switchPad('Play', () => clock(() => KIND[at][3], (s, when) => block(when, strong(KIND[at][1]).includes(s % KIND[at][1])), s => lamps.at(s % KIND[at][1])));
  return unit(box, panel(go, choice('Time signature', KIND.map(k => k[0]), () => at, i => { quiet(); at = i; show(); })));
}
function syncopation() {
  const SNARE = [[1, 3], [1.5, 2.25, 3.5]]; let at = 0, lamps; const box = glass(), tell = line(), show = () => { lamps = grid([['Snare', SNARE[at]], ['Kick', [0, 1, 2, 3]]], 16, 4); tell.textContent = at ? 'The snare lands between the beats' : 'The snare lands on two and four'; box.replaceChildren(lamps, tell); }; show();
  return unit(box, panel(switchPad('Play', () => clock(() => 400, (s, when) => { const n = s % 16; if (n % 4 === 0) kick(when); if (SNARE[at].includes(n / 4)) snare(when); }, s => lamps.at(s % 16))), choice('Beat', ['Straight', 'Syncopated'], () => at, i => { at = i; show(); })));
}
function genres() {
  let g = GENRES[0], bpm = g.bpm, lamps; const mute = new Set(), box = glass(), tell = make('p', { className: 'about' }), PARTS = [['Hats', 'hat', hat], ['Snare', 'snare', snare], ['Kick', 'kick', kick]];
  const show = () => { lamps = grid([['Chords', g.chords.map(c => c[1])], ...PARTS.map(([n, k]) => [n, g[k]])], 32, 4); box.replaceChildren(make('div', { className: 'names' }, ...g.chords.map(c => make('strong', { textContent: c[0] }))), lamps); tell.textContent = g.about; };
  show(); const chord = (n, long, delay) => { const c = parse(n); hold(voice(c), { force: 0.45, delay, long }); };
  const go = switchPad('Play', () => { piano.load(); return clock(() => bpm * 4, (s, when) => { const from = (s % 32) / 4, late = b => when + (b - from) * 60 / bpm, now = b => b >= from && b < from + 0.25; for (const [n, k, hit] of PARTS) if (!mute.has(n)) g[k].filter(now).forEach(b => hit(late(b))); if (!mute.has('Chords')) g.chords.filter(c => now(c[1])).forEach(c => chord(c[0], c[2] * 60 / bpm * 0.95, late(c[1]))); }, s => { lamps.at(s % 32); [...box.firstChild.children].forEach((e, i) => e.classList.toggle('now', i === Math.floor((s % 32) / 8))); }); });
  const speed = dial(knob({ label: 'Tempo', count: 25, value: () => Math.round((bpm - 50) / 5), read: () => bpm + ' beats a minute', change: v => { bpm = 50 + v * 5; speed.show(); } }), 'Tempo', () => String(bpm)), parts = make('div', { className: 'choice', role: 'group', ariaLabel: 'Parts' }, ...['Chords', 'Hats', 'Snare', 'Kick'].map(n => { const b = pad(n, () => { mute.has(n) ? mute.delete(n) : mute.add(n); b.setAttribute('aria-pressed', !mute.has(n)); }); b.setAttribute('aria-pressed', true); return b; }));
  return unit(box, panel(go, speed, parts), make('div', { className: 'answers' }, choice('Genre', GENRES.map(x => x.name), () => GENRES.indexOf(g), i => { g = GENRES[i]; bpm = g.bpm; speed.show(); show(); })), tell);
}
function melody() {
  const k = tap(60, 84), tell = line('The brighter keys belong to the chord underneath'); k.mark([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24].map(x => 60 + x), [60, 64, 67, 71, 72, 76, 79, 83, 84]); k.name(m => [1, 3, 6, 8, 10].includes(m % 12) ? '' : nameOf(m));
  return unit(glass(k, tell), panel(switchPad('Play the chord', () => { piano.load(); return clock(() => 15, (_, when) => hold([48, 55, 64, 71], { force: 0.35, delay: when, long: 3.8 })); })));
}
/* rhythm: tapping, drums and strumming */
function tapBeat() {
  let bpm = 90, quietBars = false, start = 0, score = []; const tell = line('Press Play, then tap on the beat'), lamps = grid([['Beat', [0, 1, 2, 3]]], 4, 1), gauge = make('div', { className: 'gauge' }, make('i')), box = glass(lamps, gauge, tell);
  const go = switchPad('Play', () => { score = []; start = 0; awaken(); return clock(() => bpm, (n, at) => { if (!start) start = audio().currentTime + at; if (!(quietBars && Math.floor(n / 4) % 2)) kick(at); }, n => lamps.at(n % 4)); });
  const tapped = () => { if (!start || go.getAttribute('aria-pressed') !== 'true') { tell.textContent = 'Press Play first'; return; } const long = 60 / bpm, t = audio().currentTime - start - (audio().outputLatency || 0), off = t - Math.round(t / long) * long, ms = Math.round(off * 1000); score.push(Math.abs(ms) < 60); gauge.style.setProperty('--x', Math.max(-1, Math.min(1, ms / 200))); gauge.classList.toggle('good', Math.abs(ms) < 60); again(gauge, 'hit'); tell.textContent = `${Math.abs(ms) < 60 ? 'On it' : ms < 0 ? 'Early' : 'Late'}. ${score.filter(Boolean).length} of ${score.length} on the beat`; };
  const big = make('button', { type: 'button', className: 'pad big', textContent: 'Tap here' }); big.onpointerdown = tapped; big.onclick = e => { if (!e.detail) tapped(); }; // Enter or Space
  const speed = dial(knob({ label: 'Tempo', count: 23, value: () => (bpm - 50) / 5, read: () => bpm + ' beats a minute', change: v => { bpm = 50 + v * 5; start = 0; speed.show(); } }), 'Tempo', () => String(bpm));
  return unit(box, panel(go, big, speed, flip('Quiet bars', () => quietBars, v => { quietBars = v; })));
}
const BEATS = { Rock: ['x.......x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.'], Disco: ['x...x...x...x...', '....x.......x...', '..x...x...x...x.'], 'Hip hop': ['x.....x...x.....', '....x.......x..x', 'x.x.x.x.x.x.x.x.'], Reggaeton: ['x...x...x...x...', '...x..x....x..x.', 'x.x.x.x.x.x.x.x.'], Empty: ['................', '................', '................'] };
function drums() {
  let bpm = 95; const on = BEATS.Rock.map(r => [...r].map(c => c === 'x')), HIT = [kick, snare, hat], box = make('div', { className: 'grid press' }), cells = ['Kick', 'Snare', 'Hats'].map((n, r) => { const l = Array.from({ length: 16 }, (_, i) => { const b = make('button', { type: 'button', className: 'soft' + (i % 4 ? '' : ' beat'), ariaLabel: `${n}, step ${i + 1}`, onclick: () => { on[r][i] = !on[r][i]; show(); } }); return b; }); box.prepend(make('span', { textContent: n }), make('div', {}, ...l)); return l; });
  const show = () => cells.forEach((l, r) => l.forEach((b, i) => { b.classList.toggle('on', on[r][i]); b.setAttribute('aria-pressed', on[r][i]); })); show(); const names = Object.keys(BEATS); let at = 0;
  const speed = dial(knob({ label: 'Tempo', count: 25, value: () => (bpm - 60) / 5, read: () => bpm + ' beats a minute', change: v => { bpm = 60 + v * 5; speed.show(); } }), 'Tempo', () => String(bpm));
  return unit(glass(box), panel(switchPad('Play', () => { const stop = clock(() => bpm * 4, (n, t) => on.forEach((r, i) => { if (r[n % 16]) HIT[i](t); }), n => cells.forEach(l => l.forEach((b, i) => b.classList.toggle('now', i === n % 16)))); return () => { stop(); cells.flat().forEach(b => b.classList.remove('now')); }; }), speed, menu('Start from', names, () => at, i => { at = i; BEATS[names[i]].forEach((r, n) => [...r].forEach((c, j) => { on[n][j] = c === 'x'; })); show(); })));
}
function strumming() {
  const SETS = { 'Four downs': 'x.x.x.x.', Pop: 'x.xx.xxx', Folk: 'x.xxx.xx', Reggae: '.x.x.x.x', Ballad: 'x...x.xx' }, names = Object.keys(SETS), CH = ['Em', 'C', 'G', 'D'].map(n => ({ n, ...guitarOf(parse(n).root, parse(n).kind) })); let at = 1, bpm = 85, on = [...SETS.Pop].map(c => c === 'x'), bar = 0;
  const pic = make('div', { className: 'hands mid' }), name = make('strong', { className: 'huge' }), arrows = make('div', { className: 'arrows' }, ...on.map((_, i) => make('button', { type: 'button', className: 'soft', ariaLabel: `${i % 2 ? 'Up' : 'Down'}, ${i % 2 ? 'after beat' : 'beat'} ${(i >> 1) + 1}`, onclick: () => { on[i] = !on[i]; show(); } }, make('b', { textContent: i % 2 ? '↑' : '↓' }), make('small', { textContent: i % 2 ? 'and' : (i >> 1) + 1 }))));
  const show = () => [...arrows.children].forEach((b, i) => { b.classList.toggle('on', on[i]); b.setAttribute('aria-pressed', on[i]); }), draw = () => { pic.innerHTML = CH[bar].html; name.textContent = CH[bar].n; }; show(); draw();
  const speed = dial(knob({ label: 'Tempo', count: 19, value: () => (bpm - 50) / 5, read: () => bpm + ' beats a minute', change: v => { bpm = 50 + v * 5; speed.show(); } }), 'Tempo', () => String(bpm));
  return unit(glass(make('div', { className: 'pair' }, make('div', { className: 'names1' }, name, pic), arrows)), panel(switchPad('Play', () => { bar = 0; draw(); const stop = clock(() => bpm * 2, (n, t) => { const c = CH[Math.floor(n / 8) % 4]; if (on[n % 8]) strumOf(null, c.w, { up: n % 2 === 1, loud: n % 2 ? 0.5 : 0.75, delay: t }); if (n % 2 === 0) hat(t); }, n => { if (n % 8 === 0) { bar = (n / 8) % 4; draw(); } [...arrows.children].forEach((b, i) => b.classList.toggle('now', i === n % 8)); }); return () => { stop(); [...arrows.children].forEach(b => b.classList.remove('now')); }; }), speed, menu('Pattern', names, () => at, i => { at = i; on = [...SETS[names[i]]].map(c => c === 'x'); show(); })));
}
/* guitar */
function nameStrings() {
  const N = ['E', 'A', 'D', 'G', 'B', 'E'], tell = line('Tap a string to hear it, or test yourself'); let ask = -1, right = 0; const wires = make('div', { className: 'wires' }, ...[5, 4, 3, 2, 1, 0].map(i => { const b = make('button', { type: 'button', ariaLabel: `String ${6 - i}`, onclick: () => { wake(); pluck(TUNING[i], 0.85); again(b, 'hit'); if (ask < 0) { tell.textContent = `String ${6 - i} is ${N[i]}`; return; } if (i === ask) { right++; bell(); tell.textContent = `Yes. ${right} right`; ask = -1; later(next, 900); } else tell.textContent = `That is ${N[i]}, string ${6 - i}. Try again`; } }, make('small', { textContent: 6 - i }), make('i'), make('b', { textContent: N[i] })); b.style.setProperty('--w', 1 + (5 - i) * 0.9 + 'px'); return b; }));
  const next = () => { ask = Math.floor(Math.random() * 6); tell.textContent = `Find the ${ask === 0 ? 'thick E' : ask === 5 ? 'thin E' : N[ask]} string`; };
  const t = pad('Test me', () => { const on = !wires.classList.toggle('blind') ; if (on) { ask = -1; tell.textContent = 'Tap a string to hear it, or test yourself'; } else { right = 0; next(); } t.textContent = on ? 'Test me' : 'Show the names'; }, 'go'); return unit(glass(wires, tell), panel(t, make('a', { className: 'pad wide', href: '#guitar/tuner', textContent: 'Open the tuner' })));
}
function changes() {
  const L = ['Em', 'G', 'C', 'D', 'Am', 'E', 'A', 'Dm'], pick = [0, 2]; let bpm = 60; const pics = [0, 1].map(() => make('div', { className: 'hands' })), draw = () => pics.forEach((e, i) => { const c = parse(L[pick[i]]), g = guitarOf(c.root, c.kind); e.w = g.w; e.innerHTML = g.html; e.append(make('strong', { textContent: L[pick[i]] })); }); draw(); const lamps = grid([['Beat', []]], 4, 1);
  const speed = dial(knob({ label: 'Tempo', count: 19, value: () => (bpm - 40) / 5, read: () => bpm + ' beats a minute', change: v => { bpm = 40 + v * 5; speed.show(); } }), 'Tempo', () => String(bpm)), choose = i => menu(i ? 'Second chord' : 'First chord', L, () => pick[i], v => { pick[i] = v; draw(); });
  return unit(glass(make('div', { className: 'row4 two2' }, ...pics), lamps), panel(switchPad('Play', () => { const stop = clock(() => bpm, (n, t) => { block(t, n % 4 === 0); if (n % 4 === 0) strumOf(pics[(n / 4) % 2], pics[(n / 4) % 2].w, { delay: t }); }, n => { lamps.at(n % 4); pics.forEach((e, i) => e.classList.toggle('now', i === Math.floor(n / 4) % 2)); }); return () => { stop(); pics.forEach(e => e.classList.remove('now')); }; }), speed, choose(0), choose(1)));
}
function moveShape() {
  let fret = 1, minor = 0; const pic = make('div', { className: 'hands mid' }), name = make('strong', { className: 'huge' }), tell = line(); let w; const draw = () => { const root = (4 + fret) % 12, k = minor ? 'm' : '', E = minor ? [0, 2, 2, 0, 0, 0] : [0, 2, 2, 1, 0, 0]; w = shapes(TUNING, root, k, E.map(f => f + fret)).find(x => x.frets[0] === fret); pic.innerHTML = shape(w, TUNING, ''); name.textContent = ROOTS[root] + k; tell.textContent = `The ${minor ? 'E minor' : 'E'} shape at fret ${fret} is ${ROOTS[root]}${k}. A capo at fret ${fret} with an open ${minor ? 'Em' : 'E'} shape sounds the same`; }; draw();
  return unit(glass(make('div', { className: 'names1' }, name, pic), tell), panel(pad('Strum', () => { quiet(); strumOf(pic, w); }, 'go'), stepper('Fret', () => String(fret), d => { fret = Math.max(1, Math.min(11, fret + d)); draw(); }), choice('Kind', ['Major', 'Minor'], () => minor, i => { minor = i; draw(); })));
}
/* piano */
function playAlong() {
  const TUNE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60]; let i = 0; const k = keyboard(60, 72, m => { const n = piano.chord([m], { long: 1.2 }); if (m === TUNE[i]) { i++; show(); } return n; }, true), tell = line(), bar = make('div', { className: 'far' }, make('i'));
  const show = () => { if (i >= TUNE.length) { bell(); tell.textContent = 'You played it. Again from the start?'; k.mark([]); k.name(() => ''); i = 0; bar.style.setProperty('--p', 1); later(show, 2200); return; } const m = TUNE[i]; k.mark([m], [m]); k.name(x => x >= 60 && x <= 67 && ![61, 63, 66].includes(x) ? ({ 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 })[x] : ''); tell.textContent = `Next: ${nameOf(m)}, finger ${({ 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 })[m]}${TUNE[i + 1] === m ? ', twice' : ''}`; bar.style.setProperty('--p', i / TUNE.length); }; piano.load(); show();
  return unit(glass(k, bar, tell), panel(pad('Hear it first', () => walk(k, TUNE.slice(0, 15).map(m => [m]), 0.42), 'go'), pad('Start over', () => { quiet(); i = 0; show(); })));
}
function nearFar() {
  const JUMP = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], NEAR = [[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67]], N = ['C', 'F', 'G', 'C']; let at = 0; const k = tap(48, 83), tell = line('C, F, G and back to C, two ways'), run = (l, t) => walk(k, l, 1.1, i => { tell.textContent = i < 0 ? t : N[i]; k.mark(i < 0 ? [] : l[i]); });
  return unit(glass(k, tell), panel(pad('Jumping', () => run(JUMP, 'Your hand moved 10 keys to the right and back'), 'go'), pad('Turning', () => run(NEAR, 'Each finger moved one or two keys'), 'go')));
}
function twoHands() {
  const CH = [[48, [60, 64, 67], 'C'], [43, [59, 62, 67], 'G'], [45, [60, 64, 69], 'Am'], [41, [60, 65, 69], 'F']]; let at = 1, bpm = 76; const WAY = ['Held', 'Ballad', 'Broken'], k = tap(41, 72, true), tell = line('Left hand low, right hand in the middle');
  const at8 = (n, [b, r]) => at === 0 ? (n === 0 ? [b, ...r] : []) : at === 1 ? (n === 0 ? [b, ...r] : n % 2 === 0 ? r : []) : n === 0 ? [b, r[0]] : [r[[0, 1, 2, 1][n % 4]]];
  const speed = dial(knob({ label: 'Tempo', count: 17, value: () => (bpm - 40) / 6, read: () => bpm + ' beats a minute', change: v => { bpm = 40 + v * 6; speed.show(); } }), 'Tempo', () => String(bpm));
  return unit(glass(k, tell), panel(switchPad('Play', () => { piano.load(); return clock(() => bpm * 2, (n, t) => { const l = at8(n % 8, CH[Math.floor(n / 8) % 4]); if (l.length) hold(l, { delay: t, long: at === 0 ? 240 / bpm : at === 1 ? 60 / bpm : 60 / bpm, force: 0.55 }); }, n => { const c = CH[Math.floor(n / 8) % 4], l = at8(n % 8, c); if (n % 8 === 0) { k.mark([c[0], ...c[1]], [c[0]]); tell.textContent = c[2]; } if (l.length) k.hit(l); }); }), choice('Pattern', WAY, () => at, i => { at = i; }), speed));
}
/* writing and singing */
function songForm() {
  const KIND = { Intro: 1, Verse: 2, Chorus: 4, Bridge: 3, Outro: 1 }, CH = { Intro: ['C', 'G'], Verse: ['C', 'G', 'Am', 'F'], Chorus: ['F', 'G', 'C', 'Am'], Bridge: ['Am', 'Em', 'F', 'G'], Outro: ['F', 'C'] }; let list = store.get('form') ?? ['Intro', 'Verse', 'Chorus', 'Verse', 'Chorus', 'Bridge', 'Chorus', 'Outro']; const row = make('div', { className: 'form' }), tell = line('Taller means louder and fuller');
  const show = now => { row.replaceChildren(...list.map((n, i) => { const b = make('button', { type: 'button', className: 'soft' + (i === now ? ' now' : ''), ariaLabel: `Take out ${n.toLowerCase()}`, onclick: () => { go.off(); list.splice(i, 1); store.set('form', list); show(); } }, make('i'), make('span', { textContent: n })); b.style.setProperty('--h', KIND[n]); return b; })); if (!list.length) row.textContent = 'Add a part to begin.'; };
  const go = switchPad('Play', () => { piano.load(); if (!list.length) return () => {}; const steps = list.flatMap((n, i) => CH[n].map((c, j) => [n, c, i, j])); const stop = clock(() => 208, (s, t) => { const n = s % 8, [part, c] = steps[Math.floor(s / 8) % steps.length], p = KIND[part], v = notes(c); if (n === 0) hold(p > 3 ? [...v, v[1] + 12] : p > 1 ? v : v.slice(1), { delay: t, long: 2.2, force: 0.3 + p * 0.1 }); if (p > 1 && n % 4 === 0) kick(t); if (p > 1 && n % 4 === 2 && p !== 3) snare(t); if (p > 3 || (p === 2 && n % 2 === 0)) hat(t); if (p > 3 && n % 2 === 1) strumOf(null, guitarOf(parse(c).root, parse(c).kind).w, { up: true, loud: 0.4, delay: t }); }, s => { if (s % 8) return; const [part, c, i] = steps[(s / 8) % steps.length]; show(i); tell.textContent = `${part}, ${c}`; }); return () => { stop(); show(); tell.textContent = 'Taller means louder and fuller'; }; });
  show(); return unit(glass(row, tell), panel(go, make('div', { className: 'side' }, ...['Verse', 'Chorus', 'Bridge', 'Intro', 'Outro'].map(n => pad('+ ' + n, () => { go.off(); if (list.length < 12) list.push(n); store.set('form', list); show(); })))));
}
function wordStress() {
  const W = ['A', 'ma', 'zing', 'grace', 'how', 'sweet', 'the', 'sound'], row = make('p', { className: 'syll' }, ...W.map((w, i) => make('span', { textContent: w, className: [1, 3, 5, 7].includes(i) ? 'strong' : '' }))), tell = line('The bigger syllables are the heavy ones');
  const say = (heavyOn, t) => switchPad(t, () => { const stop = clock(() => 240, (s, at) => { const n = s % 18; if (n % 3 === 0) kick(at); }, s => { const n = s % 18, i = heavyOn.findIndex(x => x === n); if (i < 0) return; const e = row.children[i]; again(e, 'hit'); piano.chord([[62, 67, 71, 71, 69, 67, 64, 62][i] ], { long: 0.4 }); }); piano.load(); return stop; });
  return unit(glass(row, tell), panel(say([2, 3, 5, 6, 8, 9, 11, 12], 'Heavy on the beat'), say([3, 4, 6, 7, 9, 10, 12, 13], 'Light on the beat')));
}
function range() {
  let end = null, lo = store.get('range')?.[0] ?? null, hi = store.get('range')?.[1] ?? null, count = 0, was = 0; const k = tap(36, 84, true), tell = line(), big = make('strong', { className: 'huge', textContent: '–' });
  const say = () => { const span = lo === null ? [] : Array.from({ length: hi - lo + 1 }, (_, i) => lo + i); k.mark(span, lo === null ? [] : [lo, hi]); tell.textContent = lo === null ? 'Press Start and sing “ah”, low and then high' : `${nameOf(lo)}${Math.floor(lo / 12) - 1} to ${nameOf(hi)}${Math.floor(hi / 12) - 1}, ${hi - lo} keys. Keep the highest note of a song at ${nameOf(hi - 2)}${Math.floor((hi - 2) / 12) - 1} or lower`; }; say();
  const go = pad('Start', async () => { if (end) return off(); try { tell.textContent = 'Allow the microphone to start'; const stop = await listen(hz => { if (!hz) return; const m = Math.round(69 + 12 * Math.log2(hz / 440)); big.textContent = nameOf(m); if (m === was) count++; else { was = m; count = 0; } if (count < 5 || m < 36 || m > 84) return; if (lo === null) lo = hi = m; lo = Math.min(lo, m); hi = Math.max(hi, m); store.set('range', [lo, hi]); say(); }); if (!go.isConnected) return stop(); end = stop; go.textContent = 'Stop'; go.setAttribute('aria-pressed', true); say(); ending.push(off); } catch { tell.textContent = 'The microphone is off here. Allow it in the browser and press Start again.'; } }, 'go'), off = () => { end?.(); end = null; go.textContent = 'Start'; go.setAttribute('aria-pressed', false); };
  return unit(glass(big, k, tell), panel(go, pad('Measure again', () => { lo = hi = null; store.set('range', null); say(); })));
}
function secondVoice() {
  const A = [62, 67, 71, 67, 71, 69, 67, 64, 62], B = [67, 71, 74, 71, 74, 72, 71, 67, 67], k = tap(60, 83), tell = line('The first line of Amazing Grace'), play = (l, m) => walk(k, l, 0.62, i => { k.mark(i < 0 ? [] : l[i], i < 0 ? [] : [l[i][0]]); tell.textContent = i < 0 ? m : l[i].map(nameOf).join(' and '); });
  return unit(glass(k, tell), panel(pad('Melody', () => play(A.map(n => [n]), 'That is the tune everyone knows'), 'go'), pad('Second voice', () => play(B.map(n => [n]), 'A tune of its own, a little higher'), 'go'), pad('Together', () => play(A.map((n, i) => [n, B[i]]), 'Two people singing'), 'go')));
}
function take() {
  let rec = null, sound = null, src = null, timer = 0; const tell = line('Your take stays on this page'), big = make('strong', { className: 'huge', textContent: '0:00' }), clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, wave = make('canvas', { className: 'wave' }); wave.width = 900; wave.height = 120;
  const draw = () => { const g = wave.getContext('2d'); g.clearRect(0, 0, 900, 120); if (!sound) return; const d = sound.getChannelData(0), n = 225, w = Math.floor(d.length / n); g.fillStyle = '#8fb2ff'; for (let i = 0; i < n; i++) { let m = 0; for (let j = 0; j < w; j += 16) m = Math.max(m, Math.abs(d[i * w + j])); g.fillRect(i * 4, 60 - m * 58, 2.5, Math.max(2, m * 116)); } };
  const stopPlay = () => { try { src?.stop(); } catch { /* already over */ } src = null; hear.textContent = 'Play the take'; }, hear = pad('Play the take', () => { if (src) return stopPlay(); src = audio().createBufferSource(); src.buffer = sound; src.connect(audio().destination); src.onended = () => { src = null; hear.textContent = 'Play the take'; }; src.start(); hear.textContent = 'Stop'; }); hear.disabled = true;
  const finish = () => { if (rec?.state === 'recording') rec.stop(); clearInterval(timer); }; const go = pad('Record', async () => {
    if (rec) return finish(); quiet(); stopPlay(); awaken(); tell.textContent = 'Allow the microphone to start'; let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { tell.textContent = 'The microphone is off here. Allow it in the browser and press Record again.'; return; }
    if (!go.isConnected) return stream.getTracks().forEach(t => t.stop()); const parts = [], own = rec = new MediaRecorder(stream); let left = false; ending.push(() => { left = true; if (own.state === 'recording') own.stop(); else stream.getTracks().forEach(t => t.stop()); clearInterval(timer); rec = null; stopPlay(); go.textContent = 'Record'; go.setAttribute('aria-pressed', false); });
    own.ondataavailable = e => parts.push(e.data); own.onstop = async () => { stream.getTracks().forEach(t => t.stop()); if (left) return; rec = null; go.textContent = 'Record again'; go.setAttribute('aria-pressed', false); try { sound = await audio().decodeAudioData(await new Blob(parts).arrayBuffer()); hear.disabled = false; draw(); tell.textContent = 'Listen once with your eyes closed'; } catch { tell.textContent = 'That take could not be read. Record it again.'; } };
    go.textContent = 'Stop'; go.setAttribute('aria-pressed', true); for (let i = 0; i < 4; i++) { block(i * 0.6, i === 0); later(() => { big.textContent = i + 1; tell.textContent = 'Get ready'; }, i * 600); } later(() => { if (rec !== own) return; own.start(); const t0 = performance.now(); tell.textContent = 'Recording'; timer = setInterval(() => { const s = (performance.now() - t0) / 1000; big.textContent = clockText(s); if (s >= 120) finish(); }, 200); }, 2400); }, 'go rec');
  return unit(glass(big, wave, tell), panel(go, hear));
}
const POP = (a, b, c, d) => [a, b, c, d];
const TOOL = {
  'first-listen': () => cards([['Bright', 'Three notes that agree with each other.', ['C']], ['Dark', 'Only the middle note moved, by one key.', ['Cm']], ['Waiting', 'It leans forward. Something has to follow.', ['G7']], ['Home', 'The same tension, and then it lands.', ['G7', 'C']]].map(([title, about, c]) => ({ title, about, plays: [row('Play', c)] }))),
  'tap-beat': tapBeat, 'drum-machine': drums, 'name-strings': nameStrings, 'chord-change': changes, 'strum-pattern': strumming, 'move-shape': moveShape, 'play-along': playAlong, 'near-far': nearFar, 'two-hands': twoHands, 'song-form': songForm, 'word-stress': wordStress, 'range-finder': range, 'second-voice': secondVoice, 'take': take,
  'clickable-keyboard': () => { const k = tap(48, 83); k.name(m => [1, 3, 6, 8, 10].includes(m % 12) ? '' : nameOf(m)); return unit(glass(k, line('Touch a key. Every C sits left of two black keys'))); },
  'highlight-notes': () => { const k = tap(60, 83), two = { 1: 'C# Db', 3: 'D# Eb', 6: 'F# Gb', 8: 'G# Ab', 10: 'A# Bb' }; k.name(m => two[m % 12] ?? ''); k.mark([1, 3, 6, 8, 10].flatMap(x => [60 + x, 72 + x])); return unit(glass(k, line('One key, two names'))); },
  'play-octaves': () => { const k = tap(55, 83, true), tell = line('Press an A. Each one vibrates twice as fast as the one before'); k.name(m => m % 12 === 9 ? 'A' : ''); k.mark([57, 69, 81]); return unit(glass(k, tell), panel(...[57, 69, 81].map((m, i) => pad(`${220 * 2 ** i} Hz`, () => { walk(k, [[m]], 1); })), pad('All three', () => walk(k, [[57], [69], [81], [57, 69, 81]], 0.7)))); },
  'interval-trainer-1': () => intervals(0, 4), 'interval-trainer-2': () => intervals(5, 9), 'interval-trainer-3': () => intervals(10, 12),
  'scale-visualizer': id => id === 'm3-c3' ? scales(SCALES.slice(2, 5)) : scales([SCALES[0], SCALES[1], SCALES[5]], null, id === 'm3-c2' ? 1 : 0),
  'circle-interactive': circle,
  'chord-builder': id => chords({ 'm5-c1': [0, 1, 8, 10], 'm5-c2': [2, 3, 4, 11, 12, 13, 14, 15], 'm5-c3': [5, 6, 0] }[id].map(i => TYPES[i])),
  'functional-harmony': () => cards([['Tonic, the I', 'The hero. Home, stable, safe.', 'Cmaj7'], ['Subdominant, the IV', 'The journey. Wandering, emotional.', 'Fmaj7'], ['Dominant, the V', 'The tension. It wants to go home.', 'G7']].map(([title, about, c]) => ({ title, about, plays: [row(c, [c])] })).concat({ title: 'All three', about: 'Home, away, tension, and home again.', plays: [row('Play', ['Cmaj7', 'Fmaj7', 'G7', 'Cmaj7'])] })),
  'cadence-player': () => cards([['Perfect cadence', 'The full stop. V to I.', 'G', 'C'], ['Plagal cadence', 'The amen. IV to I.', 'F', 'C'], ['Half cadence', 'The comma. I to V.', 'C', 'G'], ['Deceptive cadence', 'The plot twist. V to vi.', 'G', 'Am']].map(([title, about, ...c]) => ({ title, about, plays: [row(c.join(' to '), c)] }))),
  'classic-progressions': () => cards([['Pop punk', 'I V vi IV. High energy, nostalgic.', POP('C', 'G', 'Am', 'F')], ['Jazz standard', 'ii V I. Smooth, resolving.', POP('Dm7', 'G7', 'Cmaj7', 'Cmaj7')], ['Fifties doo-wop', 'I vi IV V. Romantic, a classic ballad.', POP('C', 'Am', 'F', 'G')]].map(([title, about, c]) => ({ title, about, plays: [row('Play', c)] }))),
  'genre-progressions': () => cards([['The royal road', 'IV V iii vi. Anime and J-pop, very emotional.', POP('Fmaj7', 'G', 'Em7', 'Am')], ['The Creep', 'I III IV iv. Famous for its melancholy.', POP('C', 'E', 'F', 'Fm')], ['Neo soul groove', 'ii9 V13 Imaj9 vi11. Smooth, complex, sliding.', POP('Dm9', 'G13', 'Cmaj9', 'Am11')]].map(([title, about, c]) => ({ title, about, plays: [row('Play', c)] }))),
  'mode-switcher': () => scales([['Ionian', 0], ['Dorian', 6], ['Phrygian', 7], ['Lydian', 8], ['Mixolydian', 9], ['Aeolian', 1], ['Locrian', 10]].map(([n, i]) => [n, SCALES[i][1]]), [['The major scale. Happy, pure', null], ['Minor with a raised sixth. Funky, cool', 5], ['Minor with a flat second. Spanish, metal', 1], ['Major with a sharp fourth. Dreamy, magical', 3], ['Major with a flat seventh. Bluesy, rock', 6], ['The natural minor. Sad, epic', null], ['Minor with a flat second and fifth. Chaotic, evil', 4]]),
  'melody-sandbox': melody,
  'motif-developer': () => cards([['The idea', 'Four notes, going up.', [60, 64, 67, 72], 0.3], ['Moved up', 'The same shape from F.', [65, 69, 72, 77], 0.3], ['New rhythm', 'The same notes, a different groove.', [60, 64, 67, 67, 72], 0.17]].map(([title, about, l, gap]) => ({ title, about, plays: [['Play', l.map(m => [m]), gap]] })), 60, 84),
  'time-signatures': rhythm, 'syncopation-trainer': syncopation,
  'ear-trainer': () => quiz([['Intervals', gaps([1, 2, 3, 4, 5, 6, 7, 9, 11, 12])], ['Triads', kinds([['Major', ''], ['Minor', 'm'], ['Diminished', 'dim'], ['Augmented', 'aug']])], ['Sevenths', kinds([['Major 7', 'maj7'], ['Minor 7', 'm7'], ['Dominant 7', '7'], ['Half diminished', 'm7b5']])], ['Scales', [0, 1, 5, 6, 9].map(i => [SCALES[i][0], low => ({ play: SCALES[i][1].concat(12).map(x => [low + x]), gap: 0.26 })])]]),
  'borrowed-chords': id => cards((id === 'm12-c1' ? [0, 1, 5] : [2, 3, 4, 6]).map(i => BORROWED[i]).map(b => ({ title: b.name, about: b.about, plays: [row(b.plain.join(' '), b.plain), row(b.changed.join(' '), b.changed)] }))),
  'genre-deconstructor': genres,
};

export function mount(page) {
  page.style.setProperty('--c', 'var(--blue)'); const done = new Set(store.get('done') ?? []); let open = null;
  page.innerHTML = `<div class="learnpage"><aside><h1>Learn music, by playing it.</h1><p class="lead" id="count"></p><div id="lamps" aria-hidden="true"></div><a class="pad wide" id="goon"></a><label class="deck"><span class="sr">Search the course</span><input id="lookup" type="search" placeholder="Search the course" autocomplete="off"></label><div id="parts"></div></aside><article id="chapter" tabindex="-1"></article></div>`;
  const parts = $('parts'), box = $('chapter'), text = c => (c.title + ' ' + c.module + ' ' + c.topics.join(' ') + ' ' + c.html.replace(/<[^>]*>/g, ' ')).toLowerCase(), texts = new Map(ALL.map(c => [c.id, text(c)]));
  function list() {
    const words = $('lookup').value.trim().toLowerCase(), next = ALL.find(c => !done.has(c.id)) ?? ALL[0]; $('count').textContent = `${LEVELS.length} levels, ${ALL.length} chapters${done.size ? `. You have finished ${done.size}` : ''}.`; $('goon').textContent = done.size ? `Continue: ${next.title}` : 'Start with the first chapter'; $('goon').href = '#learn/' + next.id; $('lamps').replaceChildren(...ALL.map(c => make('i', { className: (done.has(c.id) ? 'on' : c === next ? 'soon' : '') + (c === ALL.find(x => x.part === c.part) ? ' start' : '') })));
    parts.replaceChildren(...LEVELS.map(([title], i) => { const own = ALL.filter(c => c.part === i && (!words || texts.get(c.id).includes(words))); return own.length ? make('section', {}, make('h2', { textContent: `${i + 1}. ${title}` }), ...own.map(c => { const a = make('a', { href: '#learn/' + c.id, className: 'soft' + (done.has(c.id) ? ' done' : ''), textContent: c.title }); if (c.id === open) a.setAttribute('aria-current', 'page'); return a; })) : null; }).filter(Boolean));
    if (!parts.children.length) parts.append(make('p', { textContent: 'Nothing in the course uses those words. Try “scale” or “rhythm”.' }));
  }
  function show(id) {
    quiet(); const i = ALL.findIndex(c => c.id === id), c = ALL[i]; open = c?.id ?? null; page.firstChild.classList.toggle('reading', !!c); list(); if (!c) return box.replaceChildren();
    const body = make('div', { className: 'words' }); body.innerHTML = c.html; // our own course text, not from visitors
    const tool = TOOL[c.tool]?.(c.id), next = ALL[i + 1], go = make('a', { className: 'pad wide', href: next ? '#learn/' + next.id : '#learn', textContent: next ? `Next: ${next.title}` : 'Finish the course', onclick: () => { done.add(c.id); store.set('done', [...done]); } });
    box.replaceChildren(make('a', { className: 'backto', href: '#learn', textContent: 'All chapters' }), make('h1', { textContent: c.title }), make('p', { className: 'lead', textContent: `Level ${c.part + 1}, ${c.module.toLowerCase()}` }), ...(tool ? [tool] : []), body, make('div', { className: 'under' }, go)); box.focus({ preventScroll: true });
  }
  $('lookup').oninput = list; show(null); return { enter: what => show(ALL.some(c => c.id === what) ? what : null), leave: quiet, at: {} };
}
export { ALL, TOOL, parse };
