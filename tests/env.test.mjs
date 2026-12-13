import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectEnv } from '../src/env.js';

const mm = matches => q => ({ matches: matches.includes(q) });

test('a normal desktop browser gets full motion and WebGL', () => {
  const e = detectEnv({ matchMedia: mm([]), search: '', webglOk: () => true, touchPoints: 0 });
  assert.deepEqual([e.reducedMotion, e.webgl, e.touch], [false, true, false]);
});

test('?nowebgl forces the flat fallback even when WebGL works', () => {
  assert.equal(detectEnv({ matchMedia: mm([]), search: '?nowebgl', webglOk: () => true, touchPoints: 0 }).webgl, false);
});

test('a browser without WebGL gets the flat fallback', () => {
  assert.equal(detectEnv({ matchMedia: mm([]), search: '', webglOk: () => false, touchPoints: 0 }).webgl, false);
});

test('prefers-reduced-motion is honoured, and ?reducedmotion forces it', () => {
  assert.equal(detectEnv({ matchMedia: mm(['(prefers-reduced-motion: reduce)']), search: '', webglOk: () => true, touchPoints: 0 }).reducedMotion, true);
  assert.equal(detectEnv({ matchMedia: mm([]), search: '?reducedmotion', webglOk: () => true, touchPoints: 0 }).reducedMotion, true);
});

test('a coarse pointer or touch points mean touch', () => {
  assert.equal(detectEnv({ matchMedia: mm(['(pointer: coarse)']), search: '', webglOk: () => true, touchPoints: 0 }).touch, true);
  assert.equal(detectEnv({ matchMedia: mm([]), search: '', webglOk: () => true, touchPoints: 5 }).touch, true);
});

test('requestMotion asks for iOS permission only once, and only when called', async () => {
  let asked = 0;
  const e = detectEnv({ matchMedia: mm([]), search: '', webglOk: () => true, touchPoints: 5,
    orientation: { requestPermission: async () => { asked++; return 'granted'; } } });
  assert.equal(asked, 0);
  assert.equal(await e.requestMotion(), true);
  assert.equal(await e.requestMotion(), true);
  assert.equal(asked, 1);
});

test('requestMotion resolves false when iOS permission is denied', async () => {
  const e = detectEnv({ matchMedia: mm([]), search: '', webglOk: () => true, touchPoints: 5,
    orientation: { requestPermission: async () => 'denied' } });
  assert.equal(await e.requestMotion(), false);
});
