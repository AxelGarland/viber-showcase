// Chromatic foil: the look lives in CSS (styles/foil.css); this moves the light through --lx / --ly.
const clamp = v => Math.min(1, Math.max(0, v));
const round = v => Math.round(v * 1000) / 1000;

export function lightFromPointer(rect, clientX, clientY) {
  return { x: round(clamp((clientX - rect.left) / rect.width)), y: round(clamp((clientY - rect.top) / rect.height)) };
}

// beta / gamma in degrees, relative to how the phone was held when tilt started. ±30° covers the full sweep.
export function lightFromTilt(beta, gamma) {
  return { x: round(clamp(0.5 + gamma / 60)), y: round(clamp(0.5 + beta / 60)) };
}

const foils = new Set();
let tiltOn = false, base = null;

function onTilt(e) {
  if (e.beta == null) return;
  base ??= { b: e.beta, g: e.gamma };
  const l = lightFromTilt(e.beta - base.b, e.gamma - base.g);
  for (const f of foils) f.setLight(l.x, l.y);
}

export function startTilt() {
  if (tiltOn || typeof window === 'undefined') return;
  tiltOn = true;
  window.addEventListener('deviceorientation', onTilt);
}

export function createFoil(el, { tint = 'pink', idle = true } = {}) {
  el.dataset.tint = tint;
  const f = {
    setLight(x, y) { el.style.setProperty('--lx', x); el.style.setProperty('--ly', y); el.classList.add('is-lit'); },
    destroy() { foils.delete(f); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); },
  };
  function move(e) {
    if (e.pointerType !== 'mouse') return;
    const l = lightFromPointer(el.getBoundingClientRect(), e.clientX, e.clientY);
    f.setLight(l.x, l.y);
  }
  function leave() { el.classList.remove('is-lit'); }
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  el.classList.toggle('foil--idle', idle);
  foils.add(f);
  return f;
}
