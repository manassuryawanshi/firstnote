// The sandbox: choose any chord, press the plus on the board to put it there, join chords with cables, and play them.
import { make, pad, store, notes, menu, stepper, dial, save } from './kit.js';
import { knob } from './gear.js';
import { clock } from './audio.js';
import { tick } from './click.js';
import * as sound from './sound.js';
import { board } from './board.js';
import { BOOK, MOODS, ROOTS, TYPES, after, idea, label, midi, voice } from './theory.js';

export const kindOf = k => /^(dim|m7b5)/.test(k) ? 'tense' : /^m(?!aj)/.test(k) ? 'minor' : /^(7|9|13)/.test(k) ? 'pull' : 'major';
const START = { all: [], key: 0, tempo: 90 };

export function sandbox(page) {
  const s = { ...structuredClone(START), ...store.get('board') }, past = []; if (store.get('board') && store.get('board').key == null) s.key = s.all[0]?.root ?? 0; let on = null, view = { x: 0, y: 0, k: 1 }, halt = null, lit = null, pick = { root: s.key, kind: '' }, stopSound = null, fresh = true;
  const wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), plane = make('div', { className: 'plane' }), area = make('div', { className: 'pegs', tabIndex: 0, ariaLabel: 'Sandbox board. Arrow keys move the chosen chord, Delete removes it.' }, plane), hint = make('p', { className: 'hint' }); plane.append(wires);
  const get = id => s.all.find(n => n.id === id), keepIt = () => store.set('board', s), next = () => Math.max(0, ...s.all.map(n => n.id)) + 1;
  const change = f => { past.push(JSON.stringify([s.all, s.key])); if (past.length > 80) past.shift(); f(); keepIt(); draw(); };
  const play1 = c => { stopSound?.(); stopSound = sound.chord(voice(c)); lit = c.id; draw(); clearTimeout(play1.id); play1.id = setTimeout(() => { if (!halt) { lit = null; draw(); } }, 1500); };

  /* playing: along the cables, from the start to the chosen chord */
  const route = () => on ? board.way(s.all, on) : board.longest(s.all);
  function stop() { halt?.(); if (halt) stopSound?.(); halt = null; lit = null; go.textContent = 'Play'; go.setAttribute('aria-pressed', false); draw(); }
  const go = pad('Play', () => { if (halt) return stop(); const path = route(); if (!path.length) return; go.textContent = 'Stop'; go.setAttribute('aria-pressed', true); let i = 0;
    halt = clock(() => s.tempo, (n, at) => { if (n % 4) return; const c = path[i % path.length]; i++; stopSound = sound.chord(voice(c), { delay: at, long: 240 / s.tempo * 0.96 }); }, n => { if (n % 4 === 0) { lit = path[(n / 4) % path.length].id; draw(); } }); }, 'go'); go.setAttribute('aria-pressed', false);

  /* drawing */
  const cable = (a, b) => { const x1 = a.x + 44, x2 = b.x - 44, d = Math.max(50, Math.abs(x2 - x1) * 0.5), sag = 18; return `M${x1} ${a.y}C${x1 + d} ${a.y + sag} ${x2 - d} ${b.y + sag} ${x2} ${b.y}`; };
  function draw() {
    const path = new Set((halt || on ? route() : []).map(n => n.id)), pieces = [];
    plane.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`; area.style.setProperty('--px', view.x + 'px'); area.style.setProperty('--py', view.y + 'px'); area.style.setProperty('--pk', view.k);
    wires.innerHTML = s.all.filter(n => get(n.from)).map(n => { const d = cable(get(n.from), n), cls = kindOf(n.kind) + (path.has(n.id) ? ' way' : '') + (lit === n.id ? ' run' : ''); return `<g class="${cls}" data-to="${n.id}"><path class="grab" d="${d}"/><path class="coat" d="${d}"/><path class="core" d="${d}"/></g>`; }).join('') + (pull ? `<g class="major way"><path class="coat" d="${cable(pull.from, pull)}"/><path class="core" d="${cable(pull.from, pull)}"/></g>` : '');
    for (const n of s.all) { const b = make('button', { type: 'button', className: `node ${kindOf(n.kind)}${n.id === on ? ' on' : ''}${lit === n.id ? ' lit' : ''}`, ariaLabel: `${label(n)}${n.id === on ? ', chosen' : ''}` }, make('strong', { textContent: ROOTS[n.root] }), make('small', { textContent: n.kind || 'major' }), make('i', { className: 'out', ariaHidden: true })); b.dataset.id = n.id; b.style.left = n.x + 'px'; b.style.top = n.y + 'px'; pieces.push(b); }
    if (!halt && !pull) { const at = s.all.length ? board.spot(s.all, tail()) : { x: 0, y: 0 }, b = make('button', { type: 'button', className: `ghost plus ${kindOf(pick.kind)}`, textContent: label(pick), ariaLabel: `Put ${label(pick)} on the board` }); b.style.left = at.x + 'px'; b.style.top = at.y + 'px'; pieces.push(b); }
    const focused = plane.contains(document.activeElement) ? document.activeElement.dataset.id : null; plane.replaceChildren(wires, ...pieces); if (focused) plane.querySelector(`[data-id="${focused}"]`)?.focus({ preventScroll: true });
    const chosen = get(on); edit.hidden = !chosen; if (chosen) name.textContent = label(chosen); showPick(); undo.disabled = !past.length; clear.disabled = !s.all.length; hint.textContent = s.all.length ? '' : 'Your board is empty. Press the plus to put a chord on it.';
  }
  const tail = () => on ?? board.longest(s.all).at(-1)?.id ?? null; // the chord a new one follows
  function add(x, at, from = tail()) { const id = next(); at ??= s.all.length ? board.spot(s.all, from) : { x: 0, y: 0 }; change(() => { s.all.push({ id, root: x.root, kind: x.kind, ...at, from: get(from) ? from : null }); on = id; }); see(id); }
  // Bring a chord, or all of them, into view.
  function see(id) { const n = get(id), w = area.clientWidth, h = area.clientHeight, m = 60, x = n.x * view.k + view.x, y = n.y * view.k + view.y; const right = Math.min(w - 60, 250 * view.k); /* room for the plus */ view.x += Math.max(0, m - x) - Math.max(0, x - (w - right)); view.y += Math.max(0, m - y) - Math.max(0, y - (h - m)); draw(); }
  function fit() { const w = area.clientWidth, h = area.clientHeight; if (!w) return; if (!s.all.length) { view = { x: w / 2, y: h * 0.42, k: Math.min(1, w / 470) }; return draw(); } const xs = s.all.map(n => n.x), ys = s.all.map(n => n.y), a = Math.min(...xs) - 70, b = Math.max(...xs) + 260 /* room for the plus */, c = Math.min(...ys) - 70, d = Math.max(...ys) + 70, k = Math.min(1.1, w / 470, w / (b - a), h / (d - c)); view = { k, x: (w - (a + b) * k) / 2, y: (h - (c + d) * k) / 2 }; draw(); }
  const zoom = (by, x = area.clientWidth / 2, y = area.clientHeight / 2) => { const k = Math.min(1.8, Math.max(0.35, view.k * by)); view = { k, x: x - (x - view.x) * k / view.k, y: y - (y - view.y) * k / view.k }; draw(); };

  /* hands */
  const fingers = new Map(); let act = null, pull = null;
  const local = e => { const r = area.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, inside = ([x, y]) => ({ x: (x - view.x) / view.k, y: (y - view.y) / view.k });
  area.onpointerdown = e => { if (e.button) return; area.setPointerCapture(e.pointerId); const p = local(e); fingers.set(e.pointerId, p); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; act = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) }; pull = null; return; }
    const node = e.target.closest('.node'), ghost = e.target.closest('.ghost'), wire = e.target.closest('g[data-to]'); act = { from: p, last: p, moved: false, node: node && +node.dataset.id, ghost: !!ghost, wire: wire && +wire.dataset.to, out: !!e.target.closest('.out'), was: JSON.stringify([s.all, s.key]) }; };
  area.onpointermove = e => { if (!fingers.has(e.pointerId) || !act) return; const p = local(e); fingers.set(e.pointerId, p);
    if (act.pinch) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(d / act.pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); act.pinch = d; return; }
    if (!act.moved && Math.hypot(p[0] - act.from[0], p[1] - act.from[1]) < 6) return; act.moved = true; const dx = p[0] - act.last[0], dy = p[1] - act.last[1]; act.last = p;
    if (act.out) { pull = { from: get(act.node), ...inside(p) }; pull.x += 44; } else if (act.node) { const n = get(act.node); n.x += dx / view.k; n.y += dy / view.k; } else { view.x += dx; view.y += dy; } draw(); };
  const up = e => { if (!fingers.delete(e.pointerId) || !act) return; const a = act; if (a.pinch) { if (!fingers.size) act = null; return; } act = null;
    if (a.moved) { if (a.out) { const p = inside(local(e)), to = s.all.find(n => Math.hypot(n.x - p.x, n.y - p.y) < 62), from = pull?.from; pull = null; if (to && from && to !== from) { const was = JSON.stringify([s.all, s.key]); if (board.join(s.all, from.id, to.id)) { past.push(was); keepIt(); tick(); } else shake(to.id); } else if (from && !to) return add(pick, p, from.id); } else if (a.node) { past.push(a.was); keepIt(); } return draw(); }
    if (e.type === 'pointercancel') { pull = null; return draw(); } tick();
    if (a.ghost) return add(pick); if (a.wire) return change(() => { get(a.wire).from = null; }); choose(a.node); };
  area.onpointerup = area.onpointercancel = up;
  const shake = id => setTimeout(() => plane.querySelector(`[data-id="${id}"]`)?.classList.add('no'), 0);
  function choose(id) { on = id && on !== id ? id : null; draw(); if (on) see(on); }
  area.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoom(Math.exp(-e.deltaY / 220), ...local(e)); }, { passive: false });
  area.addEventListener('click', e => { if (e.detail) return; const b = e.target; if (b.matches('.node')) choose(+b.dataset.id); if (b.matches('.ghost')) add(pick); }); // Enter or Space
  area.addEventListener('keydown', e => { const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (d && on) { e.preventDefault(); const n = get(on); n.x += d[0]; n.y += d[1]; keepIt(); draw(); } if ((e.key === 'Delete' || e.key === 'Backspace') && on) { e.preventDefault(); cut(); } if (e.key === 'Escape') { on = null; draw(); } });

  /* the chosen chord */
  const name = make('strong'), cut = () => { const from = get(on).from; change(() => { s.all = board.remove(s.all, on); on = from; }); };
  const swap = pad('', () => change(() => Object.assign(get(on), pick))), edit = make('div', { className: 'edit', hidden: true }, name, pad('Hear', () => play1(get(on))), swap, pad('Remove', cut));

  /* the picker: any note, any type, or one tap on a chord that fits */
  const title = make('strong'), keys = notes(() => pick.root, root => { pick = { ...pick, root }; draw(); }), kinds = BOOK.map(([text, kind]) => make('button', { type: 'button', className: 'soft', textContent: text, onclick: () => { pick = { ...pick, kind }; draw(); } })), after1 = make('p', { className: 'soft-text' }), good = make('div', { className: 'chips' });
  const hearPick = pad('Hear', () => { stopSound?.(); stopSound = sound.chord(voice(pick)); }), addPick = pad('Add', () => add(pick)), picker = make('div', { className: 'picker' }, make('div', { className: 'chosen' }, title, hearPick, addPick), keys, make('div', { className: 'chips', role: 'group', ariaLabel: 'Type of chord' }, ...kinds), after1, good); let suggested = '';
  function showPick() {
    title.textContent = label(pick); addPick.ariaLabel = `Add ${label(pick)}`; swap.textContent = `Change to ${label(pick)}`; swap.disabled = !get(on) || label(get(on)) === label(pick); keys.show(); kinds.forEach((b, i) => b.setAttribute('aria-pressed', BOOK[i][1] === pick.kind));
    const last = get(tail()), c = last ?? { root: s.key, kind: '' }, id = label(c) + !!last; if (id === suggested) return; suggested = id; const { near, far } = after(c); after1.textContent = last ? `Goes well after ${label(c)}` : 'Good chords to start with';
    good.replaceChildren(...[...(last ? [] : [c]), ...near, ...(last ? far : [])].map(x => make('button', { type: 'button', className: 'soft', textContent: '+ ' + label(x), ariaLabel: `Add ${label(x)}`, onclick: () => add({ root: x.root, kind: x.kind }) })));
  }

  /* the panel */
  const moods = menu('Start from a mood', ['Choose…', ...MOODS], () => 0, i => { if (!i) return; stop(); change(() => { const id = next(); s.all = idea(MOODS[i - 1], s.key).map((c, n) => ({ ...c, id: id + n, from: n ? id + n - 1 : null, x: n * 190, y: n % 2 ? -46 : 46 })); on = null; }); fit(); });
  const move = stepper('Key', () => ROOTS[s.key], d => { s.key = (s.key + d + 12) % 12; change(() => s.all.forEach(n => { n.root = (n.root + d + 12) % 12; })); });
  const speed = dial(knob({ label: 'Tempo', count: 23, value: () => Math.round((s.tempo - 50) / 5), read: () => s.tempo + ' beats a minute', change: v => { s.tempo = 50 + v * 5; speed.show(); keepIt(); } }), 'Tempo', () => String(s.tempo));
  const undo = pad('Undo', () => { const p = past.pop(); if (p) { [s.all, s.key] = JSON.parse(p); if (!get(on)) on = null; keepIt(); draw(); move.show(); } }), clear = pad('Clear', () => { stop(); change(() => { s.all = []; on = null; }); fit(); });
  const file = pad('Save MIDI', async () => { const p = route(); if (!p.length) return; file.textContent = await save('chordyn.mid', midi(p.map(c => voice(c)), s.tempo), 'audio/midi') ? 'Saved' : 'Not saved'; setTimeout(() => { file.textContent = 'Save MIDI'; }, 1800); });
  const corner = make('div', { className: 'corner' }, ...[['−', 0.8, 'Zoom out'], ['+', 1.25, 'Zoom in']].map(([t, k, l]) => Object.assign(pad(t, () => zoom(k)), { ariaLabel: l })), pad('Fit', fit)), glass = make('div', { className: 'glass patch' }, area, hint, corner);
  const panel = make('div', { className: 'panel' }, go, speed, move, moods, make('div', { className: 'side' }, undo, clear, file));
  page.append(make('div', { className: 'unit wideunit' }, make('div', { className: 'duo' }, make('div', {}, glass, edit), picker), panel));
  addEventListener('resize', () => { if (area.clientWidth) fit(); }); draw();
  return { add(chords) { let from = on ?? board.longest(s.all).at(-1)?.id ?? null; change(() => { for (const c of chords) { const id = next(); s.all.push({ id, root: c.root, kind: c.kind, ...board.spot(s.all, from), from }); from = id; } on = from; }); fit(); }, stop, leave: stop,
    enter() { const saved = JSON.stringify(store.get('board')?.all ?? s.all); if (saved !== JSON.stringify(s.all)) { s.all = JSON.parse(saved); on = null; fresh = true; } if (fresh) { fresh = false; fit(); } } };
}
