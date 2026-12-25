// A plucked string made from noise and a feedback delay (Karplus-Strong), so there is nothing to download.
import { audio, awaken } from './audio.js';
let ctx, out; const made = new Map();
function start() {
  ctx = audio();
  const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -16; squeeze.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = 0.55; out.connect(squeeze);
  const len = ctx.sampleRate * 2, room = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4; }
  const reverb = ctx.createConvolver(), wet = ctx.createGain(); reverb.buffer = room; wet.gain.value = 0.22; out.connect(reverb).connect(wet).connect(squeeze);
}
function string(midi) {
  if (made.has(midi)) return made.get(midi);
  const rate = ctx.sampleRate, f = 440 * 2 ** ((midi - 69) / 12), period = rate / f - 0.5, n = Math.floor(period), frac = period - n;
  const len = Math.floor(rate * 3), b = ctx.createBuffer(1, len, rate), d = b.getChannelData(0), keep = 0.5 ** (1 / (f * (midi < 60 ? 1.1 : 0.75)));
  let last = 0; for (let i = 0; i <= n + 1; i++) { last += ((Math.random() * 2 - 1) - last) * 0.55; d[i] = last; } // softened noise is a fingertip, not a pick
  for (let i = n + 2; i < len; i++) { const a = d[i - n] * (1 - frac) + d[i - n - 1] * frac, z = d[i - n - 1] * (1 - frac) + (d[i - n - 2] ?? 0) * frac; d[i] = keep * 0.5 * (a + z); }
  let top = 0; for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(d[i]));
  const fade = rate * 0.4; for (let i = 0; i < len; i++) d[i] = d[i] / top * Math.min(1, (len - i) / fade, i / 40);
  made.set(midi, b); return b;
}
// Only call from a tap, click or key press: browsers keep sound off until then.
export function wake() { if (!ctx) start(); awaken(); }
export function pluck(midi, force = 0.7, delay = 0) {
  if (!ctx) return;
  const src = ctx.createBufferSource(), amp = ctx.createGain(), tone = ctx.createBiquadFilter();
  src.buffer = string(midi); tone.type = 'lowpass'; tone.frequency.value = 900 + force * force * 7000; amp.gain.value = force * 0.7;
  src.connect(tone).connect(amp).connect(out); src.start(ctx.currentTime + delay);
}
export const strum = (notes, force = 0.75) => notes.forEach((n, i) => pluck(n, force, i * 0.028));
