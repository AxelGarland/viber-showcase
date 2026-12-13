// Pure maths for the sticker depth stack: page scroll -> which sticker is in front, and how each one sits.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Position in the stack (0 = first sticker in front, count-1 = last) for a page scroll value.
export function stackIndex(scrollY, origin, step, count) {
  if (count <= 1) return 0;
  return clamp((scrollY - origin) / step, 0, count - 1);
}

// d = sticker index minus the stack position: 0 is in front, positive is behind, negative has been passed.
export function depthPose(d) {
  if (d >= 0) {
    const fade = d > 2 ? clamp(3 - d, 0, 1) : 1; // at most two stickers show behind the front one
    const dim = 1 - 0.68 * Math.min(d, 1) - 0.12 * clamp(d - 1, 0, 1); // and they stay faint, so the front one holds the focus
    return { z: -d * 150 || 0, y: -d * 42 || 0, scale: 1 - Math.min(d, 5) * 0.03, opacity: +(dim * fade).toFixed(3), visible: d < 3, front: d < 0.5, zIndex: 100 - Math.round(d * 10) };
  }
  const t = -d; // 0..1 as it flies past
  return { z: t * 420, y: -t * 70, scale: 1 + t * 0.08, opacity: clamp(1 - t * 1.8, 0, 1), visible: t < 0.6, front: false, zIndex: 110 + Math.round(t * 10) }; // lifts up and away, clear of the packs
}

export function openHeight({ originOff, vh, step, count, tail }) {
  return originOff + vh + Math.max(0, count - 1) * step + tail;
}

// After the last sticker, a little more scroll opens the next pack (none after the last pack).
export const CHAIN_AFTER = 0.8;
export function nextPackDue({ raw, count, index, packCount }) {
  if (index >= packCount - 1) return null;
  return raw >= count - 1 + CHAIN_AFTER ? index + 1 : null;
}
