// The instruments the net turns into: where every line goes, and what lies under a finger.
export const POINTS = 150;
const BLACK = new Set([1, 3, 6, 8, 10]), isBlack = m => BLACK.has(m % 12);

// Walks once round a shape in even steps, rounding its corners. Starts halfway along the first side.
export function outline(corners, r, n = POINTS) {
  const p = [], N = corners.length;
  for (let i = 0; i < N; i++) {
    const c = corners[i], a = corners[(i + N - 1) % N], b = corners[(i + 1) % N], la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]), k = Math.min(r, la / 2, lb / 2);
    const from = [c[0] + (a[0] - c[0]) * k / la, c[1] + (a[1] - c[1]) * k / la], to = [c[0] + (b[0] - c[0]) * k / lb, c[1] + (b[1] - c[1]) * k / lb];
    for (let j = 0; j <= 5; j++) { const t = j / 5, u = 1 - t; p.push([0, 1].map(d => u * u * from[d] + 2 * u * t * c[d] + t * t * to[d])); }
  }
  const mid = [0, 1].map(d => (corners[0][d] + corners[1][d]) / 2); const path = [mid, ...p.slice(6), ...p.slice(0, 6), mid];
  return walk(path, n);
}
function walk(path, n = POINTS) {
  const at = [0]; for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const out = []; let i = 1;
  for (let j = 0; j < n; j++) { const d = at.at(-1) * j / (n - 1); while (i < path.length - 1 && at[i] < d) i++; const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1); out.push([0, 1].map(k => path[i - 1][k] + (path[i][k] - path[i - 1][k]) * Math.min(1, f))); }
  return out;
}

export function piano(W, H, tall) {
  const low = tall ? 60 : 48, notes = Array.from({ length: tall ? 17 : 24 }, (_, i) => low + i), whites = notes.filter(m => !isBlack(m));
  const wide = tall ? W - 28 : Math.min(W * 0.86, H * 1.9), left = (W - wide) / 2, w = wide / whites.length, bottom = tall ? H - 112 : H * 0.93, h = Math.min(tall ? H * 0.36 : H * (H < 480 ? 0.4 : 0.42), w * 4.6), top = bottom - h, bw = w * 0.6, bh = h * 0.61, g = 2;
  const keys = notes.map(m => {
    if (isBlack(m)) { const x = left + whites.indexOf(m - 1) * w + w; return { m, black: true, x0: x - bw / 2, x1: x + bw / 2, y1: top + bh }; }
    const x0 = left + whites.indexOf(m) * w; return { m, x0, x1: x0 + w, y1: bottom };
  });
  const lines = keys.map(k => {
    const a = k.x0 + g, b = k.x1 - g; if (k.black) return outline([[a, top], [b, top], [b, k.y1 - g], [a, k.y1 - g]], 7);
    const l = notes.includes(k.m - 1) && isBlack(k.m - 1), r = notes.includes(k.m + 1) && isBlack(k.m + 1), la = k.x0 + bw / 2 + g, rb = k.x1 - bw / 2 - g, s = top + bh + g;
    return outline([[l ? la : a, top], [r ? rb : b, top], ...(r ? [[rb, s], [b, s]] : []), [b, bottom], [a, bottom], ...(l ? [[a, s], [la, s]] : [])], 9);
  });
  // a point every corner of the key can see, so its light fills it evenly
  const middles = keys.map(k => { if (k.black) return null; const l = notes.includes(k.m - 1) && isBlack(k.m - 1), r = notes.includes(k.m + 1) && isBlack(k.m + 1); return [(k.x0 + (l ? bw / 2 : 0) + k.x1 - (r ? bw / 2 : 0)) / 2, top + bh + g + 1]; });
  const hit = (x, y) => { if (y < top || y > bottom) return -1; const i = keys.findIndex(k => k.black && x >= k.x0 && x <= k.x1 && y <= k.y1); return i >= 0 ? i : keys.findIndex(k => !k.black && x >= k.x0 && x < k.x1); };
  return { lines, middles, frets: [], hit, notes, labels: [], y: (top + bottom) / 2 };
}

// On a computer the neck lies flat. On a phone it stands up, so a sideways swipe strums and an upward one still scrolls.
export function guitar(W, H, tall) {
  const n = tall ? 5 : 12, nut = tall ? H * (H < 640 ? 0.48 : 0.53) : W * 0.07, end = tall ? H - 118 : W * 0.97, gap = tall ? Math.min(56, (W - 90) / 5) : Math.min(50, H * 0.062), mid = tall ? W / 2 : H * 0.7;
  const fret = f => nut + (end - nut) * (1 - 2 ** (-f / 12)) / (1 - 2 ** (-n / 12)), side = i => tall ? mid + (i - 2.5) * gap : mid - (i - 2.5) * gap, turn = (along, across) => tall ? [across, along] : [along, across];
  const lines = Array.from({ length: 6 }, (_, i) => walk([turn(nut, side(i)), turn(tall ? end : W + 30, side(i))]));
  const frets = Array.from({ length: n + 1 }, (_, f) => walk([turn(fret(f), side(tall ? 0 : 5) - gap * 0.45), turn(fret(f), side(tall ? 5 : 0) + gap * 0.45)]));
  const which = (x, y) => { const a = tall ? y : x; let f = 0; while (f < n && a > fret(f)) f++; return a < nut ? 0 : f; };
  const inside = (x, y) => { const a = tall ? y : x; return a > nut - 40 && a < (tall ? end : W); };
  const labels = ['E', 'A', 'D', 'G', 'B', 'E'].map((t, i) => { const [x, y] = turn(nut - 24, side(i)); return { t, x, y }; });
  // strings touched on the way from one point to the next; a still finger takes the one it is on
  const crossed = (x0, y0, x1, y1) => { const a = tall ? x0 : y0, b = tall ? x1 : y1; if (!inside(x1, y1)) return []; const near = Math.abs(a - b) < 1, all = [0, 1, 2, 3, 4, 5].filter(i => near ? Math.abs(side(i) - b) < gap / 2 : (side(i) - a) * (side(i) - b) <= 0); return a < b === tall ? all : all.reverse(); };
  return { lines, frets, crossed, fret: which, along: (x, y) => ((tall ? y : x) - nut) / ((tall ? end : W + 30) - nut), labels, y: tall ? (nut + end) / 2 : mid };
}

export const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'], MINORS = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'];
export function circle(W, H, tall) {
  const R = tall ? Math.min(W * 0.45, H * 0.27) : Math.min(H * 0.39, W * 0.24), cx = tall ? W / 2 : W * 0.71, cy = tall ? H - 104 - R : H * 0.54, step = Math.PI / 6;
  const at = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const wedge = (i, r0, r1) => { const g = 3, arc = (r, a, b) => Array.from({ length: 7 }, (_, j) => at(r, a + (b - a) * j / 6)), a = (i - 0.5) * step, b = (i + 0.5) * step; return outline([...arc(r1, a + g / r1, b - g / r1), ...arc(r0, b - g / r0, a + g / r0)], 8); };
  const lines = [...KEYS.map((_, i) => wedge(i, R * 0.66, R)), ...MINORS.map((_, i) => wedge(i, R * 0.35, R * 0.66 - 6))];
  const hit = (x, y) => { const r = Math.hypot(x - cx, y - cy), i = Math.round((Math.atan2(x - cx, cy - y) / step + 12)) % 12; return r > R || r < R * 0.35 ? -1 : r > R * 0.66 - 3 ? i : i + 12; };
  const labels = [...KEYS, ...MINORS].map((t, i) => { const [x, y] = at(i < 12 ? R * 0.83 : R * 0.5, i % 12 * step); return { t, x, y, small: i > 11 }; });
  return { lines, frets: [], hit, labels, y: cy };
}
// Every key shares its six everyday chords with the wedges around it: both neighbours, and the minors under all three.
export const family = i => { const k = i % 12; return [k, (k + 1) % 12, (k + 11) % 12].flatMap(n => [n, n + 12]); };
