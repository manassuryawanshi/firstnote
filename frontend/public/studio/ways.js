// Every sensible way to play a chord on a neck in any tuning, easiest first.
const mod = n => ((n % 12) + 12) % 12;
// Fingers: one laid flat across the lowest fret when it has to press more than one string, then the others in order.
export function fingers(frets) {
  const down = frets.map((f, s) => [f, s]).filter(([f]) => f > 0).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!down.length) return { on: frets.map(() => 0), used: 0, bar: null };
  const low = down[0][0], first = down.filter(([f]) => f === low), a = first[0][1], b = first.at(-1)[1], flat = first.length > 1 && down.length > 3 && frets.slice(a, b + 1).every(f => f >= low), on = frets.map(() => 0); const rest = down.filter(([f]) => f > low); let n = flat ? rest.length < 3 && rest[0]?.[0] > low + 1 ? 3 : 2 : 1;
  for (const [f, s] of down) { if (flat && f === low) on[s] = 1; else on[s] = n++; }
  if (n > 5) { const top = down.at(-1)[0], run = down.filter(([f]) => f === top), at = run.findIndex(([, s], i) => i && s === run[i - 1][1] + 1) - 1; if (at >= 0) { const f = on[run[at][1]]; run.slice(at).forEach(([, s]) => { on[s] = f; }); } } // the last finger can lie flat too
  return { on, used: Math.max(...on), bar: flat ? { fret: low, from: a, to: b } : null };
}
function measure(open, root, frets) {
  const h = fingers(frets), down = frets.filter(f => f > 0), low = Math.min(...down, 99), high = Math.max(...down, 0), opens = frets.filter(f => f === 0).length, a = frets.findIndex(f => f >= 0), b = 5 - [...frets].reverse().findIndex(f => f >= 0), size = frets.filter(f => f >= 0).length;
  return { frets, ...h, low: low === 99 ? 0 : low, high, opens, size, cost: h.used * 1.1 + (h.bar ? 1.2 + (h.bar.to - h.bar.from) * 0.55 : 0) + Math.max(0, high - low - 1) * 0.9 + (low === 99 ? 0 : low) * 0.16 + (6 - size) * 0.75 + (opens && high > 4 ? 9 : 0) + (b < 5 ? 0.6 : 0) + (b - a + 1 - size) * 0.8 };
}
export function ways(open, root, steps, many = 8) {
  const need = [...new Set(steps.map(mod))], must = need.length > 3 ? need.filter(s => s !== 7) : need, limit = need.length > 4 ? must.slice(0, 5) : must, found = new Map();
  for (let at = 1; at <= 12; at++) {
    const pick = open.map(o => { const l = [-1]; for (let f = at === 1 ? 0 : at; f < at + 4; f++) if (need.includes(mod(o + f - root))) l.push(f); if (at > 1 && at < 5 && need.includes(mod(o - root))) l.push(0); return l; });
    const go = (s, frets) => {
      if (s < 6) { for (const f of pick[s]) go(s + 1, [...frets, f]); return; }
      const a = frets.findIndex(f => f >= 0), b = 5 - [...frets].reverse().findIndex(f => f >= 0); if (a < 0 || b - a < 2 || frets.slice(a, b + 1).includes(-1)) return; // a strum has no gap in it
      if (mod(open[a] + frets[a] - root) !== 0) return; const has = new Set(frets.flatMap((f, i) => f < 0 ? [] : [mod(open[i] + f - root)])); if (!limit.every(x => has.has(x))) return;
      const w = measure(open, root, frets); if (w.used > 4 || w.high - Math.max(w.low, 1) > 3) return; found.set(frets.join(), w);
    }; go(0, []);
  }
  // One of each kind: shapes that share most of their frets are the same idea.
  const out = []; for (const w of [...found.values()].sort((x, y) => x.cost - y.cost)) { if (out.length >= many || w.cost > 14) break; if (out.every(o => o.frets.filter((f, i) => f === w.frets[i] && f >= 0).length < Math.min(o.size, w.size) - 1)) out.push(w); }
  return out;
}
// The shapes guitarists really use in standard tuning, as frets above the root. The lowest string that sounds holds the root.
const o = null, HAND = {
  '': [[0, 2, 2, 1, 0, 0], [o, 0, 2, 2, 2, 0], [o, o, 0, 2, 3, 2], [o, 0, -1, -3, -2, -3], [o, o, 2, 1, 0, 0]], m: [[0, 2, 2, 0, 0, 0], [o, 0, 2, 2, 1, 0], [o, o, 0, 2, 3, 1], [o, o, 2, 0, 0, 0]],
  7: [[0, 2, 0, 1, 0, 0], [o, 0, 2, 0, 2, 0], [o, o, 0, 2, 1, 2], [o, 0, -1, 0, -2, o]], maj7: [[0, o, 1, 1, 0, o], [o, 0, 2, 1, 2, 0], [o, o, 0, 2, 2, 2]], m7: [[0, 2, 0, 0, 0, 0], [o, 0, 2, 0, 1, 0], [o, o, 0, 2, 1, 1]],
  sus2: [[o, 0, 2, 2, 0, 0], [o, o, 0, 2, 3, 0]], sus4: [[0, 2, 2, 2, 0, 0], [o, 0, 2, 2, 3, 0], [o, o, 0, 2, 3, 3]], add9: [[o, 0, 2, 4, 2, 0], [o, 0, -1, -3, 0, o]], dim: [[o, 0, 1, 2, 1, o], [o, o, 0, 1, 3, 1]], m7b5: [[0, o, 0, 0, -1, o], [o, 0, 1, 0, 1, o], [o, o, 0, 1, 1, 1]],
  aug: [[0, o, 2, 1, 1, o], [o, 0, 3, 2, 2, o], [o, o, 0, 3, 3, 2]], maj9: [[o, 0, -1, 1, 0, o]], m9: [[0, 2, 0, 0, 0, 2], [o, 0, -2, 0, 0, o]], 9: [[0, 2, 0, 1, 0, 2], [o, 0, -1, 0, 0, 0]], m11: [[0, o, 0, 0, -2, o], [o, 0, 0, 0, 1, o]], 13: [[0, o, 0, 1, 2, o], [o, 0, 2, 0, 2, 2]],
};
export function shapes(open, root, kind, known) { // `known` is the shape a song sheet shows for this chord
  const all = known ? [known] : [];
  for (const h of HAND[kind] ?? []) { const s = h.findIndex(x => x !== o); let at = mod(root - open[s]) - h[s]; while (h.some(x => x !== o && at + x < 0)) at += 12; const f = h.map(x => x === o ? -1 : at + x); if (Math.max(...f) <= 15) all.push(f); }
  return all.filter((f, i) => all.findIndex(g => g.join() === f.join()) === i).map(f => measure(open, root, f)).sort((a, b) => a.cost - b.cost);
}
export const level = (w, first) => first ? 'Easiest' : `${w.bar && w.bar.to - w.bar.from > 2 ? 'Barre' : w.size < 5 && !w.opens ? 'Small' : w.opens ? 'Open' : 'Wide'}${w.opens ? '' : `, fret ${w.low}`}`;
