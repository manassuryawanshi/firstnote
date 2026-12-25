// The strings of the guitar in the photo run out of the picture and under the words. Crossing them moves them, pressing plays them.
import { make, calm } from './kit.js';
import { wake, pluck } from './pluck.js';
const OPEN = [40, 45, 50, 55, 59, 64], N = 90; // low E is on top, as the player sees it
export function note(box) {
  const pic = box.querySelector('.pic'), gap = box.querySelector('.gap'), canvas = make('canvas', { ariaHidden: 'true' }), g = canvas.getContext('2d');
  const wires = OPEN.map(midi => ({ midi, age: 9, amp: 0, at: 0.5, way: 1, path: [] }));
  let W = 0, H = 0, frame = 0, last = 0, drawn = calm ? 1 : 0, began = 0, was = null, held = false, ink = null;
  box.prepend(canvas); if (!calm) box.classList.add('dark');
  function fit() {
    const o = box.getBoundingClientRect(), p = pic.getBoundingClientRect(), r = gap.getBoundingClientRect(); if (!o.width) return;
    W = o.width; H = o.height; const d = Math.min(2, devicePixelRatio); canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    const px = p.left - o.left, py = p.top - o.top, k = p.width / 900, side = r.left > p.right - 1, y0 = r.top - o.top, step = r.height / 7;
    wires.forEach((w, i) => {
      const y = y0 + step * (i + 1); if (!side) { w.path = Array.from({ length: N + 1 }, (_, j) => [W * j / N, y]); return; } // on a phone the photo sits above, so they cross the page
      // The neck of the guitar: past the hand at 745, over the nut at 817, out of the picture at 900.
      const a = [px + 745 * k, py + (804 + i * 6.6) * k], b = [px + 900 * k, py + (757 + i * 8) * k], dir = [b[0] - a[0], b[1] - a[1]], end = [Math.max(r.left - o.left + r.width * 0.45, b[0] + 160), y];
      w.path = Array.from({ length: N + 1 }, (_, j) => { let s = j / N; if (s < 0.12) { s /= 0.12; return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; }
        if (s > 0.7) return [end[0] + (W - end[0]) * (s - 0.7) / 0.3, y]; s = (s - 0.12) / 0.58; const q = 1 - s, c = [b[0] + dir[0], b[1] + dir[1]], e = [end[0] - (end[0] - b[0]) * 0.5, y];
        return [0, 1].map(n => q ** 3 * b[n] + 3 * q * q * s * c[n] + 3 * q * s * s * e[n] + s ** 3 * end[n]); });
    });
    const x0 = wires[0].path[0][0]; ink = g.createLinearGradient(x0, 0, W, 0); for (const [at, c] of side ? [[0, '#ff9d2e00'], [0.12, '#ff9d2e'], [0.45, '#ff2e78'], [0.72, '#3b7bff'], [1, '#2bff6a']] : [[0, '#ff9d2e'], [0.35, '#ff2e78'], [0.68, '#3b7bff'], [1, '#2bff6a']]) ink.addColorStop(at, c);
    draw();
  }
  function draw() {
    g.clearRect(0, 0, W, H); g.strokeStyle = ink; g.lineJoin = 'round';
    wires.forEach((w, i) => {
      const lit = w.age < 4 ? Math.exp(-w.age * 1.1) * w.amp : 0, to = Math.floor(N * drawn); g.beginPath();
      for (let j = 0; j <= to; j++) { const s = j / N, bend = lit && !calm ? 9 * lit * w.way * (Math.sin(Math.PI * s) * Math.cos(w.age * 34) + 0.45 * Math.sin(2 * Math.PI * s) * Math.cos(w.age * 68) + 0.3 * Math.sin(3 * Math.PI * s) * Math.cos(w.age * 101)) : 0; g[j ? 'lineTo' : 'moveTo'](w.path[j][0], w.path[j][1] + bend); }
      const thick = 1.9 - i * 0.2; for (const [wide, a] of [[16, 0.03 + lit * 0.13], [7, 0.08 + lit * 0.25], [thick, 0.6 + lit * 0.4]]) { g.lineWidth = wide; g.globalAlpha = Math.min(1, a); g.stroke(); }
      if (lit > 0.15) { g.globalAlpha = Math.min(0.85, lit); g.lineWidth = thick * 0.7; g.strokeStyle = '#fff6ea'; g.stroke(); g.strokeStyle = ink; }
    });
  }
  function tick(ms) { const dt = Math.min(0.25, (ms - last) / 1000); last = ms; frame = 0; if (began) drawn = Math.max(0, Math.min(1, (ms - began) / 1100)); for (const w of wires) w.age += dt; draw(); if (began && drawn < 1 || wires.some(w => w.age < 4)) run(); }
  function run() { if (!frame && !box.closest('[hidden]')) frame = requestAnimationFrame(t => { if (t - last > 400) last = t - 16; tick(t); }); }
  function hit(w, way, force, loud) { w.age = 0; w.amp = force; w.way = way; if (loud) pluck(w.midi, 0.35 + force * 0.45); run(); }
  function strum(loud) { wires.forEach((w, i) => setTimeout(() => hit(w, 1, 0.9, loud), i * 34)); }
  const under = (w, x) => { const p = w.path; if (x < p[0][0]) return null; const j = p.findIndex(q => q[0] >= x); return j < 0 ? null : p[j][1]; };
  const spot = e => { const o = box.getBoundingClientRect(); return [e.clientX - o.left, e.clientY - o.top]; };
  box.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; const [x, y] = spot(e), p = pic.getBoundingClientRect(); pic.style.setProperty('--sx', e.clientX - p.left + 'px'); pic.style.setProperty('--sy', e.clientY - p.top + 'px');
    if (was) for (const w of wires) { const a = under(w, was[0]), b = under(w, x); if (a !== null && b !== null && (was[1] - a) * (y - b) < 0) hit(w, Math.sign(y - was[1]) || 1, Math.min(1, 0.4 + Math.abs(y - was[1]) / 50), held); }
    was = [x, y];
  });
  box.addEventListener('pointerleave', () => { was = null; pic.style.removeProperty('--sx'); pic.style.removeProperty('--sy'); });
  box.addEventListener('pointerdown', e => { const [x, y] = spot(e), a = under(wires[0], x), b = under(wires[5], x); if (e.target.closest('a,button') || a === null || y < a - 14 || y > b + 14) return; wake(); if (e.pointerType === 'mouse') { e.preventDefault(); held = true; const w = wires.reduce((m, w) => Math.abs(under(w, x) - y) < Math.abs(under(m, x) - y) ? w : m); hit(w, 1, 0.9, true); } });
  box.addEventListener('click', e => { const [x, y] = spot(e), a = under(wires[0], x); if (e.pointerType === 'touch' && !e.target.closest('a,button') && a !== null && y > a - 14 && y < under(wires[5], x) + 14) { wake(); strum(true); } }); // a tap, not the start of a scroll
  addEventListener('pointerup', () => { held = false; });
  box.querySelector('.strum').onclick = () => { wake(); strum(true); };
  new ResizeObserver(fit).observe(box);
  // The stage lights come on, once, when the reader arrives.
  const eye = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; eye.disconnect(); box.classList.replace('dark', 'live'); if (!calm) began = performance.now(); run(); if (!calm) setTimeout(() => strum(false), 1150); }, { threshold: 0.3 }); eye.observe(box);
}
