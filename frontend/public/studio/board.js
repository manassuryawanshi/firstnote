// The sandbox board without its screen: chords know which one they come from, so every chord has one way back to its start.
export const board = {
  way(all, id) { const out = []; for (let n = all.find(x => x.id === id); n && !out.includes(n); n = all.find(x => x.id === n.from)) out.unshift(n); return out; },
  // Without a chosen chord, play the longest way there is.
  longest(all) { return all.map(n => board.way(all, n.id)).sort((a, b) => b.length - a.length)[0] ?? []; },
  join(all, from, to) { if (from === to || board.way(all, from).some(n => n.id === to)) return false; all.find(n => n.id === to).from = from; return true; }, // a loop would never end
  remove(all, id) { const gone = all.find(n => n.id === id); return all.filter(n => n !== gone).map(n => n.from === id ? { ...n, from: gone.from } : n); },
  // Room for a new chord to the right of the one it follows.
  spot(all, from) { const p = all.find(n => n.id === from) ?? { x: -190, y: 0 }; for (const dy of [0, -130, 130, -260, 260, -390, 390]) { const x = p.x + 190, y = p.y + dy; if (!all.some(n => Math.hypot(n.x - x, n.y - y) < 110)) return { x, y }; } return { x: p.x + 190, y: p.y + 520 }; },
};
