import { env } from '../env.js';
import { slapHeadline } from '../type.js';

export function mountIntro(section, { site }) {
  // the title is in the HTML already (it paints and starts its slap before any script); build it only if missing
  let wrap = section.querySelector('.intro');
  if (!wrap) {
    wrap = document.createElement('div'); wrap.className = 'intro';
    const h1 = slapHeadline(Object.assign(document.createElement('h1'), { className: 'display intro__title' }), site.intro.title);
    wrap.append(h1); section.append(wrap);
  }
  wrap.querySelectorAll('.word-sticker').forEach(draggable);
  // PICK A PACK: the packs answer with a little bounce (gift.js listens); it never opens one by itself
  wrap.querySelector('.pick')?.addEventListener('click', () => document.dispatchEvent(new CustomEvent('showcase:pick')));
  composeHero(wrap);
  const canvas = document.createElement('canvas');
  canvas.className = 'intro__snow'; canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  if (!env.reducedMotion) snow(canvas, section);
}

// Light snowfall: at most 60 flakes, paused when the intro is off-screen.
export function snow(canvas, section) {
  const ctx = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  let w = 0, h = 0, flakes = [], running = false, raf = 0, last = 0;
  const COLORS = ['#B3A8F8', '#CFC4FF', '#7360F2', '#DCD6FF'];
  function size() {
    w = section.clientWidth; h = section.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(env.touch ? 28 : 60, Math.round(w * h / 22000)); // fewer flakes on phones
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1.2 + Math.random() * 2.6,
      vy: 14 + Math.random() * 26, ph: Math.random() * 6.3, c: COLORS[(Math.random() * COLORS.length) | 0] }));
  }
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.vy * dt; f.x += Math.sin(t / 1400 + f.ph) * 9 * dt;
      if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
      ctx.fillStyle = f.c; ctx.globalAlpha = .75;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    if (running) raf = requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', size);
  new IntersectionObserver(([e]) => {
    running = e.isIntersecting;
    if (running) { last = performance.now(); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
  }).observe(section);
}

// Word stickers can be peeled off and moved anywhere on the intro; they stay where they are dropped.
let topZ = 10;
function draggable(el) {
  let sx = 0, sy = 0, bx = 0, by = 0, id = null;
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    id = e.pointerId; el.setPointerCapture(id); el.style.zIndex = ++topZ;
    sx = e.clientX; sy = e.clientY;
    bx = parseFloat(el.style.getPropertyValue('--dx')) || 0; by = parseFloat(el.style.getPropertyValue('--dy')) || 0;
    el.classList.remove('is-dropped'); el.style.animation = 'none'; el.classList.add('is-held');
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    el.style.setProperty('--dx', `${bx + e.clientX - sx}px`); el.style.setProperty('--dy', `${by + e.clientY - sy}px`);
  });
  const drop = e => {
    if (e.pointerId !== id) return;
    id = null; el.classList.remove('is-held');
    el.style.animation = ''; void el.offsetWidth; el.classList.add('is-dropped');
  };
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
}

// The name sticker is signed across the lower-right edge of DESIGNER, whatever the size; the packs below start
// where the hero ends (--hero-h on the page).
export function composeHero(wrap) {
  const head = wrap.querySelector('.intro__head'), title = wrap.querySelector('.intro__title');
  const word = wrap.querySelector('.word-sticker--designer'), name = wrap.querySelector('.name-sticker');
  if (!head || !word || !name) return;
  function place() {
    const sw = name.offsetWidth, sh = name.offsetHeight;
    // a signature: the right edge stays where the smaller sticker's was (it grew 43%, towards the left); it overlaps
    // only DESIGNER's lower padding, never its letters; it never runs past the hero's own column
    const a = 7 * Math.PI / 180, drawnW = sw * Math.cos(a) + sh * Math.sin(a), drawnH = sw * Math.sin(a) + sh * Math.cos(a);
    const col = wrap.querySelector('.intro__col') || wrap;
    const room = col.getBoundingClientRect().right - parseFloat(getComputedStyle(col).paddingRight) - head.getBoundingClientRect().left;
    const right = Math.min(word.offsetLeft + word.offsetWidth + 0.76 * sw / 1.43, room - (drawnW - sw) / 2);
    const left = right - sw, top = word.offsetTop + word.offsetHeight - sh * 0.2;
    Object.assign(name.style, { left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto' });
    // the sticker as drawn at rest (tilted 7deg), worked out rather than measured, so a paste-in animation can't skew it
    const hang = Math.max(0, top + sh / 2 + drawnH / 2 - (title.offsetTop + title.offsetHeight));
    wrap.style.setProperty('--hang', `${hang}px`); // the PICK A PACK sticker keeps its distance from the name
    // the hero ends under the PICK A PACK sticker (phones and narrow screens stack the packs below it)
    const pick = wrap.querySelector('.pick');
    const bottom = pick ? pick.getBoundingClientRect().bottom - wrap.getBoundingClientRect().top
      : Math.max(title.offsetTop + title.offsetHeight, top + sh / 2 + drawnH / 2) + head.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
    document.documentElement.style.setProperty('--hero-h', `${Math.round(bottom)}px`);
  }
  place();
  document.fonts?.ready.then(place);
  addEventListener('resize', place);
  new ResizeObserver(() => requestAnimationFrame(place)).observe(head); // a frame later: place() changes layout itself
}
