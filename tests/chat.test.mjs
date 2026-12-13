import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatPacks, createThread, clockTime } from '../src/chat-model.js';

const manifest = { packs: [
  { id: 'a', name: 'A', tint: 'fire', stickers: Array.from({ length: 16 }, (_, i) => ({ n: i + 1, src: `a/${i + 1}.webp` })) },
  { id: 'b', name: 'B', tint: 'ice', stickers: Array.from({ length: 16 }, (_, i) => ({ n: i + 1, src: i === 15 ? null : `b/${i + 1}.webp` })) },
  { id: 'c', name: 'C', tint: 'mood', stickers: Array.from({ length: 16 }, (_, i) => ({ n: i + 1, src: null })) },
] };

test('one keyboard tab per pack, holding only stickers that exist', () => {
  const packs = chatPacks(manifest);
  assert.equal(packs.length, 3);
  assert.equal(packs[0].stickers.length, 16);
  assert.equal(packs[0].icon, 'a/1.webp');
  assert.equal(packs[1].stickers.length, 15);
  assert.equal(packs[2].stickers.length, 0);
  assert.equal(packs[2].icon, null);
});

test('the thread keeps at most `cap` messages; the oldest falls off', () => {
  const t = createThread(3);
  assert.deepEqual(t.add(1), []);
  t.add(2); t.add(3);
  assert.deepEqual(t.add(4), [1]);
  assert.deepEqual(t.list(), [2, 3, 4]);
});

test('clock time is zero-padded 24-hour', () => {
  assert.equal(clockTime(new Date(2026, 11, 12, 9, 5)), '09:05');
  assert.equal(clockTime(new Date(2026, 11, 12, 21, 50)), '21:50');
});
