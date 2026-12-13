import { env } from '../env.js';
import { snow } from './intro.js';

// "Warm winter greetings": the letters drift down like snowflakes, then snow settles on top of them.
export function mountGreet(section) {
  if (!section) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'greet__snow'; canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  if (env.reducedMotion) { section.classList.add('is-in'); return; }
  snow(canvas, section);
  new IntersectionObserver(([e], io) => {
    if (e.isIntersecting) { section.classList.add('is-in'); io.disconnect(); }
  }, { threshold: 0.45 }).observe(section);
}
