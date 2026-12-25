// The tools on Home. Each one sits on the string that runs down the page, and changing a setting never makes a sound.
import { $, make, store, pad, choice, again, keyboard, notes, menu, stepper } from './kit.js';
import { ROOTS, BOOK, names, steps, voice, label } from './theory.js';
import { SONGS, parse, shift, keyAfter, describe, TUNING } from './songs.js';
import { clock } from './audio.js';
import { wake, pluck } from './pluck.js';
import { shapes, level } from './ways.js';
import { nearest, cents, listen } from './tuner.js';
import { sandbox } from './sandbox.js';
import { LEVELS } from './levels.js';
import { thread, COLORS } from './thread.js';
import * as keys from './sound.js';

export function home({ piece, spread, strumChord }) {
  const line = thread($('home'), $('thread'), $('find'), document.querySelector('footer strong')), slot = q => document.querySelector(`#${q} .slot`), ends = [], go = (text, href) => make('a', { className: 'pad wide', href, textContent: text });
  const player = (text, start) => { let end = null; const b = pad(text, () => { if (end) return b.off(); ends.forEach(f => f()); end = start(); b.textContent = 'Stop'; b.setAttribute('aria-pressed', true); }, 'go'); b.off = () => { end?.(); end = null; b.textContent = text; b.setAttribute('aria-pressed', false); }; b.off(); ends.push(b.off); return b; };
  let loaded; const ready = () => { loaded ??= keys.load().catch(() => {}); };

  { // the line you sing
    const s = SONGS.find(x => x.id === 'amazing-grace'), lines = parse(s.text).filter(p => p.type === 'line'); let by = 0, at = 0, onKeys = 0;
    const at1 = line.slot(slot('h-sing'), COLORS.amber, { reach: u => $('verse').style.setProperty('--run', u) }), key = () => keyAfter(s.key, by), show = () => { $('verse').replaceChildren(...piece([lines[at]], c => shift(c, by, key()))); spread($('verse')); };
    const sound = b => { const c = b.textContent, a = slot('h-sing').getBoundingClientRect(), r = b.getBoundingClientRect(); again(b, 'lit'); at1.pluck(15); at1.spot((r.left + r.width / 2 - a.left) / a.width); if (onKeys) { ready(); const d = describe(c); keys.chord(d.notes.map(n => 60 + n % 12).concat(48 + d.root % 12)); } else strumChord(c); };
    const play = player('Play', () => { ready(); let i = 0; const stop = clock(() => 48, () => {}, () => { let all = $('verse').querySelectorAll('.ch'); if (i >= all.length) { i = 0; at = (at + 1) % lines.length; show(); all = $('verse').querySelectorAll('.ch'); } sound(all[i++]); }); return () => { stop(); at1.spot(null); }; });
    const turn = d => () => { play.off(); at = (at + d + lines.length) % lines.length; show(); };
    show(); $('verse').onclick = e => { const b = e.target.closest('.ch'); if (b) { play.off(); sound(b); setTimeout(() => at1.spot(null), 900); } };
    $('player').append(play, stepper('Key', key, d => { by = (by + d + 12) % 12; show(); again($('verse'), 'flash'); }), choice('Sound', ['Guitar', 'Piano'], () => onKeys, i => { onKeys = i; if (i) ready(); }), make('div', { className: 'side' }, pad('Back', turn(-1)), pad('Next line', turn(1))), go('Open Amazing Grace', '#amazing-grace')); addEventListener('resize', () => spread($('verse')));
  }
  let box; { // the sandbox, the same board as on the Piano page
    const host = $('h-board'), at = line.slot(slot('h-board'), COLORS.green); box = sandbox(host, { small: true, beat: () => { at.pluck(10); at.send(); } }); ends.push(box.stop); slot('h-board').append(host.querySelector('.unit')); box.panel.append(go('Open the full sandbox', '#piano/sandbox'));
  }
  { // one chord on both instruments; the string splits into the six of a guitar
    const c = { root: 7, kind: '' }, lane = document.querySelector('.lane'), k = keyboard(48, 83, m => { ready(); return keys.chord([m]); }); let all = [], at = 0; const s = line.slot(slot('h-chord'), COLORS.pink, { lines: 6, reach: u => lane.classList.toggle('live', u > 0.75) });
    const show = () => { const d = describe(label(c)); all = shapes(TUNING, c.root, c.kind, d.plain ? null : d.frets).slice(0, 4); at = Math.min(at, all.length - 1); draw(); }, picks = make('div', { className: 'choice', role: 'group', ariaLabel: 'Ways to play it' });
    function draw() { const w = all[at], from = w.high <= 4 ? 1 : w.low, spelled = names(c.root, steps(c.kind)); $('chordname').textContent = label(c); $('chordabout').textContent = `${spelled.join('  ')}`;
      lane.replaceChildren(...Array.from({ length: 6 }, (_, f) => { const e = make('i', { className: 'bar1' + (f || from > 1 ? '' : ' nut') }); e.style.left = f * 20 + '%'; return e; }), ...(from > 1 ? [make('small', { textContent: `Fret ${from}` })] : []), ...w.frets.flatMap((f, n) => { if (f > 0) { const e = make('b', { textContent: w.on[n] }); e.dataset.s = n; e.style.cssText = `left:${(f - from + 0.5) * 20}%;top:${(5 - n + 0.5) / 6 * 100}%;transition-delay:${n * 60}ms`; return [e]; } const e = make('em', { textContent: f ? '×' : '○' }); e.style.top = (5 - n + 0.5) / 6 * 100 + '%'; return [e]; }));
      s.s.lines.forEach((l, n) => { l.off = w.frets[5 - n] < 0; }); k.mark(voice(c), [voice(c)[0]]); line.layout(); picks.replaceChildren(...all.map((w, i) => { const b = pad(level(w, i === 0), () => { at = i; draw(); }); b.setAttribute('aria-pressed', i === at); return b; })); }
    const strum = () => { wake(); let n = 0; all[at].frets.forEach((f, i) => { if (f < 0) return; const t = n++ * 0.035; pluck(TUNING[i] + f, 0.78, t); s.pluck(9, 5 - i, t || 0.001); setTimeout(() => { const e = lane.querySelector(`[data-s="${i}"]`); if (e) again(e, 'hit'); }, t * 1000); }); s.send(); };
    $('chordtools').append(pad('Strum', strum, 'go'), pad('On piano', () => { ready(); k.hit(voice(c)); keys.chord(voice(c)); }), notes(() => c.root, r => { c.root = r; at = 0; show(); }), menu('Type', BOOK.map(b => b[0]), () => BOOK.findIndex(b => b[1] === c.kind), i => { c.kind = BOOK[i][1]; at = 0; show(); }), picks, go('More ways', '#guitar/chords')); $('chordtools').after(k); show();
  }
  { // tuning: the string itself shows how far off you are
    const NAMES = ['E', 'A', 'D', 'G', 'B', 'E'], say = t => { $('tunesay').textContent = t; }, s = line.slot(slot('h-tune'), COLORS.pink); let stop = null, deaf = 0;
    const show = (i, off) => { $('tunenote').textContent = NAMES[i]; [...six.children].forEach((b, j) => b.classList.toggle('on', i === j)); const good = off !== null && Math.abs(off) < 5; s.color(good ? COLORS.green : COLORS.pink); $('h-tune').classList.toggle('good', good); s.sag(off === null || good ? 0 : Math.max(-1, Math.min(1, -off / 60)) * 90); };
    const six = make('div', { className: 'six', role: 'group', ariaLabel: 'Strings' }, ...NAMES.map((n, i) => Object.assign(pad(n, () => { wake(); pluck(TUNING[i], 0.85); deaf = performance.now() + 2600; show(i, null); s.pluck(26 - i * 3, 0, 0, 1 + (i > 2) + (i > 4)); say('Match this sound'); }), { ariaLabel: `Hear string ${6 - i}, ${n}` })));
    const ear = pad('Listen', async () => { if (stop) { stop(); stop = null; ear.textContent = 'Listen'; ear.setAttribute('aria-pressed', false); show(0, null); return say(''); } say('Allow the microphone to start');
      try { const end = await listen(hz => { if (!hz || performance.now() < deaf) return; const i = nearest(hz, TUNING), off = cents(hz, TUNING[i]); if (Math.abs(off) > 350) return; show(i, off); s.pluck(5); const n = Math.round(Math.abs(off)); say(n < 5 ? 'In tune' : off < 0 ? `Tighten. ${n} cents low` : `Loosen. ${n} cents high`); }); if ($('home').hidden) return end(); stop = end; ear.textContent = 'Listening'; ear.setAttribute('aria-pressed', true); say('Play a string'); } catch { say('The microphone is off here. Tap a string and match it by ear.'); } }, 'go'); ends.push(() => { if (stop) ear.click(); });
    $('tunetools').append(ear, six, go('Other tunings', '#guitar/tuner')); say('Tap a string to hear it');
  }
  // the way through the course, one row of levels after another
  let rows = []; const per = innerWidth <= 640 ? 2 : 4, done = () => new Set(store.get('done') ?? []);
  for (let i = 0; i < LEVELS.length; i += per) { const row = make('div', { className: 'slot steps' }, ...LEVELS.slice(i, i + per).map(([title, about, own], n) => { const a = make('a', { href: '#learn/' + own[0], className: 'soft' }, make('i', { textContent: i + n + 1 }), make('strong', { textContent: title }), make('small', { textContent: about })); a.own = own; return a; })); row.style.setProperty('--per', per); if ((4 + i / per) % 2) row.classList.add('back'); rows.push(row); $('path').append(row);
    const kids = [...row.children]; line.slot(row, COLORS.blue, { wall: i ? 0.1 : 0.16, reach: u => kids.forEach((a, n) => a.classList.toggle('live', u > (n + 0.45) / per)) }); }
  const progress = () => { const d = done(); for (const r of rows) for (const a of r.children) a.classList.toggle('done', a.own.every(id => d.has(id))); const next = LEVELS.flatMap(l => l[2]).find(id => !d.has(id)); $('begin').textContent = d.size ? 'Carry on with the course' : 'Start the course'; $('begin').href = '#learn/' + (next ?? 'm1-c1'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) ends.forEach(f => f()); }); addEventListener('hashchange', () => ends.forEach(f => f()));
  return { line, enter() { progress(); line.layout(); box.enter(); } };
}
