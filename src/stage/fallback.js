import { appearanceToggle } from '../appearance.js';
// Flat phones: for browsers without WebGL, the reduced-motion path, and phones.
// On a phone (single: true) one large preview shows at a time, with a Light/Dark switch; every preview can be replayed.
const PLAY = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const REPLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function phone(theme, a, reducedMotion) {
  const src = theme === 'dark' ? [a.darkWebm, a.dark, a.posterDark] : [a.lightWebm, a.light, a.poster];
  const fig = document.createElement('figure');
  fig.className = `flatphone flatphone--${theme}`;
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'metadata';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  if (src[2]) v.poster = src[2];
  for (const [url, type] of [[src[0], 'video/webm'], [src[1], 'video/mp4']]) {
    if (!url) continue;
    const s = document.createElement('source'); s.src = url; s.type = type; v.append(s);
  }
  v.setAttribute('aria-label', `Cozy fox winter greeting, ${theme} mode`);
  const btn = document.createElement('button');
  btn.className = 'flatphone__play'; btn.type = 'button'; btn.innerHTML = PLAY;
  btn.setAttribute('aria-label', `Play the ${theme} mode animation`);
  btn.addEventListener('click', () => { v.play(); });
  v.addEventListener('play', () => { btn.hidden = true; });
  v.addEventListener('pause', () => { btn.hidden = false; });
  fig.append(v, btn);
  return { fig, video: v, theme, autoplay: !reducedMotion };
}

export function mountFlatPhones(section, manifest, env, { single = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `flatphones${single ? ' flatphones--single' : ''}`;
  const phones = ['light', 'dark'].map(t => phone(t, manifest.animation, env.reducedMotion));
  wrap.append(...phones.map(p => p.fig));
  let shown = phones[0];
  const visible = () => (single ? [shown] : phones);

  const bar = document.createElement('div');
  bar.className = 'flatphones__bar';
  if (single) {
    const modes = appearanceToggle({ label: 'Animation appearance', what: 'mode animation', className: 'flatphones__ap', onChange: mode => {
      const p = phones.find(q => q.theme === mode);
      if (!p || p === shown) return;
      shown.video.pause(); shown = p;
      phones.forEach(q => { q.fig.hidden = q !== shown; });
      shown.video.currentTime = 0; shown.video.play().catch(() => {});
    } });
    phones[1].fig.hidden = true;
    bar.append(modes);
  }
  const replay = document.createElement('button');
  replay.type = 'button'; replay.className = 'flatphones__replay'; replay.innerHTML = `${REPLAY}<span>Replay</span>`;
  replay.addEventListener('click', () => { for (const p of visible()) { p.video.currentTime = 0; p.video.play().catch(() => {}); } });
  bar.append(replay);
  wrap.append(bar);
  section.append(wrap);

  const io = new IntersectionObserver(entries => {
    for (const e of entries) for (const p of phones) {
      if (!e.isIntersecting || !visible().includes(p)) p.video.pause();
      else if (p.autoplay) p.video.play().catch(() => {}); // refused autoplay leaves the play button showing
    }
  }, { threshold: 0.35 });
  io.observe(wrap);
  return { phones, dispose() { io.disconnect(); wrap.remove(); } };
}
