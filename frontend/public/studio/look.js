// What the search on Home finds inside the app: chords, scales, tools and chapters. No screen code here.
import { ROOTS, SCALES, BOOK } from './theory.js';

const KIND = { '': '', major: '', maj: '', minor: 'm', min: 'm', m: 'm', 7: '7', dom7: '7', dominant7: '7', maj7: 'maj7', major7: 'maj7', m7: 'm7', min7: 'm7', minor7: 'm7', sus: 'sus4', sus2: 'sus2', sus4: 'sus4', add9: 'add9', dim: 'dim', diminished: 'dim', m7b5: 'm7b5', halfdim: 'm7b5', halfdiminished: 'm7b5', aug: 'aug', augmented: 'aug', '+': 'aug', maj9: 'maj9', major9: 'maj9', m9: 'm9', min9: 'm9', minor9: 'm9', 9: '9', m11: 'm11', min11: 'm11', minor11: 'm11', 13: '13' };
const TOOLS = [['Tuner', 'tune tuning my guitar strings', 'guitar/tuner'], ['Guitar chords', 'shapes fingers ways barre', 'guitar/chords'], ['Scales on the neck', 'guitar solo fretboard notes', 'guitar/scales'], ['Chord pedals', 'pedalboard guitar progression', 'guitar/pedals'], ['Piano chords', 'keys keyboard inversions', 'piano/chords'], ['Piano scales', 'keys keyboard', 'piano/scales'], ['Sandbox', 'chord progression builder write a song midi', 'piano/sandbox'], ['Ear trainer', 'ear training intervals', 'learn/m11-c1']];
const COLOR = { piano: 'green', guitar: 'pink', learn: 'blue' }, NAME = { piano: 'Piano', guitar: 'Guitar', learn: 'Course' };
const row = (title, to, by) => { const page = to.split('/')[0]; return { title, id: to, by: by ?? NAME[page], color: COLOR[page] }; };
const mod = n => (n + 12) % 12, plain = s => s.toLowerCase().replace(/[^a-z0-9#+ ]+/g, ' ').trim();
// Every word that was typed has to begin a word of the text.
const begins = (typed, text) => typed.split(' ').every(w => (' ' + text).includes(' ' + w));

function named(typed) {
  const m = typed.trim().match(/^([a-gA-G])\s*(#|♯|♭|b(?!l)|sharp\b|flat\b)?\s*(.*)$/); if (!m) return null;
  const root = mod([9, 11, 0, 2, 4, 5, 7]['ABCDEFG'.indexOf(m[1].toUpperCase())] + (!m[2] ? 0 : /[#♯s]/.test(m[2]) ? 1 : -1)), rest = m[3].replace(/^M(?=\d|$)/, 'maj').toLowerCase().replace(/\b(chords?|on|for|the|piano|guitar)\b/g, ' ').trim();
  if (/\bscales?$/.test(rest)) { const n = rest.replace(/\s*scales?$/, ''), i = SCALES.findIndex(([s]) => n ? s.toLowerCase().startsWith(n) : true); return i < 0 ? null : { root, scale: i }; }
  const scale = SCALES.findIndex(([s]) => s.toLowerCase() === rest); const kind = KIND[rest.replace(/\s+/g, '')];
  return kind !== undefined ? { root, kind } : scale >= 0 ? { root, scale } : null;
}
// `top` stands above the songs, `end` below them. A chapter is { id, title, module, topics, html, part }.
export function look(typed, chapters) {
  const words = plain(typed), c = named(typed), top = []; if (!words) return { top, end: [] };
  if (c?.kind !== undefined) { const n = ROOTS[c.root] + c.kind + ' chord', to = `chord-${c.root}-${c.kind}`; top.push(row(n, 'piano/' + to), row(n, 'guitar/' + to)); }
  else if (c) { const n = `${ROOTS[c.root]} ${SCALES[c.scale][0].toLowerCase()} scale`, to = `scale-${c.root}-${c.scale}`; top.push(row(n, 'piano/' + to), row(n, 'guitar/' + to)); }
  if (words.length < 3) return { top, end: [] };
  const lesson = x => row(x.title, 'learn/' + x.id, `Course, level ${x.part + 1}`), strong = chapters.filter(x => begins(words, plain([x.title, x.module, ...x.topics].join(' ')))).sort((a, b) => begins(words, plain(b.title)) - begins(words, plain(a.title)));
  top.push(...TOOLS.filter(([t, more]) => begins(words, plain(t + ' ' + more))).slice(0, 2).map(([t, , to]) => row(t, to)), ...strong.slice(0, 3).map(lesson));
  return { top, end: strong.length || words.length < 4 ? [] : chapters.filter(x => (' ' + plain(x.html.replace(/<[^>]*>/g, ' '))).includes(' ' + words)).slice(0, 2).map(lesson) };
}
// Reads the end of an address that `look` made.
export const wish = what => { const m = what?.match(/^(chord|scale)-(\d+)-(\w*)$/); if (!m) return null; const root = m[2] % 12; return m[1] === 'chord' ? BOOK.some(b => b[1] === m[3]) ? { root, kind: m[3] } : null : SCALES[m[3]] ? { root, scale: +m[3] } : null; };
