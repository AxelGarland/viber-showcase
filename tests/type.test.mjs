import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitWords, nearestIndex, counterText } from '../src/type.js';

test('splitWords keeps words in order and marks the last one', () => {
  assert.deepEqual(splitWords('AI Creative Designer Assignment'), [
    { text: 'AI', i: 0, last: false }, { text: 'Creative', i: 1, last: false },
    { text: 'Designer', i: 2, last: false }, { text: 'Assignment', i: 3, last: true },
  ]);
});

test('splitWords ignores extra spaces and handles empty text', () => {
  assert.deepEqual(splitWords('  Thank   you '), [{ text: 'Thank', i: 0, last: false }, { text: 'you', i: 1, last: true }]);
  assert.deepEqual(splitWords(''), []);
  assert.deepEqual(splitWords(undefined), []);
});

test('nearestIndex picks the item whose centre is closest to the middle', () => {
  assert.equal(nearestIndex([100, 300, 500, 700], 480), 2);
  assert.equal(nearestIndex([100, 300], -50), 0);
  assert.equal(nearestIndex([], 10), -1);
});

test('counterText pads to two digits', () => {
  assert.equal(counterText(6, 16), '07 / 16');
  assert.equal(counterText(-1, 16), '01 / 16');
  assert.equal(counterText(15, 16), '16 / 16');
});
