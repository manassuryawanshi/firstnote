// The hardware: a knob with a ring of lights. Drag it, use the arrow keys, or tap it to open its panel.
import { tick } from './click.js';
const point = (r, a) => { const t = (a - 90) * Math.PI / 180; return `${(50 + r * Math.cos(t)).toFixed(2)} ${(50 + r * Math.sin(t)).toFixed(2)}`; };
const mod = (v, n) => ((v % n) + n) % n;
// Going round: any value from 0, back to the start after `count`. Otherwise it stops at both ends.
export const turn = (value, by, count, round) => round ? mod(value + by, count) : Math.min(count - 1, Math.max(0, value + by));
export function knob({ label, count, round = false, value, read, change, tap }) {
  const e = document.createElement('div'), span = round ? 360 : 280, from = round ? 0 : -140, step = span / (round ? count : count - 1), gap = round ? 3 : 2.5;
  e.className = 'knob'; e.tabIndex = 0; e.setAttribute('role', 'slider'); e.ariaLabel = label; e.ariaValueMin = 0; e.ariaValueMax = count - 1;
  e.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${Array.from({ length: count }, (_, i) => { const a = from + i * step; return `<path d="M${point(46, a - step / 2 + gap)}A46 46 0 0 1 ${point(46, a + step / 2 - gap)}"/>`; }).join('')}</svg><b><i></i></b>`;
  const arcs = [...e.querySelectorAll('path')], cap = e.querySelector('b'); let angle = 0, seen = value();
  e.show = () => { const v = value(); angle += (round ? mod(v - seen + count / 2, count) - count / 2 : v - seen) * step; seen = v; cap.style.setProperty('--a', angle + 'deg'); arcs.forEach((p, i) => p.classList.toggle('on', round ? i === v : i <= v)); e.ariaValueNow = v; e.ariaValueText = read(); };
  angle = from + seen * step; const go = by => { const v = turn(value(), by, count, round); if (v !== value()) { change(v); e.show(); tick(); } };
  let at = null, left = 0, moved = false;
  e.onpointerdown = d => { if (d.button) return; e.setPointerCapture(d.pointerId); at = [d.clientX, d.clientY]; left = 0; moved = false; };
  e.onpointermove = d => { if (!at) return; left += d.clientX - at[0] - (d.clientY - at[1]); at = [d.clientX, d.clientY]; const n = Math.trunc(left / 14); if (n) { moved = true; left -= n * 14; go(n); } };
  e.onpointerup = () => { if (at && !moved) tap?.(); at = null; }; e.onpointercancel = () => { at = null; };
  e.onkeydown = d => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[d.key]; if (by) { d.preventDefault(); go(by); } if (d.key === 'Enter') tap?.(); };
  e.show(); return e;
}
