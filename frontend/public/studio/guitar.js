// The Guitar page: a tuner that listens, the whole neck, and a pedalboard of chords.
import { $, make, pad, choice, again, store, notes, list, menu, shape } from './kit.js';
import { bell } from './click.js';
import { pluck, strum, wake } from './pluck.js';
import { describe } from './songs.js';
import { ROOTS, TYPES, SCALES, BOOK, steps, names, label, after } from './theory.js';
import { TUNINGS } from './tunings.js';
import { shapes, ways, level } from './ways.js';
import { INSIGHT } from './facts.js';
import { cents, nearest, listen } from './tuner.js';
export { TUNINGS };
import { chain } from './chain.js';

const hertz = m => 440 * 2 ** ((m - 69) / 12), SEMI = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], say = t => { $('say').textContent = t; };
const FRETS = 15;
export const chordSound = (c, { delay = 0 } = {}) => { wake(); strumAt(describe(label(c)).frets.flatMap((f, i) => f < 0 ? [] : [TUNINGS[0][1][i] + f]), delay); };
const strumAt = (list, delay = 0) => list.forEach((m, i) => pluck(m, 0.75, delay + i * 0.028));

/* what to light: the notes of a chord or scale, as [string, fret] with string 0 the lowest */
export function lights(tuning, root, set, from = null, one = false) {
  const lo = from ?? 0, hi = from === null ? FRETS : from === 0 ? 4 : from + 3, out = []; let rooted = !one;
  tuning.forEach((open, s) => { for (let f = lo; f <= hi; f++) { const step = ((open + f - root) % 12 + 12) % 12; if (!set.includes(step)) continue; if (!rooted && step !== 0) continue; rooted = true; out.push([s, f, step]); if (one) break; } }); return out;
}
/* the neck itself, low string at the bottom like in a tab */
export function neckOf(area, open, list, call) {
  const line = (cls, v, n) => { const e = make('i', { className: cls }); e.style.setProperty(v, n); return e; };
  area.replaceChildren(...Array.from({ length: FRETS + 1 }, (_, f) => line('fretline', '--f', f)), ...[3, 5, 7, 9, 12, 15].map(f => line('inlay' + (f === 12 ? ' double' : ''), '--f', f)), ...open.map((m, s) => line('wire', '--s', 5 - s)),
    ...list.map(([s, f, step]) => { const b = make('button', { type: 'button', className: 'light' + (step ? '' : ' root'), textContent: call(step), ariaLabel: `${call(step)}, string ${6 - s}, fret ${f}`, onclick: () => { wake(); pluck(open[s] + f, 0.8); again(b, 'hit'); } }); b.style.setProperty('--s', 5 - s); b.style.setProperty('--f', f); b.at = [s, f]; return b; }));
}
/* one stompbox: step on it to play, tap its name to change the chord */
export function stompbox(c, { press, edit, tools = [], lit = false, on = false }) {
  const face = make(edit ? 'button' : 'strong', { className: 'face', textContent: label(c) }), foot = pad('', () => press(), 'stomp'); foot.ariaLabel = `Play ${label(c)}`; if (edit) { face.type = 'button'; face.ariaLabel = `Change ${label(c)}`; face.setAttribute('aria-expanded', on); face.onclick = edit; }
  return make('div', { className: 'stompbox' + (lit ? ' lit' : '') + (on ? ' on' : '') }, make('b', { className: 'lamp' }), face, make('small', { textContent: TYPES.find(t => t[1] === c.kind)?.[0] ?? '' }), foot, tools.length ? make('div', { className: 'tools' }, ...tools) : null);
}

export function mount(page) {
  let tuning = store.get('tuning') ?? 0, stop = null, deaf = 0, done = new Set(), last = -1, calmly = 0, run = 0;
  const open = () => TUNINGS[tuning][1], standard = () => tuning === 0;
  page.style.setProperty('--c', 'var(--pink)');
  page.innerHTML = `<section id="p-tuner"><h1>Get in tune.</h1><p class="lead">Press Listen and play one string at a time. Bring the line to the middle.</p>
    <div class="unit"><div class="glass tuner"><div class="heard"><b id="note">E</b><p id="advice"></p></div><canvas id="trace" aria-hidden="true"></canvas></div><div class="panel"></div></div></section>
    <section id="p-ways"><h2>Every way to play a chord.</h2><p class="lead">Start with the easy one. Move on when your fingers are ready.</p><div class="trio"><div class="left"></div><div class="mid"><div class="unit"><div class="glass"></div><div class="panel"></div></div></div><div class="right"></div></div></section>
    <section id="p-neck"><h2>Solo over anything.</h2><p class="lead">Pick a key and a scale. Every light is a note that fits.</p><div class="unit"><div class="glass neckbox"><div class="neck"></div></div><div class="panel tall"></div></div></section>
    <section id="p-board"><h2>Step on a chord.</h2><p class="lead">Line up pedals and play them in order. Tap a name to change it.</p><div class="board"></div><div class="unit low editor" hidden></div><div class="unit low chain"></div></section>`;

  /* tuner: the pitch is a line that moves with your string */
  const tunePanel = page.querySelector('#p-tuner .panel'), advice = $('advice'), glass = page.querySelector('.tuner'), cv = $('trace'), pen = cv.getContext('2d');
  const strings = make('div', { className: 'six', role: 'group', ariaLabel: 'Strings' }), line = []; let level01 = 0, frame = 0;
  const showStrings = () => { done.clear(); strings.replaceChildren(...open().map((m, i) => { const b = pad(SEMI[m % 12], () => { wake(); pluck(m, 0.85); deaf = performance.now() + 2600; point(i, 0, false); advice.textContent = `${hertz(m).toFixed(1)} Hz. Match this sound.`; again(b, 'ring'); }); b.ariaLabel = `Hear string ${6 - i}, ${SEMI[m % 12]}`; return b; })); };
  function point(i, off, live) { $('note').textContent = SEMI[open()[i] % 12]; [...strings.children].forEach((b, j) => { b.classList.toggle('on', i === j); b.classList.toggle('shake', live && i === j); }); glass.classList.toggle('good', live && Math.abs(off) < 5); }
  function heard(hz, loud) {
    level01 = Math.max(loud, level01 * 0.8); const deafNow = performance.now() < deaf; let off = null;
    if (hz && !deafNow) { const i = nearest(hz, open()); off = cents(hz, open()[i]); if (i !== last) calmly = 0; last = i;
      if (Math.abs(off) > 350) off = null; else { point(i, off, true); const by = Math.round(Math.abs(off));
        if (Math.abs(off) < 5) { advice.textContent = 'In tune'; if (++calmly === 6 && !done.has(i)) { done.add(i); strings.children[i].classList.add('done'); bell(); say(`${SEMI[open()[i] % 12]} is in tune`); if (done.size === 6) advice.textContent = 'All six are in tune'; } } else { calmly = 0; advice.textContent = off < 0 ? `Tighten. ${by} cents low` : `Loosen. ${by} cents high`; } } }
    else { calmly = 0; strings.querySelector('.shake')?.classList.remove('shake'); }
    line.push(off); if (line.length > 90) line.shift(); if (!frame) frame = requestAnimationFrame(draw);
  }
  // High is up, low is down, and the lit lane in the middle is in tune. The newest moment is the bright point.
  function draw() {
    frame = 0; const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio, 2); if (!w) return; if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } pen.setTransform(r, 0, 0, r, 0, 0); pen.clearRect(0, 0, w, h);
    const mid = h / 2, y = c => mid - Math.sign(c) * Math.min(1, Math.sqrt(Math.abs(c) / 60)) * (mid - 16), end = w * 0.78, step = end / 90, now = line.at(-1), good = now != null && Math.abs(now) < 5, col = good ? '#14ff60' : '#ff2f6e', lane = mid - y(5);
    pen.fillStyle = good ? '#14ff6030' : '#ffffff0e'; pen.fillRect(0, mid - lane, w, lane * 2); pen.fillStyle = '#ffffff38'; pen.fillRect(0, mid - 0.5, w, 1);
    pen.font = '500 14px Instrument, sans-serif'; pen.fillStyle = '#a5aaa6'; pen.textAlign = 'right'; pen.fillText('Too high', w - 4, 18); pen.fillText('Too low', w - 4, h - 8); pen.fillStyle = good ? '#b8ffcf' : '#a5aaa6'; pen.fillText('In tune', w - 4, mid + 5);
    pen.lineWidth = 4; pen.lineCap = pen.lineJoin = 'round'; pen.shadowBlur = 18; let was = null;
    line.forEach((c, i) => { const x = end - (line.length - 1 - i) * step; if (c != null && was != null) { const ok = Math.abs(c) < 5; pen.strokeStyle = pen.shadowColor = ok ? '#14ff60' : '#ff2f6e'; pen.globalAlpha = 0.15 + 0.85 * i / line.length; pen.beginPath(); pen.moveTo(x - step, y(was)); pen.lineTo(x, y(c)); pen.stroke(); } was = c; }); pen.globalAlpha = 1;
    if (now != null) { pen.fillStyle = '#fff'; pen.shadowColor = col; pen.shadowBlur = 30; pen.beginPath(); pen.arc(end, y(now), 9, 0, 7); pen.fill(); } // no string yet: the line moves with whatever the microphone hears
    else { pen.strokeStyle = '#ffffff70'; pen.shadowBlur = 0; pen.lineWidth = 2; pen.beginPath(); for (let x = 0; x <= end; x += 4) { const p = x / end; pen.lineTo(x, mid + Math.sin(x * 0.11 + performance.now() / 90) * Math.sin(p * Math.PI) * Math.min(1, level01 * 6) * (mid - 24)); } pen.stroke(); } pen.shadowBlur = 0;
  }
  const ear = pad('Listen', async () => {
    if (stop) { stop(); stop = null; line.length = 0; level01 = 0; draw(); ear.textContent = 'Listen'; ear.setAttribute('aria-pressed', false); advice.textContent = 'Press Listen, or tap a string to hear it'; glass.classList.remove('good'); return; }
    advice.textContent = 'Allow the microphone to start'; try { const end = await listen(heard); if (page.hidden) return end(); stop = end; ear.textContent = 'Listening'; ear.setAttribute('aria-pressed', true); advice.textContent = 'Play a string'; }
    catch { advice.textContent = 'The microphone is off here. Tap a string and match it by ear.'; }
  }, 'go');
  const tunes = [0, 0].map(() => menu('Tuning', TUNINGS.map(t => t[0]), () => tuning, v => { tuning = v; store.set('tuning', v); showStrings(); tunes.forEach(d => d.show()); neck(); chord(); point(0, 0, false); }));
  showStrings(); point(0, 0, false); strings.children[0].classList.remove('on'); advice.textContent = 'Press Listen, or tap a string to hear it'; tunePanel.append(ear, strings, tunes[0]); addEventListener('resize', () => { if (!page.hidden) draw(); });

  /* ways to play one chord */
  const c = { root: 0, kind: '', ...store.get('ways') }, W = page.querySelector('#p-ways'), [left, mid, right] = ['.left', '.mid', '.right'].map(q => W.querySelector(q)); let all = [], at = 0;
  const kinds = () => BOOK.findIndex(b => b[1] === c.kind), roots = notes(() => c.root, i => { c.root = i; chord(); }), types = list('Type of chord', BOOK.map(b => [b[0], b[2]]), kinds, i => { c.kind = BOOK[i][1]; chord(); }); left.append(roots, types);
  const strip = make('div', { className: 'strip', role: 'group', ariaLabel: 'Ways to play it' }), midi = w => w.frets.flatMap((f, s) => f < 0 ? [] : [open()[s] + f]), board = mid.querySelector('.glass');
  const ring = (w, slow) => { wake(); clearTimeout(run); w.frets.forEach((f, s) => { if (f < 0) return; const n = w.frets.slice(0, s).filter(x => x >= 0).length, t = n * (slow ? 420 : 28); pluck(open()[s] + f, 0.78, t / 1000); setTimeout(() => board.querySelectorAll(`[data-s="${s}"]`).forEach(e => again(e, 'hit')), t); }); };
  mid.querySelector('.panel').append(pad('Strum', () => ring(all[at]), 'go'), pad('One string at a time', () => ring(all[at], true)), tunes[1]);
  const FINGER = ['', 'Index', 'Middle', 'Ring', 'Little'], and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
  function chord() {
    store.set('ways', c); at = 0; const d = describe(label(c)); all = standard() ? shapes(open(), c.root, c.kind, d.plain ? null : d.frets) : ways(open(), c.root, steps(c.kind), 6); roots.show(); types.show(); pick(0);
  }
  function pick(i) {
    at = i; const w = all[i], n = label(c), spelled = names(c.root, steps(c.kind)), kind = BOOK[kinds()][0].toLowerCase();
    const card = (w, j) => { const b = make('button', { type: 'button', className: 'way soft', onclick: () => { pick(j); strip.children[j].focus({ preventScroll: true }); } }); b.innerHTML = shape(w, open(), ''); b.append(make('span', { textContent: level(w, j === 0) }), make('small', { textContent: `${w.used} finger${w.used === 1 ? '' : 's'}` })); b.setAttribute('aria-pressed', j === i); return b; };
    strip.replaceChildren(...all.map(card)); if (!w) { board.innerHTML = ''; return; }
    const fingers = [1, 2, 3, 4].flatMap(f => { const s = w.on.flatMap((x, j) => x === f ? [j] : []); return s.length ? [[f, s.length > 1 ? `flat across strings ${6 - s[0]} to ${6 - s.at(-1)}, fret ${w.frets[s[0]]}` : `string ${6 - s[0]}, fret ${w.frets[s[0]]}`]] : []; }), mute = w.frets.flatMap((f, j) => f < 0 ? [6 - j] : []);
    board.innerHTML = shape(w, open(), `${n}: ${fingers.map(([f, t]) => FINGER[f] + ' finger ' + t).join('; ')}`);
    right.replaceChildren(make('h3', { textContent: `${ROOTS[c.root]} ${kind}` }), make('p', { textContent: `A chord is a few notes sounding together. ${n} is ${and(spelled)}. Any place on the neck with only those notes is ${n}, so there are many ways to play it.` }),
      make('ol', { className: 'hand' }, ...fingers.map(([f, t]) => make('li', {}, make('b', { textContent: f }), make('span', {}, make('strong', { textContent: FINGER[f] + ' finger' }), t)))),
      make('p', { className: 'soft-text', textContent: (mute.length ? `Don't play string${mute.length > 1 ? 's' : ''} ${and(mute)}. ` : 'Play all six strings. ') + (w.bar ? 'If the barre buzzes, roll your index finger onto its side.' : 'Press close to the fret, not on it.') }),
      make('dl', {}, make('div', {}, make('dt', { textContent: 'Feels' }), make('dd', { textContent: INSIGHT[c.kind]?.mood ?? '' }))), make('p', { className: 'soft-text', textContent: 'Goes well with' }), make('div', { className: 'chips' }, ...after(c).near.map(x => make('button', { type: 'button', className: 'soft', textContent: label(x), onclick: () => { Object.assign(c, x); chord(); } }))));
  }
  mid.append(strip); chord();

  /* the neck */
  const n = { root: 9, scale: 3, from: 0, ...store.get('neck') }, area = page.querySelector('.neck'), WHERE = [null, 0, 2, 4, 7, 9, 12], call = () => names(n.root, SCALES[n.scale][1]);
  function neck() { store.set('neck', n); const st = SCALES[n.scale][1], c = call(); neckOf(area, open(), lights(open(), n.root, st, WHERE[n.from]), step => c[st.indexOf(step)]); }
  const playNeck = pad('Play the scale', () => { clearTimeout(run); wake(); const b = [...area.querySelectorAll('.light')].sort((x, y) => open()[x.at[0]] + x.at[1] - open()[y.at[0]] - y.at[1]);
    let i = 0; const seen = new Set(), up = b.filter(x => { const m = open()[x.at[0]] + x.at[1]; return !seen.has(m) && seen.add(m); }); (function next() { const x = up[i++]; if (!x || page.hidden) return; pluck(open()[x.at[0]] + x.at[1], 0.8); again(x, 'hit'); run = setTimeout(next, 230); })(); }, 'go');
  page.querySelector('#p-neck .panel').append(playNeck, notes(() => n.root, v => { n.root = v; neck(); }), menu('Scale', SCALES.map(s => s[0]), () => n.scale, v => { n.scale = v; neck(); }), choice('Where on the neck', ['All', 'Open', '2', '4', '7', '9', '12'], () => n.from, v => { n.from = v; neck(); })); neck();

  /* pedalboard */
  const row = page.querySelector('.board'), editor = page.querySelector('.editor'); let editing = -1, ch = { row: [] };
  const put = d => ch.change(s => { Object.assign(s.rows[s.row][editing], d); }), eNotes = notes(() => ch.row[editing]?.root, root => put({ root })), eKinds = menu('Type', BOOK.map(b => b[0]), () => BOOK.findIndex(b => b[1] === ch.row[editing]?.kind), i => put({ kind: BOOK[i][1] })); editor.append(make('div', { className: 'panel' }, eNotes, eKinds, pad('Done', () => { editing = -1; ch.start(); })));
  ch = chain({ id: 'pedals', first: [{ root: 9, kind: 'm' }, { root: 5, kind: '' }, { root: 0, kind: '' }, { root: 7, kind: '' }], sound: chordSound, program: 25, say, notes: c => describe(label(c)).frets.flatMap((f, i) => f < 0 ? [] : [TUNINGS[0][1][i] + f]),
    draw() { const small = (t, name, f, off) => { const b = pad(t, f, 'tiny'); b.ariaLabel = name; b.disabled = off; return b; }; if (editing >= ch.row.length) editing = -1; editor.hidden = editing < 0; eNotes.show(); eKinds.show();
      row.replaceChildren(...ch.row.map((c, i) => stompbox(c, { lit: ch.step === i, on: editing === i, press: () => { if (ch.step >= 0) ch.stop(); chordSound(c); again(row.children[i], 'hit'); }, edit: () => { editing = editing === i ? -1 : i; ch.start(); row.children[i].querySelector('.face').focus({ preventScroll: true }); },
        tools: [small('‹', 'Move left', () => { editing = -1; ch.change(s => { const r = s.rows[s.row];[r[i - 1], r[i]] = [r[i], r[i - 1]]; }); }, !i), small('×', 'Take this pedal off', () => { editing = -1; ch.change(s => s.rows[s.row].splice(i, 1)); }, ch.row.length < 2), small('›', 'Move right', () => { editing = -1; ch.change(s => { const r = s.rows[s.row];[r[i + 1], r[i]] = [r[i], r[i + 1]]; }); }, i === ch.row.length - 1)] })),
        make('button', { type: 'button', className: 'add soft', onclick: () => { ch.change(s => s.rows[s.row].push({ ...(ch.row.at(-1) ?? { root: 0, kind: '' }) })); editing = ch.row.length - 1; ch.start(); } }, make('b', { textContent: '+' }), 'Add a pedal')); } });
  page.querySelector('#p-board .chain').append(ch.panel, ch.moods); ch.start();
  return { enter() { draw(); }, leave() { if (stop) ear.click(); ch.stop(); clearTimeout(run); }, at: { tuner: 'p-tuner', fretboard: 'p-ways', chords: 'p-ways', scales: 'p-neck', pedals: 'p-board' } };
}
