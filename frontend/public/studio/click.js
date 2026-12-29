// The sound of the hardware itself: rubber pads, clicking knobs, the little switch. Quiet, and silent in Clean view.
import { awaken, burst, tone } from './audio.js';
import { again, press, store } from './kit.js';
let on = store.get('clicks') ?? true, last = 0;
const may = () => { if (!on || document.body.classList.contains('pure')) return false; awaken(); return true; };
export const tick = () => { const now = performance.now(); if (now - last < 18 || !may()) return; last = now; burst({ long: 0.007, loud: 0.3, freq: 3600, q: 2.5 }); tone({ long: 0.014, loud: 0.055, from: 1500, to: 900, type: 'triangle' }); };
const down = () => { if (may()) { burst({ long: 0.014, loud: 0.26, type: 'lowpass', freq: 1300 }); tone({ long: 0.055, loud: 0.17, from: 165, to: 80 }); } };
const up = () => { if (may()) { burst({ long: 0.009, loud: 0.12, freq: 2600 }); tone({ long: 0.025, loud: 0.05, from: 260, to: 200 }); } };
export const stomp = () => { if (may()) { burst({ long: 0.02, loud: 0.34, freq: 1500, q: 0.8 }); tone({ long: 0.09, loud: 0.3, from: 130, to: 55 }); burst({ at: 0.045, long: 0.012, loud: 0.16, freq: 3000 }); } };
export const bell = () => { awaken(); tone({ long: 0.5, loud: 0.09, from: 1318.5 }); tone({ at: 0.09, long: 0.8, loud: 0.08, from: 1975.5 }); };
export const clicks = value => { if (value !== undefined) { on = value; store.set('clicks', on); } return on; };
let pressed = null;
press(window, e => { const b = e.target.closest?.('.pad,#head nav a'); if (!b || b.disabled) return; if (e.type === 'pointerdown') pressed = b; else if (b.matches('.pad')) again(b, 'hit'); b.classList.contains('stomp') ? stomp() : down(); }, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (pressed) up(); pressed = null; }, true);
addEventListener('keydown', e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.pad,#head nav a')) down(); }, true);
press(window, e => { if (e.target.closest?.('.soft')) tick(); }, true);
