// One sound engine for the whole app: phones allow only a few.
let ctx;
export const audio = () => ctx ??= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
// Only from a tap or key press: browsers keep sound off until then.
export const awaken = () => { if (audio().state !== 'running') audio().resume().catch(() => {}); };
// A steady beat. Sound is planned a moment ahead on the audio clock, so a busy page never makes it stumble.
export function clock(tempo, each, onStep) {
  awaken(); const c = audio(); let step = 0, next = c.currentTime + 0.06, on = true;
  const id = setInterval(() => { while (next < c.currentTime + 0.14) { each(step, Math.max(0, next - c.currentTime)); const s = step; if (onStep) setTimeout(() => { if (on) onStep(s); }, (next - c.currentTime) * 1000); step++; next += 60 / tempo(); } }, 25);
  return () => { on = false; clearInterval(id); };
}
let noise;
const hiss = () => { if (!noise) { const c = audio(); noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
// A burst of noise through a filter, and a falling tone: everything a click or a drum is made of.
export function burst({ at = 0, long = 0.02, loud = 0.2, type = 'bandpass', freq = 2000, q = 1 }) {
  const c = audio(), t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random() * 0.3, long + 0.02);
}
export function tone({ at = 0, long = 0.05, loud = 0.2, from = 200, to = from, type = 'sine' }) {
  const c = audio(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long * 0.6);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(c.destination); o.start(t); o.stop(t + long + 0.02);
}
export const kick = at => { tone({ at, long: 0.28, loud: 0.8, from: 150, to: 42 }); burst({ at, long: 0.012, loud: 0.25, freq: 1800 }); };
export const snare = at => { burst({ at, long: 0.16, loud: 0.42, type: 'highpass', freq: 1500 }); tone({ at, long: 0.09, loud: 0.3, from: 220, to: 160 }); };
export const hat = at => burst({ at, long: 0.045, loud: 0.16, type: 'highpass', freq: 7500 });
export const block = (at, high) => tone({ at, long: 0.07, loud: high ? 0.5 : 0.28, from: high ? 1250 : 820 });
