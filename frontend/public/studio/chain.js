// A row of chords you build: the pedalboard on Guitar and the sandbox on Piano share all of this.
import { make, pad, store, dial, stepper, save, palette } from './kit.js';
import { knob } from './gear.js';
import { clock } from './audio.js';
import { MOODS, ROOTS, idea, midi, label } from './theory.js';
export function chain({ id, first, sound, notes, program, draw, say }) {
  // rows of chords, which one is chosen, and the way back
  const s = { rows: [first], row: 0, at: 0, tempo: 90, key: 0, ...store.get(id) }, past = []; let halt = null, step = -1, ring;
  const api = { s, get row() { return s.rows[s.row]; }, get chosen() { return api.row[s.at]; }, get step() { return step; },
    change(f) { past.push(JSON.stringify([s.rows, s.row, s.at, s.key])); if (past.length > 60) past.shift(); f(s); s.row = Math.max(0, Math.min(s.row, s.rows.length - 1)); s.at = Math.max(0, Math.min(s.at, api.row.length - 1)); keep(); },
    stop, hear(c, extra) { sound(c, extra); } };
  const keep = () => { store.set(id, s); draw(); undo.disabled = !past.length; clear.disabled = !api.row.length; };
  function stop() { if (!halt) return; halt(); halt = null; ring?.(); step = -1; go.textContent = 'Play'; go.setAttribute('aria-pressed', false); draw(); }
  const go = pad('Play', () => { if (halt) return stop(); if (!api.row.length) return; let i = 0; go.textContent = 'Stop'; go.setAttribute('aria-pressed', true);
    halt = clock(() => s.tempo, (n, at) => { if (n % 4 === 0 && api.row.length) ring = sound(api.row[i % api.row.length], { delay: at, long: 240 / s.tempo * 0.96 }); if (n % 4 === 0) i++; }, n => { if (n % 4 === 0) { step = (n / 4) % (api.row.length || 1); draw(); } }); }, 'go'); go.setAttribute('aria-pressed', false);
  const shift = by => api.change(() => { s.key = (s.key + by + 12) % 12; s.rows = s.rows.map(r => r.map(c => ({ ...c, root: (c.root + by + 12) % 12 }))); key.show(); fits.show(); });
  const fits = palette(() => s.key, c => api.change(() => { api.row.push(c); s.at = api.row.length - 1; }), label), clear = pad('Clear', () => { stop(); api.change(() => { s.rows[s.row] = []; }); }); clear.disabled = !s.rows[s.row].length;
  const key = stepper('Key', () => ROOTS[s.key], shift);
  const speed = dial(knob({ label: 'Tempo', count: 23, value: () => Math.round((s.tempo - 50) / 5), read: () => s.tempo + ' beats a minute', change: v => { s.tempo = 50 + v * 5; speed.show(); store.set(id, s); } }), 'Tempo', () => String(s.tempo));
  const undo = pad('Undo', () => { const p = past.pop(); if (p) { [s.rows, s.row, s.at, s.key] = JSON.parse(p); key.show(); fits.show(); keep(); } }); undo.disabled = true;
  const file = pad('Save MIDI', async () => { if (!api.row.length) return; const ok = await save('chordyn.mid', midi(api.row.map(notes), s.tempo, program), 'audio/midi'); say(ok ? 'MIDI file saved' : 'The file was not saved'); file.textContent = ok ? 'Saved' : 'Not saved'; setTimeout(() => { file.textContent = 'Save MIDI'; }, 1800); });
  const moods = MOODS.map(m => pad(m, () => { stop(); api.change(() => { s.rows[s.row] = idea(m, s.key); s.at = 0; }); }, 'slim'));
  api.panel = make('div', { className: 'panel' }, go, key, speed, make('div', { className: 'side' }, file));
  api.top = make('div', { className: 'panel first1' }, fits, make('div', { className: 'side' }, undo, clear));
  api.moods = make('div', { className: 'moods' }, make('p', { textContent: 'Surprise me with something' }), make('div', {}, ...moods));
  api.start = () => { draw(); }; api.label = label; return api;
}
