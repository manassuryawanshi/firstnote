// Shared parts of the hardware: pads, rows of choices, small keyboards and chord pictures.
import { fingers } from './ways.js';
export const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
export const store = { get: k => { try { return JSON.parse(localStorage.getItem('chordyn-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('chordyn-' + k, JSON.stringify(v)); } catch { /* private window: settings last until the page closes */ } } };
// A mouse acts at once. A finger acts when it lifts, and only if it stayed put: otherwise it was scrolling. The course's rhythm pad (.big) can't wait.
export function press(area, act, capture = false) {
  let at = null;
  area.addEventListener('pointerdown', e => { at = null; if (e.pointerType === 'mouse' || e.target.closest?.('.big')) act(e); else at = [e.clientX, e.clientY]; }, capture);
  area.addEventListener('pointerup', e => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) < 10) act(e); at = null; }, capture);
  area.addEventListener('pointercancel', () => { at = null; }, capture);
}
export const again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };
export const pad = (text, press, cls = '') => make('button', { type: 'button', className: 'pad ' + cls, textContent: text, onclick: e => press(e.currentTarget) });
export const readout = label => { const v = document.createTextNode(''); return { v, e: make('div', { className: 'read' }, make('small', { textContent: label }), v) }; };
// A knob with its name and value beside it.
export const dial = (knob, label, value) => { const out = make('strong'), e = make('div', { className: 'dial' }, knob, make('span', {}, out, ' ' + label)); e.show = () => { out.textContent = value(); knob.show(); }; e.show(); return e; };
// Pads of which one stays pressed.
export function choice(label, items, value, change) {
  const pads = items.map((t, i) => pad(t, () => { change(i); e.show(); })), e = make('div', { className: 'choice', role: 'group', ariaLabel: label }, ...pads);
  e.show = () => pads.forEach((p, i) => p.setAttribute('aria-pressed', i === value())); e.show(); return e;
}
// A small keyboard that lights up. `press` gets the note and returns something with stop(), or nothing.
const BLACK = [1, 3, 6, 8, 10];
// On a phone it shows two octaves, and notes outside it light the same key in the nearest octave.
export function keyboard(low, high, press, all = false) {
  if (!all && innerWidth <= 640 && high - low > 24) { low = Math.max(low, 48); high = low + 23; }
  const near = m => { while (m < low) m += 12; while (m > high) m -= 12; return m; };
  const black = m => BLACK.includes(m % 12), every = new Map(), box = make('div', { className: 'keys', role: 'group', ariaLabel: 'Piano keys' }); let whites = 0; for (let m = low; m <= high; m++) if (!black(m)) whites++;
  box.style.setProperty('--n', whites); let x = 0;
  for (let m = low; m <= high; m++) { const b = black(m), k = make('i', { className: b ? 'black' : '' }); k.style.setProperty('--x', x); k.dataset.m = m; if (!b) x++; every.set(m, k); box.append(k); }
  const down = new Map(), lift = id => { down.get(id)?.note?.stop?.(); down.delete(id); };
  const at = e => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.keys i'), m = k && box.contains(k) ? +k.dataset.m : null; if (down.get(e.pointerId)?.m === m) return; lift(e.pointerId); down.set(e.pointerId, { m, note: m === null ? null : (box.hit([m]), press(m)) }); };
  box.onpointerdown = e => { e.preventDefault(); at(e); }; box.onpointermove = e => { if (down.has(e.pointerId)) at(e); }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(n, e => lift(e.pointerId));
  box.hit = list => [...new Set(list.map(near))].forEach(m => again(every.get(m), 'hit'));
  box.mark = (list, roots = []) => { list = list.map(near); roots = roots.map(near); every.forEach((k, m) => { k.classList.toggle('on', list.includes(m)); k.classList.toggle('root', roots.includes(m)); }); };
  box.name = f => every.forEach((k, m) => { k.textContent = f(m) ?? ''; }); return box;
}
// A barre is one long finger, never a row of dots. `numbers` writes the finger on each dot.
export function fretboard(frets, numbers) {
  const { bar, on: hand } = fingers(frets), paint = 'fill="#ffd3e0" stroke="#ff3d78" stroke-width="2.5" style="filter:drop-shadow(0 0 5px #ff3d78)"', digit = (i, f) => numbers ? `<text class="n" x="${x(i)}" y="${y(f - low) + 13.2}" text-anchor="middle" fill="#5c0a26" stroke="none" font-size="9" font-weight="700">${hand[i]}</text>` : '';
  const on = frets.filter(f => f > 0), low = Math.max(...on, 0) <= 4 ? 1 : Math.min(...on), x = i => 14 + i * 16, y = f => 18 + f * 20; let s = '';
  for (let i = 0; i < 6; i++) s += `<path d="M${x(i)} 18V98" stroke="#6d726e" stroke-width="${2.2 - i * 0.25}"/>`;
  for (let f = 0; f < 5; f++) s += `<path d="M14 ${y(f)}H94" stroke="${f || low > 1 ? '#3c403d' : '#e6e9e4'}" stroke-width="${f || low > 1 ? 1.5 : 4}"/>`;
  if (bar) s += `<rect x="${x(bar.from) - 6.5}" y="${y(bar.fret - low) + 3.5}" width="${(bar.to - bar.from) * 16 + 13}" height="13" rx="6.5" ${paint}/>${digit(bar.from, bar.fret)}`;
  frets.forEach((f, i) => { if (bar && f === bar.fret) return; s += f > 0 ? `<circle cx="${x(i)}" cy="${y(f - low) + 10}" r="6.5" ${paint}/>${digit(i, f)}` : f === 0 ? `<circle cx="${x(i)}" cy="8" r="4" stroke="#a5aaa6" stroke-width="1.5"/>` : `<path d="M${x(i) - 3.5} 4.5l7 7m0-7l-7 7" stroke="#a5aaa6" stroke-width="1.5"/>`; });
  if (low > 1) s += `<text x="0" y="33" text-anchor="middle" fill="#a5aaa6" stroke="none" font-size="13">${low}</text>`;
  return `<svg class="fret" viewBox="-6 0 108 104" role="img" aria-label="Guitar frets, low string first: ${frets.map(f => f < 0 ? 'not played' : f).join(', ')}${bar ? `. Barre: one finger across fret ${bar.fret}` : ''}">${s}</svg>`;
}
export async function save(filename, bytes, type) {
  const data = new Blob([bytes], { type });
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) return false; try { await d.save({ filename, data }); return true; } catch { return false; } }
  const a = make('a', { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
}

// One octave of real keys to pick a note, and a list to pick what to build on it. Picking never makes a sound.
export function notes(value, change, root = i => 'C C# D Eb E F F# G Ab A Bb B'.split(' ')[i]) {
  let x = 0; const keys = Array.from({ length: 12 }, (_, i) => { const b = BLACK.includes(i), k = make('button', { type: 'button', className: 'soft' + (b ? ' black' : ''), onclick: () => { change(i); e.show(); } }, make('span', { textContent: root(i) })); k.style.setProperty('--x', x); if (!b) x++; return k; });
  const e = make('div', { className: 'octave', role: 'group', ariaLabel: 'Note' }, ...keys); e.show = () => keys.forEach((k, i) => k.setAttribute('aria-pressed', i === value())); e.show(); return e;
}
export function list(label, items, value, change) { // items: [name, group]
  let group = null; const rows = [], kids = items.flatMap(([name, g], i) => { const b = make('button', { type: 'button', className: 'soft', textContent: name, onclick: () => { change(i); e.show(); } }); rows.push(b); const out = g && g !== group ? [make('p', { textContent: g }), b] : [b]; group = g; return out; });
  const e = make('div', { className: 'list', role: 'group', ariaLabel: label }, ...kids); e.show = () => { rows.forEach((b, i) => b.setAttribute('aria-pressed', i === value())); }; e.show(); return e;
}
// A menu that opens the phone's or computer's own list.
export function menu(label, items, value, change) {
  const s = make('select', { ariaLabel: label, onchange: () => { change(s.selectedIndex); e.show(); } }, ...items.map(t => make('option', { textContent: t }))), e = make('label', { className: 'menu' }, make('small', { textContent: label }), s); e.show = () => { s.selectedIndex = value(); }; e.show(); return e;
}
export function flip(label, value, change) { const b = make('button', { type: 'button', className: 'flip soft', onclick: () => { change(!value()); b.show(); } }, make('i'), label); b.setAttribute('role', 'switch'); b.show = () => b.setAttribute('aria-checked', !!value()); b.show(); return b; }
// Two small keys around a value: one step down, one step up.
export function stepper(label, read, step) { const out = make('strong'), key = (t, d, n) => Object.assign(pad(t, () => { step(d); e.show(); }), { ariaLabel: `${label} ${n}` }), e = make('div', { className: 'stepper', role: 'group', ariaLabel: label }, key('−', -1, 'down'), make('span', {}, out, make('small', { textContent: label })), key('+', 1, 'up')); e.show = () => { out.textContent = read(); }; e.show(); return e; }

// A chord drawn as a guitarist reads it: strings upright, thickest on the left, with the finger for each dot.
export function shape(w, open, say) {
  const on = w.frets.filter(f => f > 0), low = Math.max(...on, 0) <= 4 ? 1 : Math.min(...on), X = i => 44 + i * 40, Y = f => 46 + f * 50, rows = Math.max(4, Math.max(...on, 0) - low + 1); let s = `<rect x="38" y="46" width="212" height="${rows * 50}" rx="3" fill="#1b1310" stroke="none"/>`;
  for (let f = 0; f <= rows; f++) s += `<path d="M38 ${Y(f)}H250" stroke="${f || low > 1 ? '#727873' : '#e8ebe6'}" stroke-width="${f || low > 1 ? 3 : 8}"/>`;
  for (let i = 0; i < 6; i++) s += `<path class="str" data-s="${i}" d="M${X(i)} 46V${Y(rows)}" stroke="${w.frets[i] < 0 ? '#4a4f4c' : '#c8cdc8'}" stroke-width="${4.4 - i * 0.55}"/>`;
  if (w.bar) s += `<path class="bar" d="M${X(w.bar.from)} ${Y(w.bar.fret - low) + 25}H${X(w.bar.to)}"/>`;
  w.frets.forEach((f, i) => { if (f > 0) s += `<g class="dot" data-s="${i}"><circle cx="${X(i)}" cy="${Y(f - low) + 25}" r="16.5"/><text x="${X(i)}" y="${Y(f - low) + 32}">${w.on[i]}</text></g>`; else s += f === 0 ? `<circle cx="${X(i)}" cy="22" r="9" stroke="#e8ebe6" stroke-width="2.5"/>` : `<path d="M${X(i) - 7} 15l14 14m0-14l-14 14" stroke="#8c928e" stroke-width="2.5"/>`; });
  if (low > 1) s += `<text class="at" x="2" y="${Y(0) + 32}">${low}</text>`;
  return `<svg class="shape" viewBox="-2 0 292 ${Y(rows) + 6}" role="img" aria-label="${say}">${s}</svg>`;
}

// Three short steps that say what to do here.
export const how = (...steps) => `<ol class="how">${steps.map(s => `<li>${s}</li>`).join('')}</ol>`;
// Beats a minute from the moments of the taps, or nothing until there are enough of them.
export const tempo = taps => { if (taps.length < 4) return null; const n = Math.round(60000 * (taps.length - 1) / (taps.at(-1) - taps[0])); return n >= 30 && n <= 300 ? n : null; };
// A row of the seven chords of a key. One tap adds a chord, so nobody has to know which ones fit.
export const palette = (key, add, name) => { const e = make('div', { className: 'palette', role: 'group', ariaLabel: 'Add a chord' }); e.show = () => e.replaceChildren(make('span', { textContent: 'Add a chord' }), ...[[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm'], [11, 'dim']].map(([by, kind]) => { const c = { root: (key() + by) % 12, kind }; return Object.assign(pad(name(c), () => add(c)), { ariaLabel: `Add ${name(c)}` }); })); e.show(); return e; };
