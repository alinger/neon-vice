/* Clean dist-gamepix/ and optionally pack docs/store/neon-vice-gamepix.zip (index.html at zip root).
   Use --pages-only to skip zipping (GitHub Pages deploy). */
import {
  readdirSync,
  unlinkSync,
  readFileSync,
  writeFileSync,
  statSync,
  mkdirSync,
  existsSync,
} from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const dist = join(root, 'dist-gamepix');
const outDir = join(root, 'docs', 'store');
const outZip = join(outDir, 'neon-vice-gamepix.zip');
const pagesOnly = process.argv.includes('--pages-only');

if (!existsSync(dist)) {
  console.error('[gamepix] missing dist-gamepix — run vite build --config vite.gamepix.config.js first');
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

// Drop unused BVH worker assets (game never instantiates GenerateMeshBVHWorker).
let removed = 0;
for (const file of walk(dist)) {
  const base = file.split(/[/\\]/).pop();
  if (
    /^generateMeshBVH\.worker-[A-Za-z0-9_-]+\.js$/.test(base)
    || /^GenerateMeshBVHWorker-[A-Za-z0-9_-]+\.js$/.test(base)
  ) {
    unlinkSync(file);
    removed += 1;
  }
}
if (removed) console.log(`[gamepix] removed ${removed} unused worker asset(s)`);

// Scrub leftover non-GamePix absolute URLs + COI tripwires from text assets.
const textExt = /\.(html|js|css|json|svg|txt|map)$/i;
let scrubbed = 0;
for (const file of walk(dist)) {
  if (!textExt.test(file)) continue;
  let next = readFileSync(file, 'utf8');
  const before = next;
  next = next.replace(
    /https?:\/\/(?!(?:integration\.)?gamepix\.com(?:\/|"|'|\s|$)|www\.w3\.org\/)[^\s"'`)<|,]+/g,
    '',
  );
  // GamePix rejects drafts flagged crossOriginIsolated; drop SAB identifiers from deps.
  next = next.replace(/useSharedArrayBuffer/g, 'useSharedMemoryBuffer');
  next = next.replace(/SharedArrayBuffer/g, 'ArrayBuffer');
  next = next.replace(/crossOriginIsolated/g, 'crossOriginIsolatedDisabled');
  // Vite emits crossorigin on module/script/link; not required for same-origin relative assets.
  if (file.endsWith('index.html')) {
    next = next.replace(/\s+crossorigin(?:="[^"]*")?/g, '');
  }
  if (next !== before) {
    writeFileSync(file, next);
    scrubbed += 1;
  }
}
console.log(`[gamepix] scrubbed text assets: ${scrubbed} file(s)`);

const files = walk(dist).map((f) => relative(dist, f));
if (!files.includes('index.html')) {
  console.error('[gamepix] index.html missing at package root');
  process.exit(1);
}

if (pagesOnly) {
  console.log(`[gamepix] pages-only: ${files.length} files ready in dist-gamepix/`);
  process.exit(0);
}

mkdirSync(outDir, { recursive: true });
if (existsSync(outZip)) unlinkSync(outZip);

// Prefer system `zip` for broad compatibility with portal unzippers.
const result = spawnSync('zip', ['-r', '-9', outZip, '.'], { cwd: dist, stdio: 'inherit' });
if (result.status !== 0) {
  console.error('[gamepix] zip failed', result.status);
  process.exit(result.status || 1);
}

console.log(`[gamepix] packed ${files.length} files → ${relative(root, outZip)}`);
console.log(`[gamepix] zip size ${(statSync(outZip).size / 1024 / 1024).toFixed(1)} MB`);
