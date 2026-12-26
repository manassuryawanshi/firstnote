import { pace } from './pace.js';
import { look, wish } from './look.js';
import assert from 'node:assert/strict';
import { parse, shift, keyAfter, describe, chordsIn, SONGS, TUNING } from './songs.js';
const plain = p => p.words.map(w => w.map(s => (s.chord ? `<${s.chord}>` : '') + s.text).join('')).join(' ');
const [l] = parse('  [ch]G[/ch]      [ch]C[/ch]\nAmazing grace');
assert.equal(plain(l), 'Am<G>azing g<C>race');
assert.equal(plain(parse('[ch]Am[/ch]   [ch]C[/ch]\nhello world')[0]), '<Am>hello <C>world', 'a chord over the space goes with the next word');
assert.equal(plain(parse('[ch]C[/ch]          [ch]G[/ch]\nhey you')[0]), '<C>hey you <G>', 'chords after the words are kept');
assert.deepEqual(parse('[Intro]\n[ch]C[/ch] [ch]G[/ch]\n\n[Verse]\nno chords here').map(p => p.type), ['part', 'chords', 'gap', 'part', 'line']);
assert.equal(parse('e|--0--1-|\nB|--1--1-|')[0].type, 'tab');
assert.equal(shift('D/F#', 2), 'E/G#'); assert.equal(shift('Am7', 1, 'Bbm'), 'Bbm7'); assert.equal(shift('E', 1, 'F'), 'F'); assert.equal(shift('F', 5, 'F'), 'Bb');
assert.equal(keyAfter('C', 1), 'Db'); assert.equal(keyAfter('Am', 4), 'C#m'); assert.equal(keyAfter('Am', -12), 'Am');
// Every shape we draw must only sound notes that belong to the chord it claims to be.
for (const r of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']) for (const k of ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', 'dim', 'm7b5', '7sus4']) {
  const d = describe(r + k); assert(!d.plain, r + k);
  const heard = d.frets.flatMap((f, s) => f < 0 ? [] : [(TUNING[s] + f) % 12]);
  assert(heard.every(n => d.notes.includes(n)), `${r + k} has a wrong note: ${d.frets}`); assert(heard.includes(d.root), r + k);
}
assert(describe('Cmaj13').plain);
// Nothing is lost when a sheet is read.
for (const s of SONGS) { const tags = s.text.match(/\[ch\]/g).length, got = parse(s.text).flatMap(p => p.type === 'line' ? p.words.flat().filter(w => w.chord) : p.chords ?? []).length; assert.equal(got, tags, s.id); assert(chordsIn(parse(s.text)).length); }
// The tuner: plucked strings with strong overtones, a weak first tone and noise, in every tuning.
import { pitch, cents, nearest } from './tuner.js';
import { TYPES, SCALES, names as spell, voice, after, idea, MOODS, midi, label } from './theory.js';
const RATE = 48000; let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
const tuned = (m, off, parts) => { const hz = 440 * 2 ** ((m - 69) / 12 + off / 1200); return Float32Array.from({ length: 4096 }, (_, i) => 0.08 * parts.reduce((s, a, h) => s + a * Math.sin(2 * Math.PI * hz * (h + 1) * i / RATE + h), 0) + rnd() * 0.008); };
for (const m of [38, 40, 43, 45, 50, 55, 57, 59, 62, 64]) for (const off of [-40, -6, 0, 3, 30]) for (const parts of [[1, 0.6, 0.4, 0.2], [0.35, 1, 0.7, 0.3], [1]]) { const got = cents(pitch(tuned(m, off, parts), RATE), m); assert(Math.abs(got - off) < 2, `note ${m} off by ${off} heard as ${got}`); }
assert.equal(pitch(Float32Array.from({ length: 4096 }, () => rnd() * 0.2), RATE), null, 'noise is not a note'); assert.equal(pitch(new Float32Array(4096), RATE), null);
assert.equal(nearest(112, TUNING), 1);
// Names, scales and voicings
assert.equal(spell(1, SCALES[0][1]).join(' '), 'Db Eb F Gb Ab Bb C'); assert.equal(spell(4, SCALES[0][1]).join(' '), 'E F# G# A B C# D#'); assert.equal(spell(9, SCALES[1][1]).join(' '), 'A B C D E F G');
for (let root = 0; root < 12; root++) { for (const [, st] of SCALES) assert.equal(new Set(spell(root, st)).size, st.length); for (const [, kind] of TYPES) { const v = voice({ root, kind }); assert(v[0] >= 43 && v.at(-1) <= 90); assert.equal(v[1] % 12, root); assert(describe(label({ root, kind }))); } }
assert.deepEqual(after({ root: 0, kind: '' }).near.map(label), ['Dm', 'Em', 'F', 'G', 'Am']); assert.deepEqual(idea('Sad', 9, 0).map(label), ['Am', 'F', 'C', 'G']); for (const m of MOODS) for (const p of [0, 1, 2]) assert.equal(idea(m, 3, p).length, 4);
{ const f = midi([[60, 64, 67], [57, 60, 64]], 120, 25), text = String.fromCharCode(...f); assert.equal(text.slice(0, 4), 'MThd'); assert.equal(text.slice(14, 18), 'MTrk'); assert.equal(f.length - 22, f[18] * 2 ** 24 + f[19] * 65536 + f[20] * 256 + f[21]); assert.deepEqual([...f.slice(-3)], [255, 47, 0]); assert.equal([...f].filter((b, i) => b === 144 && f[i - 1] === 0).length, 6); }
// Every chapter reads, and every chord the course plays is one we know.
import COURSE from './course.js'; import { GENRES, BORROWED } from './facts.js'; import { KINDS } from './songs.js';
assert.equal(COURSE.flatMap(m => m.chapters).length, 27); for (const c of COURSE.flatMap(m => m.chapters)) assert(c.html.length > 200 && !/class=|<div|<script/.test(c.html), c.id);
for (const n of [...GENRES.flatMap(g => g.chords.map(c => c[0])), ...BORROWED.flatMap(b => [...b.plain, ...b.changed])]) assert(KINDS[n.replace(/^[A-G][#b]?/, '')], n);
// Ways to play: every shape sounds only the chord, starts on its root, and needs four fingers or fewer.
import { shapes, ways, fingers } from './ways.js'; import { BOOK, ROOTS } from './theory.js'; import { TUNINGS } from './tunings.js';
for (let root = 0; root < 12; root++) for (const [, kind] of BOOK) { const d = describe(ROOTS[root] + kind), own = KINDS[kind].map(x => (root + x) % 12), list = shapes(TUNING, root, kind, d.plain ? null : d.frets); assert(list.length >= 1, ROOTS[root] + kind);
  for (const w of list) { const heard = w.frets.flatMap((f, s) => f < 0 ? [] : [(TUNING[s] + f) % 12]); assert(heard.every(n => own.includes(n)), `${ROOTS[root]}${kind} ${w.frets}`); assert(w.used <= 4, `${ROOTS[root]}${kind} ${w.frets} needs ${w.used} fingers`); assert(w.high - Math.max(1, w.low) <= 4, `${ROOTS[root]}${kind} ${w.frets} is too wide`); }
  for (const [n, open] of TUNINGS) for (const w of ways(open, root, KINDS[kind])) { const heard = w.frets.flatMap((f, s) => f < 0 ? [] : [(open[s] + f) % 12]); assert(heard.every(x => own.includes(x)) && heard[0] === root, n); } }
assert.deepEqual(fingers([1, 3, 3, 2, 1, 1]).on, [1, 3, 4, 2, 1, 1]); assert.deepEqual(fingers([3, 2, 0, 0, 0, 3]).on, [2, 1, 0, 0, 0, 3]); assert.deepEqual(fingers([-1, 3, 2, 0, 1, 0]).on, [0, 3, 2, 0, 1, 0]);
// The sandbox: ways through the board, cables that would make a loop, and taking a chord out of the middle.
globalThis.window ??= globalThis; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.addEventListener ??= () => {};
const { board } = await import('./board.js');
{ const all = [[1, null], [2, 1], [3, 2], [4, 2], [5, 4]].map(([id, from]) => ({ id, from, x: id * 190, y: 0 })); const ids = l => l.map(n => n.id).join('');
  assert.equal(ids(board.way(all, 5)), '1245'); assert.equal(ids(board.longest(all)), '1245'); assert.equal(board.join(all, 5, 1), false); assert.equal(board.join(all, 3, 3), false); assert.equal(board.join(all, 3, 4), true); assert.equal(ids(board.way(all, 5)), '12345'); assert.equal(ids(board.way(board.remove(all, 3), 5)), '1245'); const p = board.spot(all, 2); assert(all.every(n => Math.hypot(n.x - p.x, n.y - p.y) >= 110)); }
console.log('ok');
// Songs from the search and pasted songs: nothing is lost, and the key of the shapes is found with or without a capo.
globalThis.localStorage ??= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const { tag, fromSheet, guess, save, untag, local: saved } = await import('./find.js');
const one = t => plain(parse(t)[0]);
assert.equal(one('[ch]G[/ch]  [ch]C[/ch]  x2'), '<G> <C> x2'); assert.equal(one('[ch]G[/ch]   [ch]C[/ch]  x2\nhey  you'), '<G>hey <C>you x2'); assert.equal(one('[ch]G[/ch]Hello [ch]C[/ch]world'), '<G>Hello <C>world'); assert.equal(one('Riff: [ch]G[/ch] [ch]C[/ch]'), 'Riff: <G> <C>');
assert.deepEqual(parse('| [ch]G[/ch] | [ch]C[/ch] |')[0], { type: 'chords', chords: ['G', 'C'] });
assert.equal(tag('G   F#m7b5/E  | Asus2 N.C.\nA big day'), '[ch]G[/ch]   [ch]F#m7b5/E[/ch]  | [ch]Asus2[/ch] N.C.\nA big day'); assert.equal(tag('Bad Cab\nAdd'), 'Bad Cab\nAdd'); assert.equal(tag('Dmin Em7 Cadd9 Bbmaj7 Dsus4 E7#9 C+').match(/\[ch\]/g).length, 7);
assert.equal(guess(['Am', 'F', 'C', 'G']), 'Am'); assert.equal(guess(['D', 'A', 'Bm', 'G']), 'D'); assert.equal(guess([]), 'C'); assert.equal(guess(['N.C.']), 'C');
const sheet = { song_name: 'A &amp; B', artist_name: 'X', content: '[ch]Em[/ch] [ch]G[/ch] [ch]D[/ch]\nit&#039;s', capo: 2 };
for (const tonality of ['Em', 'F#m', 'nonsense', null]) assert.equal(fromSheet('song/x', { ...sheet, tonality }).key, 'Em', tonality); assert.equal(fromSheet('song/x', sheet).title, 'A & B'); assert(fromSheet('song/x', sheet).text.endsWith("it's"));
// The search on Home: chords, scales, tools and chapters.
{ const L = [{ id: 'x1', title: 'Find the beat', module: 'Rhythm', topics: ['Tempo'], html: '<p>Clap a syncopated line.</p>', part: 1 }], first = t => look(t, L).top[0]?.id;
  for (const [t, id] of [['Am', 'piano/chord-9-m'], ['c#m7', 'piano/chord-1-m7'], ['F sharp minor chord', 'piano/chord-6-m'], ['B flat major 7', 'piano/chord-10-maj7'], ['Bb', 'piano/chord-10-'], ['CM7', 'piano/chord-0-maj7'], ['a minor scale', 'piano/scale-9-1'], ['E blues', 'piano/scale-4-4'], ['tuner', 'guitar/tuner'], ['rhythm', 'learn/x1'], ['tempo', 'learn/x1']]) assert.equal(first(t), id, t);
  for (const t of ['Let it be', 'Amazing grace', 'blackbird', 'Demons', 'Easy on me', '', '   ']) assert.equal(first(t), undefined, t); assert.equal(look('syncopated', L).end[0].id, 'learn/x1');
  assert.deepEqual(wish('chord-9-m'), { root: 9, kind: 'm' }); assert.deepEqual(wish('scale-4-4'), { root: 4, scale: 4 }); assert.equal(wish('chord-9-zz'), null); assert.equal(wish('m11-c1'), null); }
// Dots of the light: a slow device loses some, a phone that saves battery and one that was only busy loading keep them all.
{ const run = (n, dt) => { let s = 1; const f = pace(0.5, x => { s = x; }); for (let i = 0; i < n; i++) f(typeof dt === 'function' ? dt(s, i) : dt); return s; };
  assert.equal(run(900, 0.0166), 1); assert.equal(run(900, 0.0333), 1); assert.equal(run(900, s => 0.06 * s * s), 0.5625); assert.equal(run(900, (s, i) => i < 60 ? 0.08 : 0.0166), 1); }
{ const text = 'Capo: 3rd fret\n\nG    C\nmy own', s = save({ title: ' Mine ', by: '', text }); assert.equal(s.capo, 3); assert.equal(s.key, 'G'); assert.equal(untag(saved(s.id).text), text); }
