// Fewer dots for a slow device, never fewer pictures. `set` gets a scale between `low` and 1; the result is called with every frame's seconds.
export function pace(low, set) {
  let scale = 1, last = 1, before = 0, n = 0, sum = 0, late = 0, climbs = 0, done = false;
  const to = s => { last = scale; scale = s; set(s); };
  return dt => {
    if (done) return; n++; sum += dt; if (dt > 0.026) late++; if (n < 45) return;
    const mean = sum / n, slow = late > n * 0.66, quick = late < n * 0.06; n = sum = late = 0;
    if (before && mean > before * 0.88) { done = true; return to(last); } // fewer dots did not help: a phone that saves battery shows 30 pictures a second whatever is drawn
    before = 0;
    if (slow && scale > low) { before = mean; to(Math.max(low, scale * 0.75)); } else if (quick && scale < 1 && climbs < 2) { climbs++; to(Math.min(1, scale / 0.75)); } // it was only busy loading
  };
}
