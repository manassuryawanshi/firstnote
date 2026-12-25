// Home: the search first, then one flight through the studio. Every section is a stop on the way.
import { $, store, calm } from './kit.js';
import { LEVELS } from './levels.js';

export function home() {
  const box = $('home'), canvas = $('world'), shots = [...box.querySelectorAll('.shot')], note = box.querySelector('.note'), spots = [...box.querySelectorAll('.spots a')], h = () => innerHeight;
  let studio = null, stops = [], goal = 0, at = 0, frame = 0, last = 0, on = -1, pace = 0;
  function measure() { const y = e => e.getBoundingClientRect().top + scrollY; stops = [0, ...shots.map(s => y(s) + s.offsetHeight / 2 - h() / 2)]; stops.end = y(note); }
  // Where the page is, in stops: 2.5 is halfway from the second to the third.
  function aim() { const y = scrollY; let i = 1; while (i < stops.length - 1 && y > stops[i]) i++; goal = Math.min(stops.length - 1, i - 1 + Math.max(0, (y - stops[i - 1]) / (stops[i] - stops[i - 1]))); if (calm) goal = Math.round(goal); }
  function words() { const near = Math.round(at), now = near && Math.abs(at - near) < 0.3 ? near - 1 : -1; /* on the way there are no words */ if (now === on) return; shots[on]?.classList.remove('on'); shots[now]?.classList.add('on'); on = now; }
  const seen = () => !box.hidden && !document.hidden && scrollY > 4 && scrollY < stops.end;
  function run() { if (!frame && seen()) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(ms) {
    frame = 0; const dt = Math.min(0.05, Math.max(0.001, (ms - last) / 1000)); last = ms; if (calm) at = goal; else for (let i = 0; i < 4; i++) { pace += ((goal - at) * 46 - pace * 13) * dt / 4; at += pace * dt / 4; } /* a spring: it starts and stops softly */ words();
    if (studio) { studio.draw(at, calm ? 0.4 : dt); if (at > 7.3 && innerWidth > 640) spots.forEach((a, i) => { const [x, y] = studio.where(studio.places[i]), w = a.offsetWidth / 2 + 24; a.style.translate = `calc(${Math.min(innerWidth - w, Math.max(w, x))}px - 50%) calc(${Math.min(h() - 60, Math.max(120, y))}px - 50%)`; }); }
    if (!calm && seen()) frame = requestAnimationFrame(tick);
  }
  addEventListener('scroll', () => { if (box.hidden) return; aim(); if (!seen()) { at = goal; pace = 0; words(); } run(); }, { passive: true });
  function fit() { if (box.hidden) return; measure(); aim(); if (studio) studio.fit(canvas.clientWidth, canvas.clientHeight); run(); }
  addEventListener('resize', fit); document.addEventListener('visibilitychange', run); new ResizeObserver(fit).observe(box);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') studio?.point(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / h() * 2); });
  // A link reached with the keyboard brings its stop with it.
  shots.forEach((s, i) => s.addEventListener('focusin', () => { if (i !== on) { scrollTo({ top: stops[i + 1], behavior: 'instant' }); at = goal; words(); } }));
  for (const id of ['tosongs', 'seek2']) $(id).onclick = e => { e.preventDefault(); if (box.hidden) return void (location.hash = ''); scrollTo({ top: 0, behavior: 'instant' }); at = goal = pace = 0; words(); $('q').focus({ preventScroll: true }); };
  // The space is built after the search bar works. Without 3D the same stops are plain sections, one below the other.
  let asked = false; const build = async () => { if (asked) return; if (document.activeElement === $('q') && !scrollY) return void $('q').addEventListener('blur', build, { once: true }); /* never slow down typing */ asked = true; try { await document.fonts.load('700 100px Instrument'); studio = (await import('./world.js')).world(canvas); fit(); await studio.ready; studio.draw(at, 0.016); run(); } catch (e) { console.warn('The studio needs WebGL:', e); studio = null; box.classList.add('flat'); measure(); } };
  setTimeout(() => window.requestIdleCallback ? requestIdleCallback(build, { timeout: 1500 }) : build(), 900); addEventListener('scroll', build, { once: true, passive: true });
  const progress = () => { const d = new Set(store.get('done') ?? []), next = LEVELS.flatMap(l => l[2]).find(id => !d.has(id)); $('begin').textContent = d.size ? 'Carry on with the course' : 'Start the course'; $('begin').href = '#learn/' + (next ?? 'm1-c1'); };
  return { get at() { return at; }, enter() { progress(); at = goal = pace = 0; fit(); words(); } };
}
