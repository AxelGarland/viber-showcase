import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightFromPointer, lightFromTilt } from '../src/foil.js';

const rect = { left: 100, top: 200, width: 200, height: 400 };

test('the pointer over the centre of a pack puts the light in the middle', () => {
  assert.deepEqual(lightFromPointer(rect, 200, 400), { x: 0.5, y: 0.5 });
});

test('the pointer far outside a pack clamps the light to its edge', () => {
  assert.deepEqual(lightFromPointer(rect, -500, 9000), { x: 0, y: 1 });
});

test('a phone held flat lights the middle, tilting right moves the light right', () => {
  assert.deepEqual(lightFromTilt(0, 0), { x: 0.5, y: 0.5 });
  assert.ok(lightFromTilt(0, 20).x > 0.5);
  assert.ok(lightFromTilt(20, 0).y > 0.5);
});

test('extreme tilt clamps to the edges', () => {
  assert.deepEqual(lightFromTilt(90, -90), { x: 0, y: 1 });
});
