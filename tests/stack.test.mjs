import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stackIndex, depthPose, openHeight, nextPackDue } from '../src/stack-math.js';

test('stackIndex maps page scroll past the origin to a sticker position', () => {
  assert.equal(stackIndex(1000, 1000, 200, 16), 0);
  assert.equal(stackIndex(1300, 1000, 200, 16), 1.5);
  assert.equal(stackIndex(500, 1000, 200, 16), 0);       // above the origin: first sticker
  assert.equal(stackIndex(99999, 1000, 200, 16), 15);    // past the end: last sticker
  assert.equal(stackIndex(1200, 1000, 200, 1), 0);
});

test('depthPose: the front sticker sits flat and fully visible', () => {
  const p = depthPose(0);
  assert.equal(p.z, 0); assert.equal(p.opacity, 1); assert.equal(p.visible, true); assert.equal(p.front, true);
});

test('depthPose: stickers behind recede and fade out after a few', () => {
  const a = depthPose(1), b = depthPose(3), far = depthPose(9);
  assert.ok(a.z < 0 && b.z < a.z);
  assert.ok(b.y < a.y && a.y < 0);         // stacked up and back
  assert.ok(a.opacity < 1 && a.opacity > b.opacity); // the ones behind are dimmer than the front one
  assert.equal(far.visible, false);
  assert.ok(a.zIndex > b.zIndex);
});

test('depthPose: a passed sticker flies toward the viewer and fades', () => {
  const p = depthPose(-0.5), gone = depthPose(-1.2);
  assert.ok(p.z > 0); assert.ok(p.opacity > 0 && p.opacity < 1); assert.equal(p.front, false);
  assert.equal(gone.visible, false);
  assert.ok(p.zIndex > depthPose(0.4).zIndex);
});

test('openHeight leaves room to scroll through every sticker from the origin', () => {
  // origin 300px into the section, viewport 800, step 200, 16 stickers, 400 tail
  assert.equal(openHeight({ originOff: 300, vh: 800, step: 200, count: 16, tail: 400 }), 300 + 800 + 15 * 200 + 400);
});

test('nextPackDue: scrolling well past the last sticker moves on to the next pack', () => {
  // raw = unclamped (scroll - origin) / step
  assert.equal(nextPackDue({ raw: 14.9, count: 16, index: 0, packCount: 3 }), null);
  assert.equal(nextPackDue({ raw: 15.9, count: 16, index: 0, packCount: 3 }), 1);
  assert.equal(nextPackDue({ raw: 15.9, count: 16, index: 1, packCount: 3 }), 2);
  assert.equal(nextPackDue({ raw: 99, count: 16, index: 2, packCount: 3 }), null); // last pack: carry on down the page
});
