// One glowing string down the whole of Home. It leaves the search bar and runs through every `slot`, where it becomes the tool:
// the line you sing, a cable, six guitar strings, a string to tune, the way through the course.
// Between two tools it winds through real depth: far behind the page, then past the reader. Inside a tool it is always flat, so it meets the page exactly.
import { calm } from './kit.js';
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, rgba = (c, a) => `rgba(${c.join()},${a})`, pale = c => c.map(v => Math.round(v + (255 - v) * 0.72));
export const COLORS = { amber: [255, 150, 30], green: [20, 235, 90], pink: [255, 40, 105], blue: [70, 125, 255] };
/* The path as points a few pixels apart. Slots run left to right, then right to left, with a wide turn between them. */
export function route(start, slots, end, w) {
  const out = [], put = (x, y, slot, u) => { const p = out.at(-1); out.push({ x, y, slot, u, at: p ? p.at + Math.hypot(x - p.x, y - p.y) : 0 }); }, turn = w * 0.17;
  const curve = (a, b, c, d) => { const n = Math.max(8, Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / 9)); for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; put(s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0], s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1], -1, 0); } };
  let from = start, way = [0, 1];
  slots.forEach((s, i) => { const right = i % 2 === 0, a = [right ? s.x0 : s.x1, s.y], b = [right ? s.x1 : s.x0, s.y], dy = a[1] - from[1], lean = right ? -turn : turn;
    if (way[1]) { const side = [Math.max(-20, a[0] - turn * 0.5), from[1] + dy * 0.42]; curve(from, [from[0], from[1] + dy * 0.3], [side[0], side[1] - dy * 0.3], side); curve(side, [side[0], side[1] + dy * 0.3], [a[0] + lean * 0.6, a[1]], a); } // out to the side first, so it does not cross the words
    else curve(from, [from[0] + way[0] * turn, from[1]], [a[0] + lean, a[1]], a); const n = Math.ceil(Math.abs(b[0] - a[0]) / 7); for (let k = 0; k <= n; k++) put(a[0] + (b[0] - a[0]) * k / n, s.y, i, k / n); from = b; way = [right ? 1 : -1, 0]; });
  if (end) { const side = [way[0] > 0 ? Math.min(w + 14, from[0] + turn * 0.6) : Math.max(-14, from[0] - turn * 0.6), from[1] + (end[1] - from[1]) * (w > 640 ? 0.6 : 0.82)], dy = end[1] - from[1]; curve(from, [side[0] + way[0] * turn * 0.2, from[1]], [side[0], side[1] - dy * 0.3], side); curve(side, [side[0], end[1]], [end[0] + way[0] * w * 0.3, end[1]], end); } return deepen(out, w);
}
// Gives every free stretch a coil. z is 0 on the page, 1 at the reader's face, and below 0 behind the page.
function deepen(pts, w) {
  let i = 0, n = 0; while (i < pts.length) { if (pts[i].slot >= 0) { pts[i++].z = 0; continue; } const from = i; while (i < pts.length && pts[i].slot < 0) i++; const long = pts[i - 1].at - pts[from].at, way = n++ % 2 ? -1 : 1;
    for (let k = from; k < i; k++) { const p = pts[k], t = (p.at - pts[from].at) / (long || 1), swell = calm || long < 500 ? 0 : Math.sin(Math.PI * t) ** 2, turn = 2 * Math.PI * 1.5 * t; const near = (1 - Math.cos(turn)) / 2; p.x += (w / 2 - p.x) * swell * near * 0.85 + swell * way * w * 0.18 * Math.sin(turn); /* across the middle only when near, so the thin far part stays beside the words */ p.z = swell * (0.12 - 1.15 * Math.cos(turn)); } }
  return pts;
}
export function thread(home, canvas, start, end) {
  const pen = canvas.getContext('2d'); let slots = [], pts = [], r = 1, W = 0, H = 0, vh = 0, top = 0, head = 0, goal = 0, frame = 0, last = 0, pulses = [], high = [];
  function layout() {
    if (!home.offsetWidth || !slots.length) return; const o = home.getBoundingClientRect(), box = e => { const b = e.getBoundingClientRect(); return { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height }; };
    W = home.offsetWidth; vh = innerHeight; r = Math.min(devicePixelRatio, W > 640 ? 1.5 : 2); H = Math.min(home.offsetHeight, Math.round(vh * 1.6)); canvas.width = W * r; canvas.height = H * r; canvas.style.height = H + 'px';
    for (const s of slots) { const b = box(s.el); s.x0 = b.x; s.x1 = b.x + b.w; s.y = b.y + b.h / 2; s.h = b.h; } const a = box(start), z = box(end);
    pts = route([a.x + a.w / 2, a.y + a.h], slots, [z.x + z.w / 2, z.y], W); let m = 0; high = pts.map(p => m = Math.max(m, p.y)); slots.forEach((s, i) => { s.from = pts.find(p => p.slot === i).at; s.to = pts.findLast(p => p.slot === i).at; }); move(true);
  }
  function move(force) {
    if (!pts.length || home.hidden) return; const y = scrollY, need = y < top + vh * 0.04 || y + vh > top + H - vh * 0.04; if (force === true || need) { top = Math.max(0, Math.min(home.offsetHeight - H, y - vh * 0.3)); canvas.style.transform = `translateY(${top}px)`; draw(0); }
    let lo = 0, hi = high.length; const line = y + vh * 0.9; while (lo < hi) { const mid = lo + hi >> 1; high[mid] <= line ? lo = mid + 1 : hi = mid; } goal = y < 8 ? 0 : y + vh >= document.documentElement.scrollHeight - 4 ? pts.at(-1).at : pts[Math.max(0, lo - 1)].at; if (calm) head = goal; run();
  }
  const run = () => { if (!frame && !home.hidden && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  function tick(now) {
    frame = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; let busy = false;
    const gap = goal - head; if (Math.abs(gap) > 1) { const step = gap * (1 - Math.exp(-dt * 4)); head += Math.sign(gap) * Math.min(Math.abs(gap), Math.abs(step) + 260 * dt); busy = true; }
    for (const s of slots) {
      const run = Math.min(1, Math.max(0, (head - s.from) / (s.to - s.from))); if (run !== s.run) { s.run = run; s.reach?.(run); }
      for (const l of s.lines) { l.t += dt; if (l.wait > 0) { l.wait -= dt; if (l.wait <= 0) { l.t = 0; l.amp = l.next; } busy = true; } if (l.amp * Math.exp(-l.t * 2.1) > 0.25) busy = true; else l.amp = 0; }
      for (const [k, to] of [['sag', 'sagTo'], ['spot', 'spotTo'], ['lit', 'litTo']]) if (Math.abs(s[to] - s[k]) > 0.002) { s[k] += (s[to] - s[k]) * (1 - Math.exp(-dt * (k === 'spot' ? 14 : 9))); busy = true; }
    }
    pulses = pulses.filter(p => (p.at += 1500 * dt) < Math.min(head, p.end)); if (pulses.length) busy = true;
    draw(); if (busy) run(); else last = 0;
  }
  // How far a string is off its line at u (0 to 1).
  const off = (s, l, u) => (calm ? 0 : l.amp * Math.exp(-l.t * 2.1) * Math.sin(Math.PI * u * l.n) * Math.cos(l.t * 58)) + s.sag * Math.sin(Math.PI * u);
  function draw() {
    pen.setTransform(r, 0, 0, r, 0, -top * r); pen.clearRect(0, top, W, H); const seen = p => p.y > top - 80 && p.y < top + H + 80, eye = scrollY + vh / 2, put = p => { const k = 1 / (1 - p.z * 0.68); return { x: W / 2 + (p.x - W / 2) * k, y: eye + (p.y - eye) * k, k }; }, stops = [[pts[0].y, COLORS.amber], ...slots.map(s => [s.y, s.color])];
    // the light each tool throws on the wall behind it
    pen.globalCompositeOperation = 'lighter';
    for (const s of slots) { const rad = Math.max(W * 0.62, vh * 0.75); if (!s.run || s.wall === 0 || s.y + rad < top || s.y - rad > top + H) continue; const beat = Math.max(...s.lines.map(l => l.amp / 16 * Math.exp(-l.t * 2.1))), a = s.run * ((s.wall ?? 0.27) + 0.2 * Math.min(1, beat) + 0.1 * s.lit), g = pen.createRadialGradient(W / 2, s.y, 0, W / 2, s.y, rad);
      for (const [p, k] of [[0, 1], [0.2, 0.78], [0.42, 0.42], [0.65, 0.16], [0.85, 0.035], [1, 0]]) g.addColorStop(p, rgba(s.color, a * k)); pen.fillStyle = g; pen.fillRect(0, s.y - rad, W, rad * 2); }
    const tint = f => { const g = pen.createLinearGradient(0, top, 0, top + H); let was = null; for (const [y, c] of stops) { const p = (y - top) / H; if (was && p > 0 && was[0] < 0) { const k = -was[0] / (p - was[0]); g.addColorStop(0, f(was[1].map((v, i) => Math.round(v + (c[i] - v) * k)))); } if (was && was[0] < 1 && p > 1) { const k = (1 - was[0]) / (p - was[0]); g.addColorStop(1, f(was[1].map((v, i) => Math.round(v + (c[i] - v) * k)))); } if (p >= 0 && p <= 1) g.addColorStop(p, f(c)); was = [p, c]; } if (was && was[0] < 0) g.addColorStop(0, f(was[1])); return g; };
    const coat = tint(c => rgba(c, 1)), core = tint(c => rgba(pale(c), 1)); pen.lineCap = 'butt'; pen.lineJoin = 'round';
    const stroke = (list, thin, loud) => { if (list.length < 2) return; pen.beginPath(); list.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y)); for (const [w, a, c] of [[34, 0.045, coat], [16, 0.1, coat], [7, 0.34, coat], [2.4, 0.95, core]]) { pen.lineWidth = w * thin; pen.globalAlpha = Math.min(1, a * loud); pen.strokeStyle = c; pen.stroke(); } pen.globalAlpha = 1; };
    // A stretch with depth is a ribbon: near parts are wide and out of focus, far parts are thin and dim.
    const ribbon = list => { if (list.length < 2) return; for (const [w, a, c] of [[64, 0.014, coat], [50, 0.018, coat], [38, 0.024, coat], [28, 0.032, coat], [20, 0.045, coat], [13, 0.08, coat], [7, 0.32, coat], [2.4, 0.95, core]]) { const sharp = w < 10, left = [], right = [];
      list.forEach((p, i) => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, far = Math.max(0, p.k - 1), wide = w * p.k * (sharp ? Math.max(0, 1 - far * 0.42) : 1 + far * 0.5) / 2; left.push([p.x - dy / l * wide, p.y + dx / l * wide]); right.unshift([p.x + dy / l * wide, p.y - dx / l * wide]); });
      pen.beginPath(); [...left, ...right].forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y)); pen.globalAlpha = a; pen.fillStyle = c; pen.fill(); } pen.globalAlpha = 1; };
    let i = 0; while (i < pts.length && pts[i].at <= head) { const k = pts[i].slot, list = []; const from = i; while (i < pts.length && pts[i].slot === k && pts[i].at <= head) i++; if (i === from) break; const own = pts.slice(from, i); if (pts[i] && pts[i].at <= head) own.push(k < 0 ? pts[i] : pts[i - 1]); if (k < 0) { const flat = own.map(put); if (flat.some(seen)) ribbon(flat); continue; } if (!own.some(seen)) continue; const s = slots[k];
      s.lines.forEach((l, n) => { const spread = s.lines.length > 1 ? (n - (s.lines.length - 1) / 2) * s.h / s.lines.length : 0, beat = l.amp / 14 * Math.exp(-l.t * 2.1); stroke(own.map(p => [p.x, p.y + spread * smooth(0, 0.09, p.u) * (1 - smooth(0.91, 1, p.u)) + off(s, l, p.u)]), s.lines.length > 1 ? 0.62 + n * 0.1 : 1, (l.off ? 0.3 : 1) * (1 + Math.min(1.4, beat) + s.lit * 0.6)); });
      if (s.lit > 0.02 && s.run === 1) blob(s.x0 + (s.x1 - s.x0) * s.spot, s.y + off(s, s.lines[0], s.spot), s.color, s.lit); }
    const tip = pts.findLast(p => p.at <= head); if (tip && head > 0 && Math.abs(goal - head) > 30) blob(put(tip).x, put(tip).y, stops.findLast(([y]) => y <= tip.y + 60)?.[1] ?? COLORS.amber, 1); // the running end
    for (const p of pulses) { const q = pts.findLast(x => x.at <= p.at); if (q && seen(put(q))) blob(put(q).x, put(q).y, p.color, 0.8); } pen.globalCompositeOperation = 'source-over';
  }
  function blob(x, y, c, a) { const g = pen.createRadialGradient(x, y, 0, x, y, 70); g.addColorStop(0, rgba(pale(c), 0.95 * a)); g.addColorStop(0.07, rgba(pale(c), 0.8 * a)); g.addColorStop(0.16, rgba(c, 0.42 * a)); g.addColorStop(1, rgba(c, 0)); pen.fillStyle = g; pen.fillRect(x - 70, y - 70, 140, 140); }

  addEventListener('scroll', () => move(), { passive: true }); addEventListener('resize', layout); document.addEventListener('visibilitychange', run); new ResizeObserver(layout).observe(home);
  // Passing over a string with the mouse moves it, without a sound.
  let was = null; addEventListener('pointermove', e => { if (home.hidden) return; const y = e.clientY + scrollY, x = e.clientX; if (was !== null) for (const s of slots) if (s.run === 1 && s.h < 400 && x > s.x0 && x < s.x1) s.lines.forEach((l, n) => { const own = s.y + (s.lines.length > 1 ? (n - (s.lines.length - 1) / 2) * s.h / s.lines.length : 0); if ((was - own) * (y - own) < 0 && l.amp * Math.exp(-l.t * 2) < 5) { l.amp = 7; l.t = 0; l.n = 1; run(); } }); was = y; });
  return { layout, get frame() { return { head, goal, slots: slots.map(s => s.run) }; },
    slot(el, color, { lines = 1, reach, wall } = {}) { const s = { el, color, wall, reach, run: 0, sag: 0, sagTo: 0, spot: 0, spotTo: 0, lit: 0, litTo: 0, lines: Array.from({ length: lines }, () => ({ amp: 0, next: 0, wait: 0, t: 0, n: 1, off: false })) }; slots.push(s);
      return { s, pluck(amp = 14, line = 0, delay = 0, n = 1) { const l = s.lines[line]; l.next = amp; l.n = n; if (delay) l.wait = delay; else { l.amp = amp; l.t = 0; } run(); }, spot(u) { if (u === null) s.litTo = 0; else { if (!s.litTo) s.spot = u; s.spotTo = u; s.litTo = 1; } run(); }, sag(px) { s.sagTo = px; run(); }, color(c) { s.color = c; run(); }, send() { if (!calm) pulses.push({ at: s.to, end: s.to + 900, color: s.color }); run(); } }; } };
}
