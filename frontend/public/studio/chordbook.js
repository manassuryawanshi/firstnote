// Chord facts and names. No screen or sound code here, so it can be checked on its own.
export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
// Same thirteen types and moods as Chordyn's chord dictionary.
export const TYPES = [
  ['Major', '', [0, 4, 7], 'Happy, stable, resolved'],
  ['Minor', 'm', [0, 3, 7], 'Sad, serious, emotional'],
  ['Dim', 'dim', [0, 3, 6], 'Tense, unstable, dark'],
  ['Aug', 'aug', [0, 4, 8], 'Suspenseful, dreamy, floating'],
  ['Major 7', 'maj7', [0, 4, 7, 11], 'Lush, jazzy, romantic'],
  ['Minor 7', 'm7', [0, 3, 7, 10], 'Smooth, soulful, mellow'],
  ['Dom 7', '7', [0, 4, 7, 10], 'Bluesy, pulling, funky'],
  ['Sus 2', 'sus2', [0, 2, 7], 'Open, airy, modern'],
  ['Sus 4', 'sus4', [0, 5, 7], 'Tense, driving, heroic'],
  ['m7b5', 'm7b5', [0, 3, 6, 10], 'Mysterious, noir, pleading'],
  ['Major 9', 'maj9', [0, 4, 7, 11, 14], 'Ethereal, dreamy, sparkly'],
  ['Minor 9', 'm9', [0, 3, 7, 10, 14], 'Deep, cinematic, brooding'],
  ['Dom 9', '9', [0, 4, 7, 10, 14], 'Funky, bright, spicy'],
];
const mod = n => ((n % 12) + 12) % 12;
export const noteName = m => ROOTS[mod(m)];
const isMinor = type => TYPES[type][2].includes(3);

// Correct spelling: every chord tone keeps its own letter, so Bbm7 is Bb Db F Ab and never Bb C# F G#.
const LETTERS = 'CDEFGAB', PITCH = [0, 2, 4, 5, 7, 9, 11], DEGREE = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 10: 6, 11: 6, 14: 1 };
const spellFrom = (letter, root, type) => TYPES[type][2].map(i => {
  const l = (letter + DEGREE[i]) % 7, off = mod(root + i - PITCH[l] + 6) - 6;
  return LETTERS[l] + (off > 0 ? '#' : 'b').repeat(Math.abs(off));
});
// The root gets whichever name needs the fewest sharps and flats. `flat` settles a draw (F# or Gb).
export function spell(root, type, flat = false) {
  const weight = notes => notes.join('').replace(/[A-G]/g, '').length + (notes[0].endsWith(flat ? '#' : 'b') ? 0.5 : 0) + (/^[AD]#/.test(notes[0]) ? 2 : 0); // musicians say Bb and Eb
  return PITCH.map((p, l) => l).filter(l => Math.abs(mod(root - PITCH[l] + 6) - 6) <= 1)
    .map(l => spellFrom(l, root, type)).sort((a, b) => weight(a) - weight(b))[0];
}
export const chordName = (root, type, flat) => spell(root, type, flat)[0] + TYPES[type][1];

// The chosen chord and three that follow it well: I vi IV V, or i VI III VII.
export const family = (root, type) => isMinor(type)
  ? [[root, type], [mod(root + 8), 0], [mod(root + 3), 0], [mod(root + 10), 0]]
  : [[root, type], [mod(root + 9), 1], [mod(root + 5), 0], [mod(root + 7), 0]];

// MIDI notes for a chord between lo and hi: root around `mid`, a bass root below when it fits.
export function voice(root, type, lo, hi, mid) {
  const notes = TYPES[type][2].map(i => { let n = mid + root + i; while (n > hi) n -= 12; return n; });
  if (mid - 12 + root >= lo) notes.push(mid - 12 + root);
  return [...new Set(notes)].sort((a, b) => a - b);
}

// Names what is being held. The lowest note decides between chords that share the same notes.
export function detect(midis) {
  const low = Math.min(...midis), set = [...new Set(midis.map(mod))];
  if (set.length < 3) return null;
  for (const root of [mod(low), ...set.filter(n => n !== mod(low))]) {
    const type = TYPES.findIndex(t => t[2].length === set.length && t[2].every(i => set.includes(mod(root + i))));
    if (type >= 0) return { root, type };
  }
  return null;
}
