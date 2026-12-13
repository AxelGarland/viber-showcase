import { loadContent } from './content.js';
import { env } from './env.js';
import { mountIntro } from './scenes/intro.js';
import { mountGreet } from './scenes/greet.js';
import { mountGift } from './scenes/gift.js';
import { mountOutro } from './scenes/outro.js';
import { mountChat } from './scenes/chat.js';
import { mountFlatPhones } from './stage/fallback.js';

const content = await loadContent();
if (env.reducedMotion) document.documentElement.classList.add('reduced-motion');

mountIntro(document.getElementById('intro'), content);
mountGreet(document.getElementById('greet'));
const gift = mountGift(document.getElementById('gift'), content);

// 3D phones where WebGL works and motion is welcome; flat phones otherwise, or if three.js fails to load.
const stageEl = document.getElementById('stage');
// three.js and the videos load only as the phones come near, so the first scene paints on its own.
async function loadStage() {
  let stage = null;
  try {
    stage = (await import('./scenes/stage.js')).createStage(stageEl, content.manifest);
  } catch (err) {
    console.warn('[showcase] 3D stage unavailable, showing flat phones', err);
    try { stage?.dispose(); } catch {}
    stageEl.innerHTML = ''; stageEl.classList.remove('stage3d');
    mountFlatPhones(stageEl, content.manifest, env);
  }
}
const phoneSized = innerWidth < 768; // phones get one large flat preview instead of two 3D phones
if (phoneSized) mountFlatPhones(stageEl, content.manifest, env, { single: true });
else if (env.webgl && !env.reducedMotion) {
  stageEl.classList.add('stage3d'); // reserves the pinned height before three.js arrives
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); loadStage(); } }, { rootMargin: '150% 0px' });
  near.observe(stageEl);
} else mountFlatPhones(stageEl, content.manifest, env);
mountChat(document.getElementById('chat'), content);
const outro = mountOutro(document.getElementById('outro'), content);

// section nav: smooth jumps, and the section in view is marked
const nav = document.querySelector('.topnav');
const links = [...nav.querySelectorAll('a')];
function go(hash) {
  const target = document.querySelector(hash); if (!target) return;
  gift.leave(); // an open pack makes its section very tall and scroll-driven: close it before measuring anything
  requestAnimationFrame(() => {
    // Packs means the whole hero: introduction and all three packs
    const top = hash === '#gift' ? 0 : target.getBoundingClientRect().top + scrollY;
    scrollTo({ top, behavior: env.reducedMotion ? 'auto' : 'smooth' });
    if (target.id === 'outro') outro.heading.focus({ preventScroll: true });
  });
}
nav.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
document.addEventListener('showcase:goto', e => go(e.detail)); // e.g. "Try them in chat" at the end of the last pack
const marks = { intro: 'gift', gift: 'gift', chat: 'chat', greet: 'greet', stage: 'greet', outro: 'outro' };
const seen = new Map();
const io = new IntersectionObserver(entries => {
  for (const e of entries) seen.set(e.target.id, e.intersectionRatio);
  let best = null, max = 0.15;
  for (const [id, r] of seen) if (r > max) { max = r; best = marks[id]; }
  links.forEach(a => { if (a.getAttribute('href') === `#${best}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}, { threshold: [0, .15, .3, .5, .7, .9] });
for (const id of Object.keys(marks)) io.observe(document.getElementById(id));
