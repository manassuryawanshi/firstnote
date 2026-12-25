// The Piano page: the instrument in 3D, facts about the chosen chord, and a sandbox for progressions.
import { $, make, pad, store, notes, list, choice, how } from './kit.js';
import * as gear from './stage.js';
import * as sound from './sound.js';
import { TYPES, noteName, chordName, spell, family, voice, detect } from './chordbook.js';
import * as theory from './theory.js';
import { INSIGHT } from './facts.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { root: 0, type: 0, octave: 0, hold: false, turned: 0, scale: 0, ...store.get('piano'), mode: 0 }; // mode: 0 chords, 1 scales, 2 free play, set by where the piano stands
let box, canvas, deck, zone;
let plan, W = 0, H = 0, wallH = 200, control = {}, shown = null;
let voices = []; // { key, note, down }
let running = false, last = 0, dirty = true, boot = calm ? 9 : 0, playing = 0, playStep = -1;

const count = () => plan.hi - plan.lo + 1;
const base = () => plan.lo + state.octave * 12;
// Turning a chord moves its lowest note to the top. Notes that leave the keyboard come back an octave lower.
const chordKeys = (root, type, turned = state.turned) => { const n = TYPES[type][2].map(i => plan.mid + root + i); for (let i = 0; i < turned; i++) n.push(n.shift() + 12); while (n[0] > plan.lo + 11) n.forEach((_, i) => { n[i] -= 12; }); return [...new Set(n.map(m => { while (m > plan.hi) m -= 12; return m - plan.lo; }))]; };
let intro = -1; // while the opening shows, the keys walk through the chords of the key by themselves
const marked = () => intro >= 0 ? chordKeys(...pads()[intro % 4], 0) : state.mode === 0 ? chordKeys(state.root, state.type) : state.mode === 1 ? Array.from({ length: count() }, (_, i) => i).filter(i => theory.SCALES[state.scale][1].includes((plan.lo + i - state.root + 120) % 12)) : [];
const pads = () => family(state.root, state.type);
const inFlats = () => spell(state.root, state.type).some(n => /.b/.test(n));

/* ---------- playing ---------- */
function noteOn(key, force, z) {
  sound.wake();
  for (const v of voices) if (v.key === key) v.note.stop();
  const v = { key, note: sound.play(base() + key, 0.45 + 0.55 * force), down: true };
  gear.touchKey(key, z); voices.push(v); v.on = performance.now(); nameIt(); go(); return v;
}
function noteOff(v) { v.down = false; if (tape) tape.push({ at: v.on - taped, long: performance.now() - v.on, m: base() + v.key }); if (!state.hold) v.note.stop(); go(); }
function chordOn(root, type) { const c = { root, type }; const list = chordKeys(root, type, root === state.root && type === state.type ? state.turned : 0).map(k => noteOn(k, 0.6)); show(c); return list; }

// What the wall says: a chord if it is one, otherwise the notes being held.
function nameIt() {
  const held = voices.filter(v => v.down || (state.hold && !v.note.ended)).map(v => base() + v.key);
  if (!held.length) return;
  const found = detect(held); if (found && state.mode === 2) heard(found);
  show(found || { notes: [...new Set(held.sort((a, b) => a - b).map(noteName))] });
}

/* ---------- wall ---------- */
function show(what) {
  const chord = what.notes || what.text ? null : what;
  const name = chord ? chordName(chord.root, chord.type, inFlats()) : what.text ?? what.notes.slice(-4).join(' ');
  $('notes').textContent = chord ? spell(chord.root, chord.type, inFlats()).join(' ') : '';
  $('mood').textContent = chord ? TYPES[chord.type][3] : '';
  if (shown === name) return;
  shown = name; if (!plan) return; paintName(); dirty = true; go();
}
function paintName() {
  const dpr = Math.min(devicePixelRatio, 2), roof = 10, room = wallH - 86 - roof, cv = document.createElement('canvas'), g = cv.getContext('2d');
  const face = s => `700 ${s}px Instrument`;
  g.font = face(100); const m = g.measureText(shown), cap = 72;
  const size = Math.min(room * 0.86 / cap * 100, Math.min((W - plan.side * 2) * 0.86, 1500) / m.width * 100, 400);
  const halo = size * 0.3, w = Math.ceil(m.width * size / 100 + halo * 2), h = Math.ceil(size * 0.74 + halo * 2);
  cv.width = w * dpr; cv.height = h * dpr; g.scale(dpr, dpr);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.font = face(size); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const baseline = halo + size * 0.73;
  // Green channel: a soft halo. Red channel: the letters themselves.
  g.shadowColor = '#0f0'; g.shadowBlur = halo * 0.75 * dpr; g.fillStyle = '#0f0'; g.fillText(shown, w / 2, baseline);
  g.shadowBlur = 0; g.globalCompositeOperation = 'lighter'; g.fillStyle = '#f00'; g.fillText(shown, w / 2, baseline);
  const y = 14 + roof + room - baseline; // sits just above the notes line
  gear.setName(cv, [-w / W, 1 - 2 * (y + h) / H, 2 * w / W, 2 * h / H]);
}

/* ---------- panel ---------- */
function paintPanel() {
  gear.paint(g => {
    const u = plan.ppu, at = (x, z) => [(x + plan.wide / 2) * u, (z + plan.PD) * u];
    const text = (s, x, z, size, color, align = 'left', max = 9) => {
      g.font = `600 ${size * u}px Instrument`; const w = g.measureText(s).width, k = Math.min(1, max * u / w);
      g.font = `600 ${size * u * k}px Instrument`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, ...at(x, z));
    };
    const lit = '#c9ffd9', ink = '#a4aca6', c = control, s = plan.compact ? plan.W / 8 : 0;
    pads().forEach(([r, t], i) => { const k = c['pad' + i]; text(chordName(r, t, inFlats()), k.x, k.z + 0.07, plan.compact ? 0.62 : 0.8, '#e6ede7', 'center', k.w - 0.35); });
    for (const [id, label] of [['play', playing ? 'Stop' : 'Play all'], ['hold', 'Hold'], ['down', 'Lower'], ['up', 'Higher']]) {
      const k = c[id], off = (id === 'down' && state.octave <= plan.octMin) || (id === 'up' && state.octave >= plan.octMax);
      text(label, k.x, k.z + 0.04, 0.4, off ? '#555c57' : id === 'hold' && state.hold ? lit : '#cbd3cd', 'center', k.w - 0.25);
    }
  });
  dirty = true; go();
}
function refresh() {
  paintPanel();
  const set = (id, a) => { for (const k in a) control[id].el.setAttribute(k, a[k]); };
  pads().forEach(([r, t], i) => set('pad' + i, { 'aria-label': 'Play ' + chordName(r, t, inFlats()) }));
  set('play', { 'aria-label': playing ? 'Stop' : 'Play all four chords' });
  set('hold', { 'aria-label': 'Hold notes after you let go', 'aria-pressed': state.hold });
  set('down', { 'aria-label': 'Lower, one octave down', 'aria-disabled': state.octave <= plan.octMin });
  set('up', { 'aria-label': 'Higher, one octave up', 'aria-disabled': state.octave >= plan.octMax });
}
function octave(by) { const o = state.octave + by; if (o < plan.octMin || o > plan.octMax) return; silence(); state.octave = o; refresh(); }
function silence() { for (const v of voices) { v.down = false; v.note.stop(); } }
function toggleHold() { state.hold = !state.hold; if (!state.hold) for (const v of voices) if (!v.down) v.note.stop(); refresh(); go(); }

let stepVoices = [];
function togglePlay() {
  clearTimeout(playing); stepVoices.forEach(v => { v.down = false; v.note.stop(); }); stepVoices = [];
  if (playing) { playing = 0; playStep = -1; refresh(); go(); return; }
  const step = () => {
    stepVoices.forEach(v => { v.down = false; v.note.stop(); });
    playStep = (playStep + 1) % 4; stepVoices = chordOn(...pads()[playStep]);
    playing = setTimeout(step, 1500);
  };
  step(); refresh();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && plan) { if (playing) togglePlay(); silence(); } });

function makeControls() {
  deck.replaceChildren(); control = {};
  for (const k of plan.controls) {
    control[k.id] = k; k.wake = 0; k.angle = null;
    const el = k.el = document.createElement('button'); el.id = k.id; deck.append(el);
    if (k.kind === 'pad') {
      const i = +k.id[3]; let list = null;
      const on = () => { if (playing) togglePlay(); if (!list) list = chordOn(...pads()[i]); }, off = () => { list?.forEach(noteOff); list = null; };
      el.onpointerdown = e => { el.setPointerCapture(e.pointerId); on(); }; el.onpointerup = el.onpointercancel = off; el.onblur = off;
      el.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); on(); } }; el.onkeyup = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); off(); } };
      k.down = () => !!list || (playing && playStep === i);
    } else {
      el.onclick = () => { sound.wake(); ({ play: togglePlay, hold: toggleHold, down: () => octave(-1), up: () => octave(1) })[k.id](); };
      el.onpointerdown = () => { k.held = true; go(); }; el.onpointerup = el.onpointerleave = el.onpointercancel = () => { k.held = false; go(); };
      k.down = () => k.held;
    }
  }
}

/* ---------- fingers, mouse and computer keys ---------- */
const fingers = new Map();
const find = p => gear.keyAt(p.x, p.y, W, H), at = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function fingersOn() {
zone.addEventListener('pointerdown', e => { e.preventDefault(); zone.setPointerCapture(e.pointerId); const k = find(at(e)), p = at(e); fingers.set(e.pointerId, { x: p.x, y: p.y, i: k?.i, v: k && noteOn(k.i, k.force, k.z) }); });
zone.addEventListener('pointermove', ev => {
  const e = at(ev), f = fingers.get(ev.pointerId), k = find(e);
  if (!f) { zone.style.cursor = k ? 'pointer' : ''; return; }
  // A fast slide jumps over keys, so walk the line from the last point to this one.
  const { x, y } = f, steps = Math.max(1, Math.ceil(Math.hypot(e.x - x, e.y - y) / 8)); f.x = e.x; f.y = e.y;
  for (let s = 1; s <= steps; s++) {
    const n = find({ x: x + (e.x - x) * s / steps, y: y + (e.y - y) * s / steps });
    if (n?.i === f.i) { if (n) { gear.touchKey(n.i, n.z); go(); } continue; }
    if (f.v) noteOff(f.v); // let go first, so a slide names one note at a time
    f.v = n ? noteOn(n.i, n.force * 0.8, n.z) : null; f.i = n?.i;
  }
});
for (const t of ['pointerup', 'pointercancel']) zone.addEventListener(t, e => { const f = fingers.get(e.pointerId); if (f?.v) noteOff(f.v); fingers.delete(e.pointerId); });
}

const TYPING = 'KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK KeyO KeyL KeyP Semicolon'.split(' '), typed = new Map();
addEventListener('keydown', e => {
  if (!box || box.hidden || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target.closest?.('input')) return;
  if (e.code === 'Space' && !e.target.closest?.('button,a,[tabindex]')) { e.preventDefault(); togglePlay(); return; }
  const n = TYPING.indexOf(e.code), key = n + plan.mid - plan.lo;
  if (n >= 0 && key < count() && !typed.has(e.code)) typed.set(e.code, noteOn(key, 0.6));
});
const lift = code => { const v = typed.get(code); if (v) { noteOff(v); typed.delete(code); } };
addEventListener('keyup', e => lift(e.code));
addEventListener('blur', () => { [...typed.keys()].forEach(lift); });

/* ---------- drawing ---------- */
function go() { if (!running && plan && !box.hidden) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
function tick(ms) { const dt = Math.min(0.05, Math.max(0.001, (ms - last) / 1000)); last = ms; const busy = picture(dt); if (busy || dirty) requestAnimationFrame(tick); else running = false; }
function picture(dt) {
  const now = performance.now() / 1000;
  const n = count(), levels = new Array(n).fill(0), down = new Array(n).fill(false), guides = new Array(n).fill(0);
  voices = voices.filter(v => { const l = v.note.level(now); levels[v.key] = Math.max(levels[v.key], l); if (v.down) down[v.key] = true; return v.down || l > 0.004; });
  const sounding = voices.length > 0;
  // Switching on: one quiet sweep of the guide lamps, then the chosen chord stays marked.
  if (boot < 1.5) { boot += dt; for (let i = 0; i < n; i++) { const d = i / n - (boot * 1.5 - 0.2); guides[i] = d < 0 ? Math.exp(d * 9) : 0; } }
  if (boot > 0.75) for (const k of marked()) guides[k] = Math.max(guides[k], sounding ? 0.35 : 0.85);
  let busy = boot < 1.5;
  for (const k of plan.controls) {
    {
      const d = k.down() ? 1 : 0, lit = Math.max(d, k.id === 'hold' && state.hold ? 0.7 : 0, k.id === 'play' && playing ? 0.7 : 0);
      k.lit.value += (lit - k.lit.value) * (1 - Math.exp(-dt / (lit > k.lit.value ? 0.02 : 0.18))); k.push = (k.push ?? 0) + (d - (k.push ?? 0)) * (1 - Math.exp(-dt / 0.03));
      k.mesh.position.y = k.rest - k.push * k.h * 0.35; if (Math.abs(lit - k.lit.value) > 0.004 || Math.abs(d - k.push) > 0.004) busy = true;
    }
  }
  dirty = false;
  return gear.draw(levels, down, guides, dt) || busy || sounding;
}

/* ---------- fit to the window ---------- */
function layout() {
  if (!box || box.hidden) return; W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
  const side = innerWidth >= 1100 && intro < 0 ? 362 : 12, wide = W - side * 2 >= 620, size = wide ? 3 : W >= 560 ? 2 : 1;
  if (plan?.size !== size) {
    if (playing) togglePlay(); silence(); voices = []; fingers.clear(); typed.clear(); state.octave = 0;
    // Three octaves on a computer, two on a tablet, one on a phone.
    plan = gear.build({ size, compact: !wide, ...[, { lo: 60, hi: 76, mid: 60, octMin: -2, octMax: 2 }, { lo: 48, hi: 72, mid: 48, octMin: -1, octMax: 2 }, { lo: 48, hi: 84, mid: 60, octMin: -1, octMax: 1 }][size] });
    makeControls();
  }
  plan.side = side; wallH = gear.frame(plan, W, H).top;
  for (const k of plan.controls) { const [x, y, w, h] = gear.boxOf(k, W, H); k.el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; }
  $('about').style.top = wallH - 58 + 'px';  zone.style.top = wallH + 'px';
  if (shown) paintName(); refresh(); dirty = true; go();
}


addEventListener('resize', layout);

/* ---------- the page around it ---------- */
const keep = () => store.set('piano', { root: state.root, type: state.type, hold: state.hold, scale: state.scale, turned: state.turned }), ORDER = theory.BOOK.map(b => TYPES.findIndex(t => t[1] === b[1])).filter(i => i >= 0);
let tape = null, taped = 0, heard = () => {};
export async function mount(page) {
  box = page; page.style.setProperty('--c', 'var(--green)');
  const desk = (id, title, ...steps) => `<section id="${id}"><h2>${title}</h2>${how(...steps)}<div class="bench"><div class="left"></div><div class="seat"><canvas></canvas></div><div class="right"></div></div></section>`;
  page.innerHTML = `<section class="opening" id="p-open"><h1>Everything your piano can say.</h1><p class="lead">Find a chord, learn a scale, play freely, and build a song from it.</p>
      <div class="doors3"><a href="#piano/chords"><b>Find a chord</b><span>Any chord, and the keys to press</span></a><a href="#piano/scales"><b>Learn a scale</b><span>The notes that belong together</span></a><a href="#piano/play"><b>Just play</b><span>Record it and see your chords named</span></a><a href="#piano/sandbox"><b>Build a progression</b><span>Connect chords into a song</span></a></div><div class="seat"><canvas></canvas></div></section>`
    + desk('p-chords', 'Find any chord.', 'Pick a note.', 'Pick a type of chord.', 'Press the keys that light up.') + desk('p-scales', 'Learn any scale.', 'Pick a note.', 'Pick a scale.', 'Play only the lit keys. They all fit.') + desk('p-play', 'Just play.', 'Press Record.', 'Play. Every chord gets its name.', 'Send the chords to the sandbox.')
    + `<section id="p-sandbox"><h2>Build a progression.</h2>${how('Choose any chord.', 'Press the plus on the board to put it there.', 'Press Play to hear them in order.')}</section>`;
  const stage = make('div', { className: 'stagebox' }); stage.innerHTML = `<canvas id="c" aria-hidden="true"></canvas><div id="zone" aria-label="Piano keys. Play with a mouse, by touch, or with the computer keys A to K."></div><p id="about"><b id="notes"></b><span id="mood"></span></p><div id="deck"></div>`;
  const seats = [...page.querySelectorAll('.seat')], [L0, L1, L2] = page.querySelectorAll('.left'), [R0, R1, R2] = page.querySelectorAll('.right'); seats[0].append(stage); canvas = $('c'); deck = $('deck'); zone = $('zone');
  const { sandbox } = await import('./sandbox.js'), box2 = sandbox($('p-sandbox'));
  const flats = () => theory.names(state.root, theory.SCALES[state.scale][1]), key = () => notes(() => state.root, i => { state.root = i; update(); }), roots = [key(), key()];
  const types = list('Type of chord', ORDER.map(i => { const b = theory.BOOK.find(x => x[1] === TYPES[i][1]); return [b[0], b[2]]; }), () => ORDER.indexOf(state.type), i => { state.type = ORDER[i]; state.turned = Math.min(state.turned, TYPES[state.type][2].length - 1); update(); });
  const scales = list('Scale', theory.SCALES.map(([n]) => [n]), () => state.scale, i => { state.scale = i; update(); }); L0.append(roots[0], types); L1.append(roots[1], scales);
  const item = (t, d) => make('div', {}, make('dt', { textContent: t }), make('dd', { textContent: d }));

  let ringing = []; const lift = () => { ringing.forEach(v => { v.down = false; v.note.stop(); }); ringing = []; }, timers = []; const quiet = () => { timers.splice(0).forEach(clearTimeout); lift(); if (plan && playing) togglePlay(); };
  const hearChord = () => { quiet(); ringing = chordOn(state.root, state.type); timers.push(setTimeout(lift, 1500)); };
  const hearScale = () => { quiet(); const from = chordKeys(state.root, 0, 0)[0], run = theory.SCALES[state.scale][1].concat(12).map(s => from + s).filter(k => k < count()); [...run, ...run.slice(0, -1).reverse()].forEach((k, i) => timers.push(setTimeout(() => { lift(); ringing = [noteOn(k, 0.6)]; wallText(); }, i * 260))); timers.push(setTimeout(lift, run.length * 520)); };
  // What stands on the wall when nothing is played.
  function wallText() {
    if (intro >= 0) return show({ text: ' ' });
    if (state.mode === 0) return show({ root: state.root, type: state.type });
    if (state.mode === 1) { show({ text: `${theory.ROOTS[state.root]} ${theory.SCALES[state.scale][0].toLowerCase()}` }); $('notes').textContent = flats().join(' '); return; }
    show({ text: ' ' }); $('mood').textContent = matchMedia('(pointer: coarse)').matches ? 'Press the keys, or slide across them' : 'Click the keys, or type A to K';
  }

  /* free play: chords you play are written down, and a take can be recorded */
  let found = [], take = []; const chips = make('div', { className: 'chips' }), hint = make('p', { className: 'soft-text' }), draw = () => { chips.replaceChildren(...found.map(c => make('span', { textContent: theory.label(c) }))); toBox.disabled = !found.length; hint.textContent = found.length ? '' : 'Hold three or more keys and the chord appears here.'; };
  heard = c => { const x = { root: c.root, kind: TYPES[c.type][1] }, l = found.at(-1); clearTimeout(heard.id); heard.id = setTimeout(() => { if (l && theory.label(l) === theory.label(x)) return; found.push(x); found = found.slice(-16); draw(); }, 90); }; // wait until all the fingers are down
  const send = list => { box2.add(list.map(c => ({ ...c }))); $('p-sandbox').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); }, toBox = pad('Send to the sandbox', () => send(found));
  const rec = pad('Record', () => { if (tape) { take = tape.sort((a, b) => a.at - b.at); tape = null; } else { quiet(); tape = []; taped = performance.now(); } rec.textContent = tape ? 'Stop' : 'Record'; rec.setAttribute('aria-pressed', !!tape); back.disabled = !take.length || !!tape; }, 'rec'), back = pad('Play it back', () => { quiet(); const first = take[0].at; for (const n of take) timers.push(setTimeout(() => { const k = n.m - base(); if (k < 0 || k >= count()) { sound.wake(); const v = sound.play(n.m, 0.7); timers.push(setTimeout(() => v.stop(), n.long)); return; } const v = noteOn(k, 0.6); ringing.push(v); timers.push(setTimeout(() => { v.down = false; v.note.stop(); }, n.long)); }, n.at - first)); }); back.disabled = true;
  R2.append(make('h3', { textContent: 'What you played' }), chips, hint, make('div', { className: 'side' }, rec, back, toBox, pad('Clear', () => { found = []; take = []; back.disabled = true; draw(); }))); draw(); L2.remove();

  function facts() {
    const [n, st] = theory.SCALES[state.scale], c = st.length === 7 ? st.map((s, i) => { const t = [0, 2, 4].map(k => (st[(i + k) % 7] - s + 12) % 12).join(); return { root: (state.root + s) % 12, kind: { '0,4,7': '', '0,3,7': 'm', '0,3,6': 'dim', '0,4,8': 'aug' }[t] ?? '' }; }) : [];
    R1.replaceChildren(make('h3', { textContent: `${theory.ROOTS[state.root]} ${n.toLowerCase()}` }), pad('Play the scale', hearScale, 'go'), make('dl', {}, item('Notes', flats().join('  ')), item('Steps from the root', st.join('  ')), ...(c.length ? [item('Chords inside it', c.map(theory.label).join('  '))] : [])), ...(c.length ? [make('div', { className: 'side' }, pad('Send these chords to the sandbox', () => send(c)))] : []));
    const f = INSIGHT[TYPES[state.type][1]], own = spell(state.root, state.type, inFlats());
    R0.replaceChildren(make('h3', { textContent: chordName(state.root, state.type, inFlats()) }), pad('Hear it', hearChord, 'go'), make('dl', {}, item('Feels', f.mood), item('Notes', own.join('  ')), item('You hear it in', f.genres), item('Scales that fit', f.scales)),
      make('p', { className: 'soft-text', textContent: 'Lowest note' }), choice('Lowest note', own.slice(0, 4), () => state.turned, i => { state.turned = i; keep(); go(); }), make('p', { className: 'soft-text', textContent: 'Goes well with' }), make('div', { className: 'chips' }, ...theory.after({ root: state.root, kind: TYPES[state.type][1] }).near.map(x => make('button', { type: 'button', className: 'soft', textContent: theory.label(x), onclick: () => { state.root = x.root; state.type = TYPES.findIndex(t => t[1] === x.kind); state.turned = 0; update(); } }))), make('div', { className: 'side' }, pad('Add to the sandbox', () => send([{ root: state.root, kind: TYPES[state.type][1] }]))));
  }
  function update() { quiet(); [...roots, types, scales].forEach(e => e.show()); facts(); keep(); if (plan) { wallText(); refresh(); go(); } }
  update();

  /* one piano for the whole page: it stands in the section being read, and leaves its picture in the others */
  let seat = null, walk = 0;
  function sit(s) {
    if (seat === s) return; if (seat) { if (tape) rec.click(); quiet(); silence(); voices = []; snap(); } seat = s; const i = seats.indexOf(s); s.append(stage); clearInterval(walk); intro = i ? -1 : 0; state.mode = Math.max(0, i - 1); page.classList.toggle('intro', !i); shown = null; layout(); wallText(); refresh();
    if (!i && !calm) walk = setInterval(() => { if (!document.hidden && !box.hidden && !voices.length) { intro++; go(); } }, 1700); go();
  }
  function snap() { boot = 9; for (let i = 0; i < 3; i++) picture(0.4); const c = seat.querySelector('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); }
  const nearest = () => { if (box.hidden || fingers.size || typed.size) return; const mid = innerHeight / 2, far = s => { const r = s.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - mid); }; sit(seats.reduce((a, b) => far(b) < far(a) ? b : a)); };
  const photos = () => { for (const s of [...seats].reverse()) sit(s); };

  sound.load(); const back2 = { enter() { box2.enter(); }, leave() { clearInterval(walk); quiet(); if (tape) rec.click(); if (plan) silence(); box2.leave(); }, at: { chords: 'p-chords', scales: 'p-scales', play: 'p-play', sandbox: 'p-sandbox' } };
  try { gear.init(canvas); } catch { stage.replaceChildren(make('p', { className: 'lead', textContent: 'The piano needs WebGL, and this browser has it turned off. Everything else on this page works.' })); page.classList.add('nogl'); return back2; }
  fingersOn(); await document.fonts.load('700 40px Instrument', 'C#m7');
  addEventListener('scroll', () => { if (!box.hidden) nearest(); }, { passive: true });
  let wide = 0; back2.enter = () => { if (wide !== innerWidth) { wide = innerWidth; seat = null; photos(); } const s = seat; seat = null; sit(s); nearest(); box2.enter(); }; addEventListener('resize', () => { if (box.hidden || wide === innerWidth) return; wide = innerWidth; seat = null; photos(); nearest(); });
  return back2;
}
