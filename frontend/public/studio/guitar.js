// The Guitar page: a tuner that listens, the whole neck, and a pedalboard of chords.
import { $, make, pad, choice, again, store, notes, list, menu, shape, how, calm, flip } from './kit.js';
import { bell } from './click.js';
import { load, pluck, strum, wake } from './pluck.js';
import { describe } from './songs.js';
import { ROOTS, TYPES, SCALES, BOOK, steps, names, label, after } from './theory.js';
import { TUNINGS } from './tunings.js';
import { shapes, ways, level } from './ways.js';
import { INSIGHT } from './facts.js';
import { cents, nearest, listen } from './tuner.js';
export { TUNINGS };
import { chain } from './chain.js';
import { wish } from './look.js';

const hertz = m => 440 * 2 ** ((m - 69) / 12), SEMI = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], say = t => { $('say').textContent = t; };
const FRETS = 15;
export const chordSound = (c, { delay = 0 } = {}) => { wake(); strumAt(describe(label(c)).frets.flatMap((f, i) => f < 0 ? [] : [TUNINGS[0][1][i] + f]), delay); };
const strumAt = (list, delay = 0) => list.forEach((m, i) => pluck(m, 0.75, delay + i * 0.028));

/* a scale on the neck, as [string, fret, step, finger] with string 0 the lowest */
export const everywhere = (open, root, set) => open.flatMap((o, s) => Array.from({ length: FRETS + 1 }, (_, f) => [s, f, (o + f - root + 120) % 12]).filter(x => set.includes(x[2])));
// Five shapes cover the neck. In each the hand stays put, and every string goes on where the one below it ended, so no note is missing or there twice.
export function scaleShape(open, root, set, k) {
  let lo = (root - open[0] + 120) % 12 + (set.includes(4) ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10])[k] - 1; if (lo + 4 > FRETS) lo -= 12; lo = Math.max(0, lo);
  let out = open.flatMap((o, s) => { const l = []; for (let f = lo; f < (s < 5 ? lo + open[s + 1] - o : lo + 5); f++) { const step = (o + f - root + 120) % 12; if (set.includes(step)) l.push([s, f, step]); } return l; });
  const low = out.filter(x => x[1] === lo); if (lo && low.length === 1 && low[0][0] === 4 && open[4] - open[3] === 4) out = out.map(x => x === low[0] ? [3, lo + 4, x[2]] : x); // the little finger reaches it without moving the hand
  const at = lo && low.length > 1 ? lo : lo + 1;
  for (let s = 0; s < 6; s++) { const l = out.filter(x => x[0] === s && x[1]), from = Math.min(at, ...l.map(x => x[1])); let top = 5; for (const x of l.reverse()) x[3] = top = Math.max(1, Math.min(top - 1, x[1] - from + 1)); }
  return out;
}
/* the neck itself, low string at the bottom like in a tab. It shows the frets from `from` to `to`, and the open strings only where a shape uses them. */
export function neckOf(area, open, list, from, to, face, name) {
  const line = (cls, v, n, t = '') => { const e = make('i', { className: cls, textContent: t }); e.style.setProperty(v, n); return e; }, nut = from === 0, on = f => f - from;
  area.style.setProperty('--n', to - from); area.classList.toggle('mid', !nut);
  area.replaceChildren(...Array.from({ length: to - from + 1 }, (_, f) => line('fretline' + (nut && !f ? ' nut' : ''), '--f', f)), ...[3, 5, 7, 9, 12, 15].filter(f => f > from && f <= to).map(f => line('inlay' + (f === 12 ? ' double' : ''), '--f', on(f))), ...open.flatMap((m, s) => [line('wire', '--s', 5 - s), line('name', '--s', 5 - s, SEMI[m % 12])]),
    ...Array.from({ length: to - from }, (_, i) => line('num', '--f', i + 1, from + i + 1)), ...(nut && list.some(x => !x[1]) ? [line('num open', '--f', 0, 'Open')] : []),
    ...list.map(x => { const [s, f, step] = x, b = make('button', { type: 'button', className: 'light' + (step ? '' : ' root') + (f ? '' : ' free'), textContent: face(x), ariaLabel: `${name(step)}, string ${6 - s}, ${f ? 'fret ' + f : 'open'}`, onclick: () => { wake(); pluck(open[s] + f, 0.8); again(b, 'hit'); } }); b.style.setProperty('--s', 5 - s); b.style.setProperty('--f', on(f)); b.at = x; return b; }));
}
/* one stompbox: step on it to play, tap its name to change the chord */
export function stompbox(c, { press, edit, tools = [], lit = false, on = false }) {
  const face = make(edit ? 'button' : 'strong', { className: 'face', textContent: label(c) }), foot = pad('', () => press(), 'stomp'); foot.ariaLabel = `Play ${label(c)}`; if (edit) { face.type = 'button'; face.ariaLabel = `Change ${label(c)}`; face.setAttribute('aria-expanded', on); face.onclick = edit; }
  return make('div', { className: 'stompbox' + (lit ? ' lit' : '') + (on ? ' on' : '') }, make('b', { className: 'lamp' }), face, make('small', { textContent: TYPES.find(t => t[1] === c.kind)?.[0] ?? '' }), foot, tools.length ? make('div', { className: 'tools' }, ...tools) : null);
}

export function mount(page) {
  let tuning = store.get('tuning') ?? 0, stop = null, deaf = 0, done = new Set(), last = -1, calmly = 0, run = 0, going = false;
  const open = () => TUNINGS[tuning][1], standard = () => tuning === 0;
  page.style.setProperty('--c', 'var(--pink)');
  page.innerHTML = `<section class="opening" id="g-open"><div class="wires6">${'<i></i>'.repeat(6)}</div><h1>Everything your guitar needs.</h1><p class="lead">Tune it, find a chord, learn the neck, and play a progression.</p></section>
    <section id="p-tuner"><h2>Get in tune.</h2>${how('Press Listen and allow the microphone.', 'Play one string.', 'Turn its peg until the needle stands straight.')}
    <div class="unit"><div class="glass tuner"><svg id="meter" viewBox="0 0 400 236" aria-hidden="true"></svg><b id="note">E</b><p id="advice"></p></div><div class="panel"></div></div></section>
    <section id="p-ways"><h2>Every way to play a chord.</h2>${how('Pick a note and a type of chord.', 'Put your fingers on the numbers.', 'Press Strum and compare.')}<div class="trio"><div class="left"></div><div class="mid"><div class="unit"><div class="glass"></div><div class="panel"></div></div></div><div class="right"></div></div></section>
    <section id="p-neck"><h2>Solo over anything.</h2>${how('Pick the key of your song and a scale.', 'Play one dot at a time. The number is the finger: 1 index, 2 middle, 3 ring, 4 little.', 'Press Play and follow the light.')}<div class="unit"><div class="glass"><p class="now" id="scalenow"></p><div class="neckbox"><div class="neck"></div></div></div><div class="panel tall"></div></div></section>
    <section id="p-board"><h2>Step on a chord.</h2>${how('Tap chords to line up pedals.', 'Step on one to hear it. Tap its name to change it.', 'Press Play to run them in order.')}<div class="unit low adding"></div><div class="board"></div><div class="unit low editor" hidden></div><div class="unit low chain"></div></section>`;
  // The six strings behind the opening. Passing over one moves it, pressing one plays it.
  { const all = [...page.querySelectorAll('.wires6 i')], area = $('g-open'), at = e => all.findIndex(w => { const r = w.getBoundingClientRect(); return Math.abs(e.clientY - r.top - r.height / 2) < 16; }); let was = -1;
    area.addEventListener('pointermove', e => { const i = at(e); if (i >= 0 && i !== was && !calm) again(all[i], 'hit'); was = i; }); area.addEventListener('pointerdown', e => { const i = at(e); if (i < 0 || e.target.closest('a')) return; wake(); pluck(TUNINGS[0][1][5 - i], 0.8); again(all[i], 'hit'); }); }

  /* tuner: a needle that stands straight when the string is right */
  const tunePanel = page.querySelector('#p-tuner .panel'), advice = $('advice'), glass = page.querySelector('.tuner'), meter = $('meter'), MOST = 50, TURN = 58;
  const strings = make('div', { className: 'six', role: 'group', ariaLabel: 'Strings' });
  const showStrings = () => { done.clear(); strings.replaceChildren(...open().map((m, i) => { const b = pad(SEMI[m % 12], () => { wake(); pluck(m, 0.85); deaf = performance.now() + 2600; point(i, 0, false); advice.textContent = `${hertz(m).toFixed(1)} Hz. Match this sound.`; }); b.ariaLabel = `Hear string ${6 - i}, ${SEMI[m % 12]}`; return b; })); };
  function point(i, off, live) { $('note').textContent = SEMI[open()[i] % 12]; [...strings.children].forEach((b, j) => { b.classList.toggle('on', i === j); b.classList.toggle('shake', live && i === j); }); glass.classList.toggle('good', live && Math.abs(off) < 5); }
  function heard(hz) {
    const deafNow = performance.now() < deaf; let off = null;
    if (hz && !deafNow) { const i = nearest(hz, open()); off = cents(hz, open()[i]); if (i !== last) calmly = 0; last = i;
      if (Math.abs(off) > 350) off = null; else { point(i, off, true); const by = Math.round(Math.abs(off));
        if (Math.abs(off) < 5) { advice.textContent = 'In tune'; if (++calmly === 6 && !done.has(i)) { done.add(i); strings.children[i].classList.add('done'); bell(); say(`${SEMI[open()[i] % 12]} is in tune`); if (done.size === 6) advice.textContent = 'All six are in tune'; } } else { calmly = 0; advice.textContent = off < 0 ? `Tighten. ${by} cents low` : `Loosen. ${by} cents high`; } } }
    else { calmly = 0; strings.querySelector('.shake')?.classList.remove('shake'); }
    needle(off);
  }
  // The dial goes 50 cents each way, half the way to the next note. Lamps light from the middle to the needle.
  const tip = (a, r) => `${(200 + r * Math.sin(a * Math.PI / 180)).toFixed(1)} ${(214 - r * Math.cos(a * Math.PI / 180)).toFixed(1)}`, LAMPS = Array.from({ length: 41 }, (_, i) => (i - 20) * MOST / 20);
  meter.innerHTML = LAMPS.map(c => { const a = c / MOST * TURN, big = c % 25 === 0; return `<path class="${c ? '' : 'mid'}" d="M${tip(a, big ? 158 : 166)}L${tip(a, 182)}"/>`; }).join('') + [-50, -25, 0, 25, 50].map(c => { const [x, y] = tip(c / MOST * TURN, 200).split(' '); return `<text x="${x}" y="${y}">${c > 0 ? '+' + c : c < 0 ? '−' + -c : '0'}</text>`; }).join('') + '<g class="needle"><path d="M200 214L200 62"/></g><circle cx="200" cy="214" r="11"/>';
  const lamps = [...meter.querySelectorAll(':scope>path')], hand = meter.querySelector('.needle');
  function needle(off) {
    meter.classList.toggle('live', off !== null); if (off === null) return lamps.forEach(l => l.classList.remove('on')); // it stays where it was, dimmed, until the next note
    const c = Math.max(-MOST - 4, Math.min(MOST + 4, off)); hand.style.transform = `rotate(${c / MOST * TURN}deg)`;
    lamps.forEach((l, i) => l.classList.toggle('on', Math.abs(off) < 5 ? Math.abs(LAMPS[i]) <= 5 : c < 0 ? LAMPS[i] <= 0 && LAMPS[i] >= c : LAMPS[i] >= 0 && LAMPS[i] <= c));
  }
  const ear = pad('Listen', async () => {
    if (stop) { stop(); stop = null; needle(null); hand.style.transform = ''; ear.textContent = 'Listen'; ear.setAttribute('aria-pressed', false); advice.textContent = 'Press Listen, or tap a string to hear it'; glass.classList.remove('good'); return; }
    advice.textContent = 'Allow the microphone to start'; try { const end = await listen(heard); if (page.hidden) return end(); stop = end; ear.textContent = 'Listening'; ear.setAttribute('aria-pressed', true); advice.textContent = 'Play a string'; }
    catch { advice.textContent = 'The microphone is off here. Tap a string and match it by ear.'; }
  }, 'go');
  const tunes = [0, 0].map(() => menu('Tuning', TUNINGS.map(t => t[0]), () => tuning, v => { tuning = v; store.set('tuning', v); showStrings(); tunes.forEach(d => d.show()); neck(); chord(); point(0, 0, false); }));
  showStrings(); point(0, 0, false); strings.children[0].classList.remove('on'); advice.textContent = 'Press Listen, or tap a string to hear it'; tunePanel.append(ear, strings, tunes[0]);

  /* ways to play one chord */
  const c = { root: 0, kind: '', ...store.get('ways') }, W = page.querySelector('#p-ways'), [left, mid, right] = ['.left', '.mid', '.right'].map(q => W.querySelector(q)); let all = [], at = 0;
  const kinds = () => BOOK.findIndex(b => b[1] === c.kind), roots = notes(() => c.root, i => { c.root = i; chord(); }), types = list('Type of chord', BOOK.map(b => [b[0], b[2]]), kinds, i => { c.kind = BOOK[i][1]; chord(); }); left.append(roots, types);
  const strip = make('div', { className: 'strip', role: 'group', ariaLabel: 'Ways to play it' }), midi = w => w.frets.flatMap((f, s) => f < 0 ? [] : [open()[s] + f]), board = mid.querySelector('.glass');
  const ring = (w, slow) => { wake(); halt(); w.frets.forEach((f, s) => { if (f < 0) return; const n = w.frets.slice(0, s).filter(x => x >= 0).length, t = n * (slow ? 420 : 28); pluck(open()[s] + f, 0.78, t / 1000); setTimeout(() => board.querySelectorAll(`[data-s="${s}"]`).forEach(e => again(e, 'hit')), t); }); };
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
  const n = { root: 9, scale: 3, shape: 0, slow: true, ...store.get('neck') }, area = page.querySelector('.neck'), tell = $('scalenow'), set = () => SCALES[n.scale][1], ALL = 5;
  const call = step => names(n.root, set())[set().indexOf(step)], frets = l => l.map(x => x[1]), box = k => scaleShape(open(), n.root, set(), k);
  const span = l => { const f = frets(l).filter(Boolean), a = Math.min(...f), b = Math.max(...f); return frets(l).includes(0) ? `Open to ${b}` : `Frets ${a} to ${b}`; };
  const idle = () => { const title = `${ROOTS[n.root]} ${SCALES[n.scale][0].toLowerCase()}`; tell.replaceChildren(make('strong', { textContent: title }), n.shape === ALL ? 'Every note that fits, on the whole neck' : `Shape ${n.shape + 1}. Light dots are ${ROOTS[n.root]}, the home note`); };
  function halt() { clearTimeout(run); if (going) { going = false; playNeck.textContent = 'Play the scale'; idle(); } }
  function neck() {
    halt(); store.set('neck', n); const l = n.shape === ALL ? everywhere(open(), n.root, set()) : box(n.shape), f = frets(l), low = Math.min(...f);
    if (n.shape === ALL) neckOf(area, open(), l, 0, FRETS, x => call(x[2]), call); else { const from = low < 2 ? 0 : low - 1; neckOf(area, open(), l, from, Math.max(from + 5, ...f), x => x[3] ?? '', call); }
    area.classList.toggle('whole', n.shape === ALL); [...where.children].forEach((b, i) => i < ALL && b.replaceChildren(`Shape ${i + 1}`, make('small', { textContent: span(box(i)) }))); idle();
  }
  // On a phone the whole neck is wider than the screen: slide it to the note that sounds.
  const slide = e => { const box = area.parentElement; if (e && box.scrollWidth > box.clientWidth) box.scrollTo({ left: area.offsetLeft + e.offsetLeft - box.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' }); };
  // From the lowest home note up to the top of the shape and back home, as a teacher would play it.
  const playNeck = pad('Play the scale', () => {
    if (going) return halt(); going = true; playNeck.textContent = 'Stop'; wake(); const high = x => open()[x[0]] + x[1], up = box(n.shape % ALL).sort((x, y) => high(x) - high(y)), way = up.slice(up.findIndex(x => !x[2])), all = [...way, ...way.slice(0, -1).reverse()]; let i = 0;
    (function next() { const x = all[i++]; if (!x || page.hidden) return halt(); const [s, f, step, finger] = x, b = [...area.querySelectorAll('.light')].find(e => e.at[0] === s && e.at[1] === f); pluck(high(x), 0.8); again(b, 'hit'); slide(b);
      tell.replaceChildren(make('strong', { textContent: call(step) }), f ? `String ${6 - s}, fret ${f}, ${FINGER[finger].toLowerCase()} finger` : `String ${6 - s}, open. No finger`); run = setTimeout(next, n.slow ? 900 : 330); })();
  }, 'go');
  const where = choice('Where on the neck', ['1', '2', '3', '4', '5', 'Whole neck'], () => n.shape, v => { n.shape = v; neck(); }); where.classList.add('shapes');
  page.querySelector('#p-neck .panel').append(where, playNeck, flip('Slowly', () => n.slow, v => { n.slow = v; store.set('neck', n); }), notes(() => n.root, v => { n.root = v; neck(); }), menu('Scale', SCALES.map(s => s[0]), () => n.scale, v => { n.scale = v; neck(); })); neck();

  /* pedalboard */
  const row = page.querySelector('.board'), editor = page.querySelector('.editor'); let editing = -1, ch = { row: [] };
  const put = d => ch.change(s => { Object.assign(s.rows[s.row][editing], d); }), eNotes = notes(() => ch.row[editing]?.root, root => put({ root })), eKinds = menu('Type', BOOK.map(b => b[0]), () => BOOK.findIndex(b => b[1] === ch.row[editing]?.kind), i => put({ kind: BOOK[i][1] })); editor.append(make('div', { className: 'panel' }, eNotes, eKinds, pad('Done', () => { editing = -1; ch.start(); })));
  ch = chain({ id: 'pedals', first: [], sound: chordSound, program: 25, say, notes: c => describe(label(c)).frets.flatMap((f, i) => f < 0 ? [] : [TUNINGS[0][1][i] + f]),
    draw() { const small = (t, name, f, off) => { const b = pad(t, f, 'tiny'); b.ariaLabel = name; b.disabled = off; return b; }; if (editing >= ch.row.length) editing = -1; editor.hidden = editing < 0; eNotes.show(); eKinds.show();
      row.replaceChildren(...ch.row.map((c, i) => stompbox(c, { lit: ch.step === i, on: editing === i, press: () => { if (ch.step >= 0) ch.stop(); chordSound(c); again(row.children[i], 'hit'); }, edit: () => { editing = editing === i ? -1 : i; ch.start(); row.children[i].querySelector('.face').focus({ preventScroll: true }); },
        tools: [small('‹', 'Move left', () => { editing = -1; ch.change(s => { const r = s.rows[s.row];[r[i - 1], r[i]] = [r[i], r[i - 1]]; }); }, !i), small('×', 'Take this pedal off', () => { editing = -1; ch.change(s => s.rows[s.row].splice(i, 1)); }), small('›', 'Move right', () => { editing = -1; ch.change(s => { const r = s.rows[s.row];[r[i + 1], r[i]] = [r[i], r[i + 1]]; }); }, i === ch.row.length - 1)] })),
        make('button', { type: 'button', className: 'add soft', onclick: () => { ch.change(s => s.rows[s.row].push({ ...(ch.row.at(-1) ?? { root: 0, kind: '' }) })); editing = ch.row.length - 1; ch.start(); } }, make('b', { textContent: '+' }), ch.row.length ? 'Add a pedal' : 'Add your first pedal')); } });
  page.querySelector('#p-board .chain').append(ch.panel, ch.moods); page.querySelector('.adding').append(ch.top); ch.start();
  load(); return { enter(what) { const w = wish(what); if (!w) return; if (w.scale === undefined) { Object.assign(c, w); chord(); } else { Object.assign(n, w); page.querySelectorAll('#p-neck .panel>*').forEach(e => e.show?.()); neck(); } }, leave() { if (stop) ear.click(); ch.stop(); halt(); }, at: { tuner: 'p-tuner', fretboard: 'p-ways', chords: 'p-ways', chord: 'p-ways', scales: 'p-neck', scale: 'p-neck', pedals: 'p-board' } };
}
