// Scans content/ and describes what exists, so the static page can load it without listing folders.
// CLI: node scripts/build-manifest.mjs  -> writes content/manifest.json
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SLOTS = 16;
const IMG = /\.(png|webp|jpe?g|gif)$/i;

function files(dir) { return existsSync(dir) ? readdirSync(dir) : []; }
function pad(n) { return String(n).padStart(2, '0'); }

// version: each image's address carries a short hash of its contents (?v=…), so a replaced sticker reaches
// browsers that cached the old one at once instead of after the day-long cache
function readPack(root, base, pack, version) {
  const dir = join(root, pack.id), names = files(dir);
  const url = f => `${base}${pack.id}/${f}` + (version ? `?v=${createHash('sha1').update(readFileSync(join(dir, f))).digest('hex').slice(0, 8)}` : '');
  const find = re => names.find(f => re.test(f));
  const stickers = [];
  for (let n = 1; n <= SLOTS; n++) {
    const p = pad(n);
    const art = find(new RegExp(`^${p}\\.(png|webp)$`, 'i'));
    const sketch = find(new RegExp(`^${p}-sketch\\.(png|webp|jpe?g)$`, 'i'));
    const prompt = find(new RegExp(`^${p}-prompt\\.txt$`, 'i'));
    const note = find(new RegExp(`^${p}-note\\.txt$`, 'i'));
    let back = null;
    if (sketch) back = { kind: 'sketch', src: url(sketch) };
    else if (prompt) back = { kind: 'prompt', text: readFileSync(join(dir, prompt), 'utf8').trim() };
    else if (note) back = { kind: 'note', text: readFileSync(join(dir, note), 'utf8').trim() };
    stickers.push({ n, src: art ? url(art) : null, back });
  }
  const process = names.filter(f => /^process-\d+\./i.test(f) && IMG.test(f)).sort().map(url);
  // the pack's design process (sketches, drawings), shown in a preview box: design-process-01.webp …
  const designProcess = names.filter(f => /^design-process-\d+\./i.test(f) && IMG.test(f)).sort().map(url);
  return { id: pack.id, name: pack.name, line: pack.line || '', kind: pack.kind || '', brief: pack.brief || '', tint: pack.tint, process, designProcess, stickers };
}

function readAnimation(root, base) {
  const dir = join(root, 'animation'), names = new Set(files(dir));
  const pick = f => (names.has(f) ? `${base}animation/${f}` : null);
  let parts = [];
  if (names.has('parts.json')) {
    parts = JSON.parse(readFileSync(join(dir, 'parts.json'), 'utf8'))
      .map(p => ({ ...p, src: `${base}animation/${p.src}` }));
  }
  return {
    light: pick('light.mp4'), lightWebm: pick('light.webm'),
    dark: pick('dark.mp4'), darkWebm: pick('dark.webm'),
    poster: pick('poster-light.jpg'), posterDark: pick('poster-dark.jpg'),
    parts,
  };
}

export function buildManifest(rootDir, base = 'content/', { version = false } = {}) {
  const packs = JSON.parse(readFileSync(join(rootDir, 'packs.json'), 'utf8'));
  return { packs: packs.map(p => readPack(rootDir, base, p, version)), animation: readAnimation(rootDir, base) };
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');
  writeFileSync(join(root, 'manifest.json'), JSON.stringify(buildManifest(root, 'content/', { version: true }), null, 2) + '\n');
  console.log('wrote content/manifest.json');
}
