import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignmentUrl } from '../src/downloads.js';

test('the assignment ZIP link is read from downloads.json', () => {
  assert.equal(assignmentUrl({ assignment: 'https://x.test/all.zip' }), 'https://x.test/all.zip');
  assert.equal(assignmentUrl({ everything: 'https://x.test/old.zip' }), 'https://x.test/old.zip');
});

test('an empty or missing link gives null, so the button is disabled', () => {
  assert.equal(assignmentUrl({ assignment: '' }), null);
  assert.equal(assignmentUrl({}), null);
  assert.equal(assignmentUrl(), null);
});

test('a non-http link is refused', () => {
  assert.equal(assignmentUrl({ assignment: 'javascript:alert(1)' }), null);
  assert.equal(assignmentUrl({ assignment: 'ftp://x.test/a.zip' }), null);
});
