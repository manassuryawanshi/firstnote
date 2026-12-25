// Real piano samples, and how loud each one is over time, so the light can follow the sound.
import { audio, awaken } from './audio.js';
const FILES = ['C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4', 'Fs4', 'A4', 'C5', 'Ds5', 'Fs5', 'A5'];
const STEP = 0.03; // seconds per loudness reading
const samples = new Map(); // midi -> { buffer, env }
let ctx, out;

function start() {
  ctx = audio();
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -14; squeeze.ratio.value = 3;
  squeeze.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = 2.6; out.connect(squeeze);
  // A small room, made from fading noise.
  const len = ctx.sampleRate * 1.6, room = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.5; }
  const reverb = ctx.createConvolver(), wet = ctx.createGain();
  reverb.buffer = room; wet.gain.value = 0.16;
  out.connect(reverb).connect(wet).connect(squeeze);
}

function loudness(buffer) {
  const d = buffer.getChannelData(0), n = Math.floor(buffer.sampleRate * STEP), env = [];
  for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let j = i; j < i + n; j += 4) s += d[j] * d[j]; env.push(Math.sqrt(s)); }
  const top = Math.max(...env);
  return env.map(v => v / top);
}

let loading;
export const load = () => loading ??= fetchAll();
async function fetchAll() {
  start();
  const list = FILES.map((name, i) => ({ name, midi: 48 + i * 3 })).sort((a, b) => Math.abs(a.midi - 62) - Math.abs(b.midi - 62));
  const get = async ({ name, midi }) => {
    try {
      const res = await fetch(new URL(`audio/${name}.mp3`, import.meta.url));
      if (!res.ok) throw new Error(res.status);
      const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      samples.set(midi, { buffer, env: loudness(buffer) });
    } catch (e) { console.warn('Piano sample missing:', name, e); } // the nearest loaded sample plays instead
  };
  await Promise.all(list.slice(0, 3).map(get)); // the middle of the keyboard first, so it can sound almost at once
  await Promise.all(list.slice(3).map(get));
  return samples.size;
}

// Must be called from a tap or key press: browsers keep sound off until then.
export const wake = awaken;

export function play(midi, velocity, delay = 0) {
  const born = performance.now() / 1000 + delay;
  let near = null;
  for (const m of samples.keys()) if (near === null || Math.abs(m - midi) < Math.abs(near - midi)) near = m;
  const s = samples.get(near), rate = 2 ** ((midi - near) / 12);
  let src, amp, ended = 0;
  if (s) {
    src = ctx.createBufferSource(); src.buffer = s.buffer; src.playbackRate.value = rate;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1200 + velocity * velocity * 14000;
    amp = ctx.createGain(); amp.gain.value = velocity * velocity * 0.8;
    src.connect(tone).connect(amp).connect(out); src.start(ctx.currentTime + delay);
  }
  return {
    // 0 to 1: how loud the note is right now.
    level(now) {
      const t = now - born, i = t * rate / STEP;
      const env = s ? (s.env[Math.floor(i)] ?? 0) : Math.exp(-t * 1.2);
      const cut = ended ? Math.exp(-(now - ended) / 0.16) : 1;
      return Math.pow(env, 0.6) * (0.35 + 0.65 * velocity) * cut * Math.min(1, t / 0.02 + 0.3);
    },
    stop() {
      if (ended) return;
      ended = performance.now() / 1000;
      if (src) { amp.gain.setTargetAtTime(0, ctx.currentTime, 0.12); src.stop(ctx.currentTime + 1); }
    },
    get ended() { return ended; },
  };
}

// A chord with its own ending. Returns stop(), for when something else starts first.
export function chord(notes, { force = 0.6, delay = 0, long = 1.6 } = {}) {
  load(); wake(); const all = notes.map((m, i) => play(m, force, delay + i * 0.008)), end = () => all.forEach(n => n.stop()), id = setTimeout(end, (delay + long) * 1000); return () => { clearTimeout(id); end(); };
}
