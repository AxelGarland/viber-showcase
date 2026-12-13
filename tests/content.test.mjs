import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildManifest } from '../scripts/build-manifest.mjs';

const PACKS = [
  { id: 'pack-1-character', name: 'Hand-drawn character', tint: 'pink' },
  { id: 'pack-2-ai-winter', name: 'AI winter set', tint: 'blue' },
  { id: 'pack-3-mixed', name: 'Mixed styles', tint: 'mint' },
];

function fixture(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'showcase-'));
  writeFileSync(join(root, 'packs.json'), JSON.stringify(PACKS));
  for (const p of PACKS) mkdirSync(join(root, p.id));
  for (const [rel, body] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, body);
  }
  return root;
}

test('pack folder files become 16 sticker slots with sketches and process images', () => {
  const root = fixture({
    'pack-1-character/01.png': 'x',
    'pack-1-character/01-sketch.jpg': 'x',
    'pack-1-character/03.png': 'x',
    'pack-1-character/process-01.jpg': 'x',
  });
  const m = buildManifest(root);
  const p = m.packs[0];
  assert.equal(p.stickers.length, 16);
  assert.equal(p.stickers[0].src, 'content/pack-1-character/01.png');
  assert.equal(p.stickers[0].back.kind, 'sketch');
  assert.equal(p.stickers[0].back.src, 'content/pack-1-character/01-sketch.jpg');
  assert.deepEqual([p.stickers[1].src, p.stickers[1].back], [null, null]);
  assert.equal(p.stickers[2].src, 'content/pack-1-character/03.png');
  assert.equal(p.stickers[2].back, null);
  assert.deepEqual(p.process, ['content/pack-1-character/process-01.jpg']);
  assert.deepEqual(p.designProcess, []);
  assert.equal(p.tint, 'pink');
});

test('a prompt text file becomes the sticker back text', () => {
  const root = fixture({ 'pack-2-ai-winter/01.png': 'x', 'pack-2-ai-winter/01-prompt.txt': 'a snowy owl, flat style\n' });
  const s = buildManifest(root).packs[1].stickers[0];
  assert.deepEqual(s.back, { kind: 'prompt', text: 'a snowy owl, flat style' });
});

test('files outside slots 01-16 are ignored', () => {
  const root = fixture({ 'pack-3-mixed/17.png': 'x', 'pack-3-mixed/cover.png': 'x', 'pack-3-mixed/16.png': 'x' });
  const st = buildManifest(root).packs[2].stickers;
  assert.equal(st.filter(s => s.src).length, 1);
  assert.equal(st[15].src, 'content/pack-3-mixed/16.png');
});

test('an empty content tree gives three packs of 16 placeholders and no animation', () => {
  const m = buildManifest(fixture());
  assert.equal(m.packs.length, 3);
  for (const p of m.packs) assert.ok(p.stickers.every((s, i) => s.n === i + 1 && s.src === null));
  assert.deepEqual(m.animation, { light: null, lightWebm: null, dark: null, darkWebm: null, poster: null, posterDark: null, parts: [] });
});

test('animation files and rig parts are picked up', () => {
  const root = fixture({
    'animation/light.mp4': 'x', 'animation/light.webm': 'x', 'animation/dark.mp4': 'x', 'animation/poster-light.jpg': 'x',
    'animation/parts.json': JSON.stringify([{ src: 'parts/body.png', x: 1, y: 2, rot: 0, scale: 1, z: 0 }]),
  });
  const a = buildManifest(root).animation;
  assert.equal(a.light, 'content/animation/light.mp4');
  assert.equal(a.lightWebm, 'content/animation/light.webm');
  assert.equal(a.darkWebm, null);
  assert.equal(a.poster, 'content/animation/poster-light.jpg');
  assert.equal(a.parts[0].src, 'content/animation/parts/body.png');
});
