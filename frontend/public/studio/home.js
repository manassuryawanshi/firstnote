// Home shows each part of Chordyn by itself: one silent scene on the string, and one door to the real thing.
import { $, make, store, again, calm } from './kit.js';
import { label } from './theory.js';
import { SONGS, parse, shift, keyAfter, describe, TUNING } from './songs.js';
import { shapes } from './ways.js';
import { LEVELS } from './levels.js';
import { thread, COLORS } from './thread.js';

export function home({ piece, spread }) {
  const line = thread($('home'), $('thread'), $('find'), document.querySelector('footer strong')), slot = q => document.querySelector(`#${q} .slot`);
  // Runs a scene only while it is on screen. With reduced motion it stays on its first picture.
  const scene = (id, ms, step) => { let timer = 0, n = 0; step(n++); if (calm) return; new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting) timer = setInterval(() => { if (!document.hidden && !$('home').hidden) step(n++); }, ms); }, { threshold: 0.45 }).observe($(id)); };

  { // the line you sing, moving to another key every time it has been sung
    const s = SONGS.find(x => x.id === 'amazing-grace'), first = parse(s.text).find(p => p.type === 'line'), ups = [0, 3, 10, 5]; let by = 0;
    const at = line.slot(slot('h-sing'), COLORS.amber, { reach: u => $('verse').style.setProperty('--run', u) }), show = () => { $('verse').replaceChildren(...piece([first], c => shift(c, by, keyAfter(s.key, by)))); $('verse').querySelectorAll('button').forEach(b => { b.tabIndex = -1; }); spread($('verse')); };
    show(); addEventListener('resize', () => spread($('verse')));
    scene('h-sing', 1100, n => { const all = $('verse').querySelectorAll('.ch'), i = n % (all.length + 1); if (i === all.length) { by = ups[(n + 1) / (all.length + 1) % ups.length]; show(); again($('verse'), 'flash'); at.spot(null); return; }
      const a = slot('h-sing').getBoundingClientRect(), r = all[i].getBoundingClientRect(); if (n) { again(all[i], 'lit'); at.pluck(13); at.spot((r.left + r.width / 2 - a.left) / a.width); } });
  }
  { // chords that appear one after another along a cable
    const el = slot('h-board'), at = line.slot(el, COLORS.green), WAYS = [[[0, ''], [9, 'm'], [5, ''], [7, '']], [[4, 'm'], [0, ''], [7, ''], [2, '']], [[9, 'm'], [5, ''], [0, ''], [7, '']]]; let way = null;
    scene('h-board', 1000, n => { const i = n % 9, w = WAYS[Math.floor(n / 9) % WAYS.length]; if (w !== way) { way = w; el.replaceChildren(...w.map(([root, kind], k) => { const b = make('div', { className: 'node ' + (kind ? 'minor' : 'major') }, make('strong', { textContent: label({ root, kind }) })); b.style.left = 14 + k * 24 + '%'; return b; })); }
      [...el.children].forEach((b, k) => { b.classList.toggle('in', calm || k <= i); b.classList.toggle('lit', i > 3 && i - 4 === k); }); if (i < 8 && n) { at.pluck(9); at.spot(0.14 + i % 4 * 0.24); } else at.spot(null); });
  }
  { // the string splits into the six of a guitar, and the fingers move from chord to chord
    const lane = document.querySelector('.lane'), s = line.slot(slot('h-chord'), COLORS.pink, { lines: 6, reach: u => lane.classList.toggle('live', u > 0.75) }), ROW = [[7, ''], [4, 'm'], [0, ''], [2, '']];
    scene('h-chord', 2400, n => { const [root, kind] = ROW[n % 4], c = { root, kind }, d = describe(label(c)), w = shapes(TUNING, root, kind, d.frets)[0]; $('chordname').textContent = label(c);
      lane.replaceChildren(...Array.from({ length: 6 }, (_, f) => { const e = make('i', { className: f ? '' : 'nut' }); e.style.left = f * 20 + '%'; return e; }), ...w.frets.flatMap((f, k) => { const e = f > 0 ? make('b', { textContent: w.on[k] }) : make('em', { textContent: f ? '×' : '○' }); e.style.top = (5 - k + 0.5) / 6 * 100 + '%'; if (f > 0) { e.style.left = (f - 0.5) * 20 + '%'; e.style.transitionDelay = k * 60 + 'ms'; } return [e]; }));
      s.s.lines.forEach((l, k) => { l.off = w.frets[5 - k] < 0; }); if (n) { let k = 0; w.frets.forEach((f, i) => { if (f >= 0) s.pluck(9, 5 - i, 0.7 + k++ * 0.045); }); } line.layout(); });
  }
  { // a string that is brought up to pitch
    const s = line.slot(slot('h-tune'), COLORS.pink), SAG = [80, 46, 20, 0, 0, -60, -24, 0, 0];
    scene('h-tune', 1000, n => { const by = SAG[n % SAG.length], good = !by; s.sag(by); s.color(good ? COLORS.green : COLORS.pink); $('h-tune').classList.toggle('good', good); if (n) { s.pluck(good ? 10 : 6); $('tunesay').textContent = good ? 'Straight. You are in tune.' : by > 0 ? 'Too low. Tighten it.' : 'Too high. Loosen it.'; } });
  }
  // the way through the course, one row of levels after another
  let rows = []; const per = innerWidth <= 640 ? 2 : 4, done = () => new Set(store.get('done') ?? []);
  for (let i = 0; i < LEVELS.length; i += per) { const row = make('div', { className: 'slot steps' }, ...LEVELS.slice(i, i + per).map(([title, about, own], n) => { const a = make('a', { href: '#learn/' + own[0], className: 'soft' }, make('i', { textContent: i + n + 1 }), make('strong', { textContent: title }), make('small', { textContent: about })); a.own = own; return a; })); row.style.setProperty('--per', per); if ((4 + i / per) % 2) row.classList.add('back'); rows.push(row); $('path').append(row);
    const kids = [...row.children]; line.slot(row, COLORS.blue, { wall: i ? 0.1 : 0.16, reach: u => kids.forEach((a, n) => a.classList.toggle('live', u > (n + 0.45) / per)) }); }
  const progress = () => { const d = done(); for (const r of rows) for (const a of r.children) a.classList.toggle('done', a.own.every(id => d.has(id))); const next = LEVELS.flatMap(l => l[2]).find(id => !d.has(id)); $('begin').textContent = d.size ? 'Carry on with the course' : 'Start the course'; $('begin').href = '#learn/' + (next ?? 'm1-c1'); };
  return { line, enter() { progress(); line.layout(); } };
}
