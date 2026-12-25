// Notes, chords, scales and the shapes of songs. No screen or sound code.
import { KINDS } from './songs.js';
const mod = n => ((n % 12) + 12) % 12;
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const TYPES = [['Major', ''], ['Minor', 'm'], ['Major 7', 'maj7'], ['Minor 7', 'm7'], ['Dominant 7', '7'], ['Sus 2', 'sus2'], ['Sus 4', 'sus4'], ['Add 9', 'add9'], ['Diminished', 'dim'], ['Half dim', 'm7b5'], ['Augmented', 'aug'], ['Major 9', 'maj9'], ['Minor 9', 'm9'], ['Dominant 9', '9'], ['Minor 11', 'm11'], ['Dominant 13', '13']];
// The same list in the order a beginner meets them.
export const GROUPS = { '': 'Start here', m: 'Start here', 7: 'Sevenths', maj7: 'Sevenths', m7: 'Sevenths', sus2: 'Open and waiting', sus4: 'Open and waiting', add9: 'Open and waiting', dim: 'Tense', m7b5: 'Tense', aug: 'Tense', maj9: 'Rich', m9: 'Rich', 9: 'Rich', m11: 'Rich', 13: 'Rich' };
export const SCALES = [['Major', [0, 2, 4, 5, 7, 9, 11]], ['Minor', [0, 2, 3, 5, 7, 8, 10]], ['Major pentatonic', [0, 2, 4, 7, 9]], ['Minor pentatonic', [0, 3, 5, 7, 10]], ['Blues', [0, 3, 5, 6, 7, 10]], ['Harmonic minor', [0, 2, 3, 5, 7, 8, 11]], ['Dorian', [0, 2, 3, 5, 7, 9, 10]], ['Phrygian', [0, 1, 3, 5, 7, 8, 10]], ['Lydian', [0, 2, 4, 6, 7, 9, 11]], ['Mixolydian', [0, 2, 4, 5, 7, 9, 10]], ['Locrian', [0, 1, 3, 5, 6, 8, 10]]];
// Seven-note scales use every letter once; shorter sets follow the flats or sharps of their key.
export function names(root, steps) {
  const letters = 'CDEFGAB', natural = [0, 2, 4, 5, 7, 9, 11], r = ROOTS[root];
  if (steps.length === 7) { const all = [r, SHARP[root], FLAT[root]].map(start => { const l0 = letters.indexOf(start[0]); return steps.map((s, i) => { const l = (l0 + i) % 7, off = mod(root + s - natural[l] + 6) - 6; return Math.abs(off) > 1 ? '###' : letters[l] + (off > 0 ? '#' : off < 0 ? 'b' : ''); }); }); return all.sort((a, b) => a.join('').length - b.join('').length)[0]; } // the spelling with the fewest sharps and flats
  const flat = r.length > 1 ? r[1] === 'b' : r === 'F' || (steps.includes(3) && ['C', 'D', 'F', 'G'].includes(r)) || steps.includes(10) && r !== 'E' && r !== 'B' && r !== 'A'; return steps.map(s => s ? (flat ? FLAT : SHARP)[mod(root + s)] : r);
}
export const steps = kind => KINDS[kind] ?? KINDS[''];
export const DISTANCE = ['Unison', 'Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone', 'Perfect 5th', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave'];

// Six moods, each with three ways to go, counted from the home chord.
const MOOD = { Happy: ['I IV V I', 'I VIm IV V', 'I V VIm IV'], Sad: ['Im bVI bIII bVII', 'Im IVm Vm Im', 'Im bVII bVI V'], Epic: ['Im bVI bIII bVII', 'Im bVII bVI bVII', 'Im Vm bVI bVII'], Romantic: ['I VIm IIm V', 'I IV I V', 'I IIIm IV V'], Dark: ['Im bII Im V', 'Im IVm Im V', 'Im bVI IVm V'], Dreamy: ['I IV IIm V', 'I IIIm VIm IV', 'I bIII bVI bII'] };
export const MOODS = Object.keys(MOOD);
const ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
export const numeral = n => { const m = n.match(/^(b?)([IV]+)(m?)$/); return { root: ROMAN[m[2]] - (m[1] ? 1 : 0), kind: m[3] }; };
export const idea = (mood, key, pick = Math.floor(Math.random() * 3)) => MOOD[mood][pick].split(' ').map(numeral).map(c => ({ root: mod(c.root + key), kind: c.kind }));
export const label = c => ROOTS[c.root] + c.kind;
// Chords that sit well after this one, and three that surprise.
export function after(c) {
  const minor = /^m(?!aj)/.test(c.kind) || c.kind === 'dim', home = minor ? c.root + 3 : c.root;
  const near = [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm']], far = [[5, 'm'], [10, ''], [8, '']];
  const out = l => l.map(([s, kind]) => ({ root: mod(home + s), kind })).filter(x => label(x) !== label(c)); return { near: out(near), far: out(far) };
}
// Notes for the piano: a low root, then the chord close to the middle of the keyboard.
export function voice(c, middle = 60) { const up = steps(c.kind).map(s => middle + c.root + s); while (up[0] > middle + 7) up.forEach((_, i) => { up[i] -= 12; }); return [up[0] - 12, ...up]; }

// A standard MIDI file: one track, every chord held for one bar.
export function midi(chords, tempo, program = 0) {
  const long = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; }, us = Math.round(6e7 / tempo), ev = [0, 255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 192, program];
  for (const notes of chords) { notes.forEach(n => ev.push(0, 144, n, 80)); notes.forEach((n, i) => ev.push(...long(i ? 0 : 1920), 128, n, 0)); }
  ev.push(0, 255, 47, 0); const n = ev.length; return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 480 >> 8, 480 & 255, 77, 84, 114, 107, n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255, ...ev]);
}
export const BOOK = ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', 'add9', 'dim', 'm7b5', 'aug', 'maj9', 'm9', '9', 'm11', '13'].map(k => [TYPES.find(t => t[1] === k)[0], k, GROUPS[k]]);
