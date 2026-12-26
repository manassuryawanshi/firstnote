// A real acoustic guitar, one recording for every third fret. Until the recordings are here, a string made from noise and a feedback delay (Karplus-Strong) plays instead.
import { audio, awaken } from './audio.js';
const FILES = { D2: 38, E2: 40, G2: 43, As2: 46, Cs3: 49, E3: 52, G3: 55, As3: 58, Cs4: 61, E4: 64, G4: 67, As4: 70, Cs5: 73 };
let ctx, out, loading; const made = new Map(), taken = new Map(), ringing = [];
function start() {
  ctx = audio();
  const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -14; squeeze.ratio.value = 3; squeeze.attack.value = 0.012; squeeze.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = 0.62;
  const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 1500; air.gain.value = 7; out.connect(air).connect(squeeze); // the recordings are dark, and a phone's speaker has no bass to carry them
  // A small warm room: its noise loses the treble first, as wood and curtains do.
  const len = ctx.sampleRate * 1.8, room = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let v = 0; for (let i = 0; i < len; i++) { v += ((Math.random() * 2 - 1) - v) * (0.5 - 0.4 * i / len); d[i] = v * (1 - i / len) ** 4; } }
  const reverb = ctx.createConvolver(), wet = ctx.createGain(); reverb.buffer = room; wet.gain.value = 0.2; air.connect(reverb).connect(wet).connect(squeeze);
}
// Gets the recordings. Safe to call before any tap.
export const load = () => loading ??= (start(), Promise.all(Object.entries(FILES).map(async ([name, midi]) => {
  try {
    const res = await fetch(new URL(`audio/guitar/${name}.mp3`, import.meta.url)); if (!res.ok) throw new Error(res.status);
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer()), d = buffer.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.02) i++;
    taken.set(midi, { buffer, from: Math.max(0, i / buffer.sampleRate - 0.004) }); // the file format adds a little silence
  } catch (e) { console.warn('Guitar recording missing:', name, e); } // the nearest one plays instead
})));
function string(midi) {
  if (made.has(midi)) return made.get(midi);
  const rate = ctx.sampleRate, f = 440 * 2 ** ((midi - 69) / 12), period = rate / f - 0.5, n = Math.floor(period), frac = period - n;
  const len = Math.floor(rate * 3), b = ctx.createBuffer(1, len, rate), d = b.getChannelData(0), keep = 0.5 ** (1 / (f * (midi < 60 ? 1.1 : 0.75)));
  let last = 0; for (let i = 0; i <= n + 1; i++) { last += ((Math.random() * 2 - 1) - last) * 0.25; d[i] = last; } // softened noise is a fingertip, not a pick
  for (let i = n + 2; i < len; i++) { const a = d[i - n] * (1 - frac) + d[i - n - 1] * frac, z = d[i - n - 1] * (1 - frac) + (d[i - n - 2] ?? 0) * frac; d[i] = keep * 0.5 * (a + z); }
  let top = 0; for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(d[i]));
  const fade = rate * 0.4; for (let i = 0; i < len; i++) d[i] = d[i] / top * Math.min(1, (len - i) / fade, i / 40);
  made.set(midi, b); return b;
}
// Only call from a tap, click or key press: browsers keep sound off until then.
export function wake() { load(); awaken(); }
export function pluck(midi, force = 0.7, delay = 0) {
  if (!ctx) return;
  const src = ctx.createBufferSource(), amp = ctx.createGain(), tone = ctx.createBiquadFilter(), t = ctx.currentTime + delay;
  let near = null; for (const m of taken.keys()) if (near === null || Math.abs(m - midi) < Math.abs(near - midi)) near = m;
  const real = taken.get(near); src.buffer = real?.buffer ?? string(midi); if (real) src.playbackRate.value = 2 ** ((midi - near) / 12);
  tone.type = 'lowpass'; tone.frequency.value = real ? 1800 + force * force * 7000 : 700 + force * force * 3000; amp.gain.value = force * 0.7 * (0.93 + Math.random() * 0.12); // no two strokes are the same
  src.connect(tone).connect(amp).connect(out); src.start(t, real?.from ?? 0);
  // The same string cannot ring twice, and a guitar has only six.
  for (const v of ringing.filter((v, i) => v.midi === midi || i < ringing.length - 11)) { v.amp.gain.setTargetAtTime(0, t, 0.05); v.src.stop(t + 0.4); ringing.splice(ringing.indexOf(v), 1); }
  const voice = { midi, amp, src }; ringing.push(voice); src.onended = () => { const i = ringing.indexOf(voice); if (i >= 0) ringing.splice(i, 1); };
}
export const strum = (notes, force = 0.75) => notes.forEach((n, i) => pluck(n, force * (0.92 + 0.08 * i / notes.length), i * 0.028));
