import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGiftState } from '../src/gift-state.js';

test('lingering 1.5 s in the pin auto-opens pack 0 exactly once', () => {
  const g = createGiftState({ packCount: 3 });
  assert.equal(g.tick(400), null);
  assert.equal(g.tick(1500), 0);
  assert.equal(g.tick(2000), null);
  assert.equal(g.tick(5000), null);
});

test('after touched(), tick never auto-opens', () => {
  const g = createGiftState({ packCount: 3 });
  g.touched();
  assert.equal(g.tick(1500), null);
  assert.equal(g.tick(9000), null);
});

test('tear moves closed → tearing, and only opened() moves it to open', () => {
  const g = createGiftState({ packCount: 3 });
  assert.equal(g.state(1), 'closed');
  g.tear(1);
  assert.equal(g.state(1), 'tearing');
  g.tear(1);
  assert.equal(g.state(1), 'tearing');
  g.opened(1);
  assert.equal(g.state(1), 'open');
});

test('close on an open pack returns it to closed', () => {
  const g = createGiftState({ packCount: 3 });
  g.tear(1); g.opened(1); g.close(1);
  assert.equal(g.state(1), 'closed');
});

test('tear on a non-closed pack is a no-op and returns false', () => {
  const g = createGiftState({ packCount: 3 });
  assert.equal(g.tear(2), true);
  g.opened(2);
  assert.equal(g.tear(2), false);
  assert.equal(g.state(2), 'open');
});

test('tick does not auto-open a pack someone already tore', () => {
  const g = createGiftState({ packCount: 3 });
  g.tear(0);
  assert.equal(g.tick(1500), null);
});

test('an out-of-range pack index throws', () => {
  const g = createGiftState({ packCount: 3 });
  assert.throws(() => g.tear(3), RangeError);
});

test('closing a pack mid-tear resets it, and a late opened() does not reopen it', () => {
  const g = createGiftState({ packCount: 3 });
  g.tear(0);
  g.close(0);
  assert.equal(g.state(0), 'closed');
  g.opened(0);
  assert.equal(g.state(0), 'closed');
  assert.equal(g.tear(0), true);
});
