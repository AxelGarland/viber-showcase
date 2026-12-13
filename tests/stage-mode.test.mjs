import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameDelta } from '../src/stage/stage-mode.js';

test('a frame stamped before the loop started gives a zero step, never a negative one', () => {
  assert.equal(frameDelta(1000, 1008), 0);
});

test('frame steps are in seconds and capped at 50 ms', () => {
  assert.equal(frameDelta(1016, 1000), 0.016);
  assert.equal(frameDelta(5000, 1000), 0.05);
});
