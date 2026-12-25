// The light of the search bar comes down on the photo and spreads over it when the reader arrives.
import { calm } from './kit.js';
export function note(box) {
  const pic = box.querySelector('.pic'); if (calm) return void pic.classList.add('on');
  new IntersectionObserver(([e]) => pic.classList.toggle('on', e.isIntersecting), { threshold: 0.35 }).observe(pic);
}
