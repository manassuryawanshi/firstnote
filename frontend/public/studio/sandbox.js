// The sandbox: chords on a board, joined by cables. Drag them, pull a cable to another chord, tap one to see what can follow.
import { make, pad, store, notes, list, menu, flip, stepper, dial, save } from './kit.js';
import { knob } from './gear.js';
import { clock } from './audio.js';
import { tick } from './click.js';
import * as sound from './sound.js';
import { board } from './board.js';
import { BOOK, MOODS, ROOTS, TYPES, after, idea, label, midi, voice } from './theory.js';

export const kindOf = k => /^(dim|m7b5)/.test(k) ? 'tense' : /^m(?!aj)/.test(k) ? 'minor' : /^(7|9|13)/.test(k) ? 'pull' : 'major';
const START = { all: [[0, '', 0, 40], [9, 'm', 190, -40], [5, '', 380, 50], [7, '', 570, -30]].map(([root, kind, x, y], i) => ({ id: i + 1, root, kind, x, y, from: i || null })), tempo: 90 };

export function sandbox(page, { small = false, beat } = {}) {
  const s = { ...structuredClone(START), ...store.get('board') }, past = []; let on = null, view = { x: 0, y: 0, k: 1 }, halt = null, lit = null, ring = false, all24 = false, stopSound = null, fresh = true;
  const wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), plane = make('div', { className: 'plane' }), area = make('div', { className: 'pegs', tabIndex: 0, ariaLabel: 'Sandbox board. Arrow keys move the chosen chord, Delete removes it.' }, plane), hint = make('p', { className: 'hint' }); plane.append(wires);
  const get = id => s.all.find(n => n.id === id), keepIt = () => store.set('board', s), next = () => Math.max(0, ...s.all.map(n => n.id)) + 1;
  const change = f => { past.push(JSON.stringify(s.all)); if (past.length > 80) past.shift(); f(); keepIt(); draw(); };
  const play1 = c => { stopSound?.(); stopSound = sound.chord(voice(c)); lit = c.id; draw(); clearTimeout(play1.id); play1.id = setTimeout(() => { if (!halt) { lit = null; draw(); } }, 1500); };

  /* playing: along the cables, from the start to the chosen chord */
  const route = () => on ? board.way(s.all, on) : board.longest(s.all);
  function stop() { halt?.(); if (halt) stopSound?.(); halt = null; lit = null; go.textContent = 'Play'; go.setAttribute('aria-pressed', false); draw(); }
  const go = pad('Play', () => { if (halt) return stop(); const path = route(); if (!path.length) return; ring = false; go.textContent = 'Stop'; go.setAttribute('aria-pressed', true); let i = 0;
    halt = clock(() => s.tempo, (n, at) => { if (n % 4) return; const c = path[i % path.length]; i++; stopSound = sound.chord(voice(c), { delay: at, long: 240 / s.tempo * 0.96 }); }, n => { if (n % 4 === 0) { lit = path[(n / 4) % path.length].id; draw(); beat?.(); } }); }, 'go'); go.setAttribute('aria-pressed', false);

  /* drawing */
  const cable = (a, b) => { const x1 = a.x + 44, x2 = b.x - 44, d = Math.max(50, Math.abs(x2 - x1) * 0.5), sag = 18; return `M${x1} ${a.y}C${x1 + d} ${a.y + sag} ${x2 - d} ${b.y + sag} ${x2} ${b.y}`; };
  function draw() {
    const path = new Set((halt || on ? route() : []).map(n => n.id)), pieces = [];
    plane.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`; area.style.setProperty('--px', view.x + 'px'); area.style.setProperty('--py', view.y + 'px'); area.style.setProperty('--pk', view.k);
    wires.innerHTML = s.all.filter(n => get(n.from)).map(n => { const d = cable(get(n.from), n), cls = kindOf(n.kind) + (path.has(n.id) ? ' way' : '') + (lit === n.id ? ' run' : ''); return `<g class="${cls}" data-to="${n.id}"><path class="grab" d="${d}"/><path class="coat" d="${d}"/><path class="core" d="${d}"/></g>`; }).join('') + (pull ? `<g class="major way"><path class="coat" d="${cable(pull.from, pull)}"/><path class="core" d="${cable(pull.from, pull)}"/></g>` : '');
    for (const n of s.all) { const b = make('button', { type: 'button', className: `node ${kindOf(n.kind)}${n.id === on ? ' on' : ''}${lit === n.id ? ' lit' : ''}`, ariaLabel: `${label(n)}${n.id === on ? ', chosen' : ''}` }, make('strong', { textContent: ROOTS[n.root] }), make('small', { textContent: n.kind || 'major' }), make('i', { className: 'out', ariaHidden: true })); b.dataset.id = n.id; b.style.left = n.x + 'px'; b.style.top = n.y + 'px'; pieces.push(b); }
    const c = on && ring ? get(on) : null;
    if (c) { // what can follow: close ones first, then, when asked, all the others around the circle of fifths
      const { near, far } = after(c), first = [...near.map(x => [x, 'near']), ...far.map(x => [x, 'far'])], r1 = 128, seen = new Set(first.map(([x]) => label(x))), rest = Array.from({ length: 12 }, (_, i) => (c.root + i * 7) % 12).flatMap(root => [{ root, kind: '' }, { root, kind: 'm' }]).filter(x => !seen.has(label(x)));
      const put = (x, i, n, r, cls) => { const a = i / n * Math.PI * 2 - Math.PI / 2, b = make('button', { type: 'button', className: `ghost ${kindOf(x.kind)} ${cls}`, textContent: label(x), ariaLabel: `Add ${label(x)} after ${label(c)}` }); b.style.left = c.x + Math.cos(a) * r + 'px'; b.style.top = c.y + Math.sin(a) * r + 'px'; b.pick = x; pieces.push(b); };
      first.forEach(([x, cls], i) => put(x, i, first.length, r1, cls)); if (all24) rest.forEach((x, i) => put(x, i, rest.length, 212, 'rest'));
    }
    const focused = plane.contains(document.activeElement) ? document.activeElement.dataset.id : null; plane.replaceChildren(wires, ...pieces); if (focused) plane.querySelector(`[data-id="${focused}"]`)?.focus({ preventScroll: true });
    const chosen = get(on); edit.hidden = !chosen; if (chosen) { name.textContent = label(chosen); keys.show(); kinds.show(); } undo.disabled = !past.length; hint.textContent = !s.all.length ? 'Empty board. Pick a mood, or start with one chord.' : ''; first.hidden = !!s.all.length;
  }
  function add(x, from = on) { const id = next(), at = board.spot(s.all, from); change(() => { s.all.push({ id, root: x.root, kind: x.kind, ...at, from: get(from) ? from : null }); on = id; }); see(id); }
  // Bring a chord, or all of them, into view.
  function see(id) { const n = get(id), w = area.clientWidth, h = area.clientHeight, m = ring ? 150 * view.k : 60, x = n.x * view.k + view.x, y = n.y * view.k + view.y; view.x += Math.max(0, m - x) - Math.max(0, x - (w - m)); view.y += Math.max(0, m - y) - Math.max(0, y - (h - m)); draw(); }
  function fit() { const w = area.clientWidth, h = area.clientHeight; if (!w) return; if (!s.all.length) { view = { x: w / 2, y: h / 2, k: 1 }; return draw(); } const xs = s.all.map(n => n.x), ys = s.all.map(n => n.y), a = Math.min(...xs) - 70, b = Math.max(...xs) + 70, c = Math.min(...ys) - 70, d = Math.max(...ys) + 70, k = Math.min(1.1, w / (b - a), h / (d - c)); view = { k, x: (w - (a + b) * k) / 2, y: (h - (c + d) * k) / 2 }; draw(); }
  const zoom = (by, x = area.clientWidth / 2, y = area.clientHeight / 2) => { const k = Math.min(1.8, Math.max(0.35, view.k * by)); view = { k, x: x - (x - view.x) * k / view.k, y: y - (y - view.y) * k / view.k }; draw(); };

  /* hands */
  const fingers = new Map(); let act = null, pull = null;
  const local = e => { const r = area.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, inside = ([x, y]) => ({ x: (x - view.x) / view.k, y: (y - view.y) / view.k });
  area.onpointerdown = e => { if (e.button) return; area.setPointerCapture(e.pointerId); const p = local(e); fingers.set(e.pointerId, p); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; act = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) }; pull = null; return; }
    const node = e.target.closest('.node'), ghost = e.target.closest('.ghost'), wire = e.target.closest('g[data-to]'); act = { from: p, last: p, moved: false, node: node && +node.dataset.id, ghost: ghost?.pick, wire: wire && +wire.dataset.to, out: !!e.target.closest('.out'), was: JSON.stringify(s.all) }; };
  area.onpointermove = e => { if (!fingers.has(e.pointerId) || !act) return; const p = local(e); fingers.set(e.pointerId, p);
    if (act.pinch) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(d / act.pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); act.pinch = d; return; }
    if (!act.moved && Math.hypot(p[0] - act.from[0], p[1] - act.from[1]) < 6) return; act.moved = true; const dx = p[0] - act.last[0], dy = p[1] - act.last[1]; act.last = p;
    if (act.out) { pull = { from: get(act.node), ...inside(p) }; pull.x += 44; } else if (act.node) { const n = get(act.node); n.x += dx / view.k; n.y += dy / view.k; } else if (!small) { view.x += dx; view.y += dy; } draw(); };
  const up = e => { if (!fingers.delete(e.pointerId) || !act) return; const a = act; if (a.pinch) { if (!fingers.size) act = null; return; } act = null;
    if (a.moved) { if (a.out) { const p = inside(local(e)), to = s.all.find(n => Math.hypot(n.x - p.x, n.y - p.y) < 62), from = pull?.from; pull = null; if (to && from && to !== from) { const was = JSON.stringify(s.all); if (board.join(s.all, from.id, to.id)) { past.push(was); keepIt(); tick(); } else shake(to.id); } else if (from && !to) { on = from.id; ring = true; } } else if (a.node) { past.push(a.was); keepIt(); } return draw(); }
    if (e.type === 'pointercancel') { pull = null; return draw(); } tick();
    if (a.ghost) return add(a.ghost); if (a.wire) return change(() => { get(a.wire).from = null; }); choose(a.node); };
  area.onpointerup = area.onpointercancel = up;
  const shake = id => setTimeout(() => plane.querySelector(`[data-id="${id}"]`)?.classList.add('no'), 0);
  function choose(id) { if (!id) { if (ring) ring = false; else on = null; return draw(); } if (on === id) ring = !ring; else { on = id; ring = true; } draw(); if (ring) see(id); }
  area.addEventListener('wheel', e => { if (small || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoom(Math.exp(-e.deltaY / 220), ...local(e)); }, { passive: false });
  area.addEventListener('click', e => { if (e.detail) return; const b = e.target; if (b.matches('.node')) choose(+b.dataset.id); if (b.matches('.ghost')) add(b.pick); }); // Enter or Space
  area.addEventListener('keydown', e => { const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (d && on) { e.preventDefault(); const n = get(on); n.x += d[0]; n.y += d[1]; keepIt(); draw(); } if ((e.key === 'Delete' || e.key === 'Backspace') && on) { e.preventDefault(); cut(); } if (e.key === 'Escape') { ring = false; draw(); } });

  /* the chosen chord */
  const set = d => change(() => Object.assign(get(on), d)), name = make('strong'), keys = notes(() => get(on)?.root, root => set({ root })), kinds = menu('Type', BOOK.map(b => b[0]), () => BOOK.findIndex(b => b[1] === get(on)?.kind), i => set({ kind: BOOK[i][1] }));
  const cut = () => { const from = get(on).from; change(() => { s.all = board.remove(s.all, on); on = from; ring = false; }); };
  const edit = make('div', { className: 'edit', hidden: true }, name, pad('Hear', () => play1(get(on))), keys, kinds, pad('Remove', cut));

  /* the panel */
  const moods = menu('Start from a mood', ['Choose…', ...MOODS], () => 0, i => { if (!i) return; stop(); change(() => { const id = next(); s.all = idea(MOODS[i - 1], s.all[0]?.root ?? 0).map((c, n) => ({ ...c, id: id + n, from: n ? id + n - 1 : null, x: n * 190, y: n % 2 ? -46 : 46 })); on = null; ring = false; }); fit(); });
  const move = stepper('Key', () => s.all.length ? ROOTS[(board.longest(s.all)[0] ?? s.all[0]).root] : '–', d => { if (s.all.length) change(() => s.all.forEach(n => { n.root = (n.root + d + 12) % 12; })); });
  const speed = dial(knob({ label: 'Tempo', count: 23, value: () => Math.round((s.tempo - 50) / 5), read: () => s.tempo + ' beats a minute', change: v => { s.tempo = 50 + v * 5; speed.show(); keepIt(); } }), 'Tempo', () => String(s.tempo));
  const undo = pad('Undo', () => { const p = past.pop(); if (p) { s.all = JSON.parse(p); if (!get(on)) { on = null; ring = false; } keepIt(); draw(); move.show(); } }), first = pad('Start with C', () => add({ root: 0, kind: '' }, null), 'wide');
  const file = pad('Save MIDI', async () => { const p = route(); if (!p.length) return; file.textContent = await save('chordyn.mid', midi(p.map(c => voice(c)), s.tempo), 'audio/midi') ? 'Saved' : 'Not saved'; setTimeout(() => { file.textContent = 'Save MIDI'; }, 1800); });
  const corner = make('div', { className: 'corner' }, ...[['−', 0.8, 'Zoom out'], ['+', 1.25, 'Zoom in']].map(([t, k, l]) => Object.assign(pad(t, () => zoom(k)), { ariaLabel: l })), pad('Fit', fit)), glass = make('div', { className: 'glass patch' }, area, hint, first, corner);
  const every = flip('Show every chord', () => all24, v => { all24 = v; if (on) ring = true; draw(); }), panel = make('div', { className: 'panel' }, go, ...(small ? [moods, undo] : [speed, move, moods, every, make('div', { className: 'side' }, undo, pad('Clear', () => { stop(); change(() => { s.all = []; on = null; ring = false; }); fit(); }), file)]));
  page.append(make('div', { className: 'unit wideunit' + (small ? ' little' : '') }, glass, ...(small ? [] : [edit]), panel));
  addEventListener('resize', () => { if (area.clientWidth) fit(); }); draw();
  return { add(chords) { let from = on ?? board.longest(s.all).at(-1)?.id ?? null; change(() => { for (const c of chords) { const id = next(); s.all.push({ id, root: c.root, kind: c.kind, ...board.spot(s.all, from), from }); from = id; } on = from; ring = false; }); fit(); }, panel, stop, leave: stop,
    enter() { const saved = JSON.stringify(store.get('board')?.all ?? s.all); if (saved !== JSON.stringify(s.all)) { s.all = JSON.parse(saved); on = null; ring = false; fresh = true; } if (fresh || small) { fresh = false; fit(); } } };
}
