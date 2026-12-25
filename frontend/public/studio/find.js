// Songs from outside the app: the search, one song's sheet, and songs people paste in. No screen code here.
import { store } from './kit.js';
import { SONGS, KINDS, shift, keyAfter, parse, chordsIn } from './songs.js';

export const ONE_TAP = true; // false: search only free and saved songs, and offer the paste page for the rest
export const mine = () => store.get('mine') ?? [];
export const local = id => [...SONGS, ...mine()].find(s => s.id === id);
export const elsewhere = words => 'https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(words);

const SITE = 'https://tabs.ultimate-guitar.com/tab/';
export async function search(words, signal) {
  const res = await fetch('/api/chords/search?q=' + encodeURIComponent(words), { signal }), data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.message ?? res.status);
  return data.results.filter(r => r.tab_url.startsWith(SITE)).map(r => ({ id: 'song/' + r.tab_url.slice(SITE.length), title: clean(r.song_name), by: clean(r.artist_name), rating: r.rating, votes: r.votes }));
}
const got = new Map();
export async function load(id) {
  if (got.has(id)) return got.get(id);
  const res = await fetch('/api/chords/sheet?url=' + encodeURIComponent(SITE + id.slice(5))), data = await res.json();
  if (!res.ok || !data.success || !data.sheet.content) throw new Error(data.message ?? res.status);
  const song = fromSheet(id, data.sheet); got.set(id, song); return song;
}
export function fromSheet(id, sheet) {
  const text = clean(sheet.content), capo = fret(sheet.capo);
  return { id, title: clean(sheet.song_name), by: clean(sheet.artist_name), capo, text, key: written(sheet.tonality, capo, chordsIn(parse(text))) };
}
const fret = n => Math.min(11, Math.max(0, parseInt(n) || 0));
const SIGNS = { amp: '&', quot: '"', '#039': "'", '#39': "'", apos: "'", lt: '<', gt: '>', nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', ndash: '–', mdash: '—' };
const clean = s => String(s ?? '').replace(/&(#?\w+);/g, (all, n) => SIGNS[n] ?? all);

/* the key of the shapes on the page: with a capo the song sounds higher than they read */
const SCALE = { 0: '', 2: 'm', 4: 'm', 5: '', 7: '', 9: 'm' };
const root = c => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'].indexOf(shift(shift(c, 1), -1).match(/^[A-G][#b]?/)?.[0]);
const minor = c => /^[A-G][#b]?(m(?!aj)|-)/.test(c);
const fits = (home, chords) => chords.filter(c => SCALE[(root(c) - home + 12) % 12] === (minor(c) ? 'm' : '')).length;
const major = key => (root(key) + (minor(key) ? 3 : 0)) % 12;
export function guess(chords) {
  chords = chords.filter(c => root(c) >= 0); if (!chords.length) return 'C';
  const first = chords[0]; let best = 0, top = -1;
  for (let k = 0; k < 12; k++) { const n = fits(k, chords) + (root(first) === k && !minor(first) || minor(first) && major(first) === k ? 0.5 : 0); if (n > top) { top = n; best = k; } }
  return minor(first) && major(first) === best ? keyAfter('Am', (best - 0 + 12) % 12) : keyAfter('C', best);
}
function written(key, capo, chords) {
  if (!/^[A-G][#b]?m?$/.test(key ?? '')) return guess(chords);
  const under = keyAfter(key, -capo); // the site gives the key you hear for some songs and the key you play for others
  return fits(major(under), chords) > fits(major(key), chords) ? under : key;
}

/* pasted text: finds the lines of chords and marks them */
const TYPES = Object.keys(KINDS).sort((a, b) => b.length - a.length).map(k => k.replace(/[#]/g, '\\$&')).join('|');
const CHORD = new RegExp(`^[A-G][#b]?(?:${TYPES}|maj|min|M7?|min7|sus|dim|\\+|°)(?:(?:sus|add|maj|[#b])?\\d+)*(?:/[A-G][#b]?)?$`), MARK = /^(?:[|\-–/.:%*]+|\(?x\d+\)?|\(?\d+x\)?|N\.?C\.?)$/i;
export function tag(text) {
  if (text.includes('[ch]')) return text;
  return text.replace(/\r/g, '').replace(/\t/g, '    ').replace(/\u00a0/g, ' ').split('\n').map(l => {
    const bits = l.trim().split(/\s+/); if (!bits.some(b => CHORD.test(b)) || !bits.every(b => CHORD.test(b) || MARK.test(b))) return l;
    return l.replace(/\S+/g, b => CHORD.test(b) ? `[ch]${b}[/ch]` : b);
  }).join('\n');
}
// Returns null when the browser has no room or keeps nothing, so nobody loses their words without being told.
export function save({ id, title, by, text }) {
  text = tag(text); const capo = fret(text.match(/^\s*capo\D{0,12}(\d+)/im)?.[1]);
  const song = { id: id ?? 'mine/' + Date.now(), title: title.trim() || 'Untitled', by: by.trim(), capo, text, key: guess(chordsIn(parse(text))) };
  store.set('mine', [song, ...mine().filter(s => s.id !== song.id)]);
  return local(song.id)?.text === text ? song : null;
}
export const remove = id => store.set('mine', mine().filter(s => s.id !== id));
export const untag = text => text.replace(/\[\/?ch\]/g, '');
