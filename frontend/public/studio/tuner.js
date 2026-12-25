// Finds the pitch of a string: how far must the sound be shifted before it matches itself?
export function pitch(x, rate, low = 55, high = 700) {
  const N = x.length, max = Math.min(N >> 1, Math.ceil(rate / low)), min = Math.floor(rate / high), n = new Float32Array(max + 2); let loud = 0; for (let i = 0; i < N; i++) loud += x[i] * x[i];
  if (Math.sqrt(loud / N) < 0.006) return null;
  const W = N - max - 2; let a = 0; for (let i = 0; i < W; i++) a += x[i] * x[i]; let b = a; const first = a;
  for (let lag = 0; lag < max + 2; lag++) { let s = 0; for (let i = 0; i < W; i++) s += x[i] * x[i + lag]; n[lag] = 2 * s / (first + b || 1); b += x[W + lag] ** 2 - x[lag] ** 2; }
  // The first strong peak is the note itself; later ones are octaves below it.
  const peaks = []; let lag = 1; while (lag < max && n[lag] > 0) lag++;
  for (; lag < max; lag++) if (lag >= min && n[lag] > 0.5 && n[lag] >= n[lag - 1] && n[lag] > n[lag + 1]) peaks.push(lag);
  if (!peaks.length) return null; const top = Math.max(...peaks.map(p => n[p])); if (top < 0.85) return null;
  const p = peaks.find(q => n[q] > top * 0.93), l = n[p - 1], c = n[p], r = n[p + 1]; return rate / (p + (l - r) / (2 * (l - 2 * c + r) || 1));
}
export const cents = (hz, midi) => 1200 * Math.log2(hz / (440 * 2 ** ((midi - 69) / 12)));
// Which string is being tuned: the one closest in pitch.
export const nearest = (hz, strings) => strings.reduce((best, m, i) => Math.abs(cents(hz, m)) < Math.abs(cents(hz, strings[best])) ? i : best, 0);
export async function listen(heard) {
  const { audio, awaken } = await import('./audio.js'); awaken(); const ctx = audio();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const from = ctx.createMediaStreamSource(stream), ear = ctx.createAnalyser(), buffer = new Float32Array(4096); ear.fftSize = 4096; from.connect(ear);
  const recent = [], id = setInterval(() => { ear.getFloatTimeDomainData(buffer); const hz = pitch(buffer, ctx.sampleRate), loud = Math.max(...buffer.subarray(0, 1024)); if (hz) { recent.push(hz); if (recent.length > 5) recent.shift(); heard([...recent].sort((a, b) => a - b)[recent.length >> 1], loud); } else { recent.length = 0; heard(null, loud); } }, 60);
  return () => { clearInterval(id); from.disconnect(); stream.getTracks().forEach(t => t.stop()); };
}
