// What this browser can do. detectEnv takes its inputs so it can be tested; `env` is the live instance.
export function detectEnv({ matchMedia, search = '', webglOk, touchPoints = 0, orientation = null }) {
  const q = new URLSearchParams(search);
  const reducedMotion = q.has('reducedmotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const webgl = !q.has('nowebgl') && webglOk();
  const touch = matchMedia('(pointer: coarse)').matches || touchPoints > 0;
  let motion = null; // memoised answer: asked at most once
  function requestMotion() {
    if (!motion) {
      motion = orientation && typeof orientation.requestPermission === 'function'
        ? orientation.requestPermission().then(r => r === 'granted', () => false)
        : Promise.resolve(Boolean(orientation) || touch);
    }
    return motion;
  }
  return { reducedMotion, webgl, touch, requestMotion };
}

function webglOk() {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); }
  catch { return false; }
}

export const env = typeof window === 'undefined' ? null : detectEnv({
  matchMedia: q => window.matchMedia(q),
  search: location.search,
  webglOk,
  touchPoints: navigator.maxTouchPoints || 0,
  orientation: window.DeviceOrientationEvent || null,
});
