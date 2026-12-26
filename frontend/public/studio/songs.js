// Song sheets: reading them, changing key, finding shapes. No screen code here.
import { SHAPES } from './shapes.js';

const SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = n => (BASE[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? 11 : 0)) % 12;
const FLAT_KEYS = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'];
const mod = n => ((n % 12) + 12) % 12;

// Moves a chord by semitones. Names follow the new key, so F has Bb and never A#.
export function shift(chord, by, key = '') {
  const names = FLAT_KEYS.includes(key) ? FLAT : SHARP;
  if (!by) return chord;
  return chord.replace(/^[A-G][#b]?|(?<=\/)[A-G][#b]?/g, n => names[mod(pitch(n) + by)]);
}
export const keyAfter = (key, by) => {
  if (!by) return key;
  const m = key.match(/^([A-G][#b]?)(m?)/), p = mod(pitch(m[1]) + by);
  // The usual name for each key: Db and Ab as major, C# and G# as minor.
  return (m[2] ? SHARP[p] : p === 1 || p === 8 ? FLAT[p] : SHARP[p]) + m[2];
};

// Reads the same text format Chordyn gets today: a line of [ch]C[/ch] tags above a line of words.
// Every chord ends up attached to the exact letter it stands over, so nothing can drift.
export function parse(text) {
  const out = [], lines = text.replace(/\r/g, '').split('\n');
  const isChords = l => l?.includes('[ch]'), isTab = l => !isChords(l) && /^\s*[A-Ga-g]?[#b]?\s*\|[-\d|hpbrsx~/\\ ()^.*]+/.test(l ?? '');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], head = line.trim().match(/^\[(?!ch\])([^\]]+)\]$/);
    if (head) out.push({ type: 'part', name: head[1] });
    else if (!line.trim()) out.push({ type: 'gap' });
    else if (isTab(line)) { const rows = [line]; while (isTab(lines[i + 1])) rows.push(lines[++i]); out.push({ type: 'tab', text: rows.join('\n') }); }
    else if (isChords(line)) {
      const chords = []; let col = 0;
      for (const bit of line.split(/(\[ch\].*?\[\/ch\])/)) { const m = bit.match(/^\[ch\](.*?)\[\/ch\]$/); if (m) { chords.push({ at: col, name: m[1].trim() }); col += m[1].length; } else col += bit.length; }
      const rest = line.replace(/\[ch\].*?\[\/ch\]/g, ' ').replace(/[|\-–/.:%*]/g, ' ').trim(), times = rest.match(/^\(?(x ?\d+|\d+ ?x)\)?$/i);
      if (rest && !times) { // words or remarks share the line with the chords: keep every one of them
        let text = '', at = []; for (const bit of line.split(/(\[ch\].*?\[\/ch\])/)) { const m = bit.match(/^\[ch\](.*?)\[\/ch\]$/); if (m) { if (at.at(-1)?.at === text.length) text += ' '; at.push({ at: text.length, name: m[1].trim() }); } else text += bit; }
        out.push({ type: 'line', words: attach(text, at) }); continue;
      }
      const next = lines[i + 1], words = next?.trim() && !isChords(next) && !isTab(next) && !/^\s*\[/.test(next) ? lines[++i] : null;
      if (words === null) out.push({ type: 'chords', chords: chords.map(c => c.name) });
      else out.push({ type: 'line', words: attach(words, chords) });
      if (times) { const p = out.at(-1), note = [{ chord: null, text: rest }]; if (p.type === 'line') p.words.push(note); else out[out.length - 1] = { type: 'line', words: [...p.chords.map(c => [{ chord: c, text: '' }]), note] }; }
    } else out.push({ type: 'line', words: attach(line, []) });
  }
  return out;
}
// Splits a lyric into words, each a list of { chord, text }. A line may only break between words.
function attach(text, chords) {
  const cut = [...chords], words = [];
  const end = Math.max(text.length, ...cut.map(c => c.at + 1));
  let word = [], piece = null;
  const flush = () => { if (word.length) words.push(word); word = []; piece = null; };
  for (let i = 0; i < end; i++) {
    const ch = text[i] ?? ' ', chord = cut.find(c => c.at === i);
    if (chord) { if (ch === ' ') { flush(); // over a space: belongs to the word that starts next, if it is right there
        if (text[i + 1] && text[i + 1] !== ' ' && !cut.some(c => c.at === i + 1)) { word.push(piece = { chord: chord.name, text: '' }); continue; }
        words.push([{ chord: chord.name, text: '' }]); continue; }
      word.push(piece = { chord: chord.name, text: '' }); }
    if (ch === ' ') flush();
    else { if (!piece) word.push(piece = { chord: null, text: '' }); piece.text += ch; }
  }
  flush();
  return words;
}
export const chordsIn = parts => [...new Set(parts.flatMap(p => p.type === 'line' ? p.words.flat().map(w => w.chord).filter(Boolean) : p.type === 'chords' ? p.chords : []))];

export const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], aug: [0, 4, 8], add9: [0, 4, 7, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], 11: [0, 4, 7, 10, 14, 17], m11: [0, 3, 7, 10, 14, 17], 13: [0, 4, 7, 10, 14, 21], '7#9': [0, 4, 7, 10, 15], '7b9': [0, 4, 7, 10, 13], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], '7sus4': [0, 5, 7, 10], 5: [0, 7] };
// Movable shapes, counted from the root fret: one on the low E string, one on the A string.
const ON_E = { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0], '7sus4': [0, 2, 0, 2, 0, 0], 5: [0, 2, 2, -1, -1, -1] };
const ON_A = { '': [-1, 0, 2, 2, 2, 0], m: [-1, 0, 2, 2, 1, 0], 7: [-1, 0, 2, 0, 2, 0], m7: [-1, 0, 2, 0, 1, 0], maj7: [-1, 0, 2, 1, 2, 0], sus2: [-1, 0, 2, 2, 0, 0], sus4: [-1, 0, 2, 2, 3, 0], '7sus4': [-1, 0, 2, 0, 3, 0], dim: [-1, 0, 1, 2, 1, -1], m7b5: [-1, 0, 1, 0, 1, -1], 5: [-1, 0, 2, 2, -1, -1] };

export function describe(chord) {
  const m = chord.match(/^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?/); if (!m) return null;
  const root = pitch(m[1]), kind = { maj: '', M: '', min: 'm', '-': 'm', '+': 'aug', '°': 'dim', sus: 'sus4', M7: 'maj7', min7: 'm7' }[m[2]] ?? m[2];
  const known = KINDS[kind], notes = (known ?? KINDS[/^m(?!aj)/.test(kind) ? 'm' : '']).map(i => mod(root + i));
  let frets = SHAPES[chord] ?? SHAPES[m[1] + kind + (m[3] ? '/' + m[3] : '')], plain = !known;
  if (!frets) {
    const k = ON_E[kind] || ON_A[kind] ? kind : /^m(?!aj)/.test(kind) ? 'm' : '';
    if (k !== kind || m[3]) plain = true; // honest: this is an easier version of the chord
    if (SHAPES[m[1] + k]) frets = SHAPES[m[1] + k];
    else {
      const e = mod(root - 4), a = mod(root - 9);
      const [shape, fret] = ON_E[k] && (e <= a || !ON_A[k]) ? [ON_E[k], e] : [ON_A[k], a];
      frets = shape.map(f => f < 0 ? -1 : f + fret);
    }
  }
  return { root, notes, frets, plain };
}
export const TUNING = [40, 45, 50, 55, 59, 64];

// Traditional songs, free for anyone to use, so the preview needs no licence.
const c = s => s.replace(/<([^>]+)>/g, '[ch]$1[/ch]');
export const SONGS = [
  { id: 'rising-sun', title: 'House of the Rising Sun', by: 'Traditional', key: 'Am', capo: 0, text: c(`[Intro]
<Am>  <C>  <D>  <F>
<Am>  <E>  <Am>  <E>

[Verse 1]
         <Am>   <C>        <D>       <F>
There is a house in New Orleans
     <Am>       <C>      <E>
They call the Rising Sun
          <Am>       <C>       <D>         <F>
And it's been the ruin of many a poor boy
    <Am>      <E>      <Am>    <E>
And God, I know I'm one

[Verse 2]
   <Am>     <C>    <D>     <F>
My mother was a tailor
    <Am>       <C>        <E>
She sewed my new blue jeans
   <Am>     <C>    <D>       <F>
My father was a gambling man
<Am>      <E>    <Am>    <E>
Down in New Orleans

[Verse 3]
        <Am>   <C>       <D>        <F>
Now the only thing a gambler needs
     <Am>       <C>        <E>
Is a suitcase and a trunk
        <Am>   <C>       <D>         <F>
And the only time he's satisfied
   <Am>       <E>       <Am>   <E>
Is when he's on a drunk

[Verse 4]
   <Am>     <C>          <D>       <F>
Oh mother, tell your children
    <Am>      <C>       <E>
Not to do what I have done
      <Am>       <C>    <D>       <F>
Spend your lives in sin and misery
       <Am>       <E>      <Am>   <E>
In the House of the Rising Sun

[Outro]
<Am>  <C>  <D>  <F>
<Am>  <E>  <Am>`) },
  { id: 'scarborough-fair', title: 'Scarborough Fair', by: 'Traditional', key: 'Em', capo: 0, text: c(`[Verse 1]
<Em>             <D>       <Em>
Are you going to Scarborough Fair?
<G>        <Em>    <A>          <Em>
Parsley, sage, rosemary and thyme
         <G>                   <D>
Remember me to one who lives there
<Em>          <D>                   <Em>
She once was a true love of mine

[Verse 2]
<Em>                 <D>      <Em>
Tell her to make me a cambric shirt
<G>        <Em>    <A>          <Em>
Parsley, sage, rosemary and thyme
        <G>                <D>
Without no seams nor needlework
<Em>             <D>                <Em>
Then she'll be a true love of mine

[Verse 3]
<Em>                 <D>       <Em>
Tell her to find me an acre of land
<G>        <Em>    <A>          <Em>
Parsley, sage, rosemary and thyme
        <G>                      <D>
Between the salt water and the sea strand
<Em>             <D>                <Em>
Then she'll be a true love of mine`) },
  { id: 'amazing-grace', title: 'Amazing Grace', by: 'John Newton, 1779', key: 'G', capo: 0, text: c(`[Verse 1]
  <G>            <G7>       <C>       <G>
Amazing grace, how sweet the sound
     <G>        <Em>        <D>  <D7>
That saved a wretch like me
  <G>         <G7>       <C>     <G>
I once was lost, but now am found
    <G>       <D7>      <G>
Was blind, but now I see

[Verse 2]
     <G>          <G7>           <C>        <G>
'Twas grace that taught my heart to fear
    <G>       <Em>        <D>   <D7>
And grace my fears relieved
    <G>        <G7>        <C>         <G>
How precious did that grace appear
    <G>      <D7>        <G>
The hour I first believed

[Verse 3]
        <G>      <G7>        <C>           <G>
Through many dangers, toils and snares
  <G>        <Em>       <D>   <D7>
I have already come
     <G>             <G7>           <C>       <G>
'Tis grace hath brought me safe thus far
    <G>          <D7>         <G>
And grace will lead me home`) },
  { id: 'auld-lang-syne', title: 'Auld Lang Syne', by: 'Robert Burns, 1788', key: 'F', capo: 0, text: c(`[Verse 1]
       <F>                <C7>
Should auld acquaintance be forgot
    <F>      <F7>         <Bb>
And never brought to mind?
       <F>                <C7>
Should auld acquaintance be forgot
    <Dm>  <Bb>  <C7>  <F>
And auld lang syne?

[Chorus]
    <F>              <C7>
For auld lang syne, my dear
    <F>              <Bb>
For auld lang syne
      <F>                 <C7>
We'll take a cup of kindness yet
    <Dm>  <Bb>  <C7>  <F>
For auld lang syne

[Verse 2]
    <F>                    <C7>
And there's a hand, my trusty friend
    <F>         <F7>        <Bb>
And gie's a hand o' thine
      <F>                      <C7>
We'll tak' a right good-willie waught
    <Dm>  <Bb>  <C7>  <F>
For auld lang syne`) },
];
