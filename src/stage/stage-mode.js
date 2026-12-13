// Seconds since the last frame. A rAF timestamp can be earlier than the moment the loop started,
// so a negative step is clamped to 0 (a negative step once froze the rig reveal before its start).
export function frameDelta(t, last) {
  return Math.round(Math.min(0.05, Math.max(0, (t - last) / 1000 || 0)) * 1e6) / 1e6;
}
