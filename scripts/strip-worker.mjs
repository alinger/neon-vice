/* Remove the unused three-mesh-bvh worker after a single-file build.
   The game never instantiates GenerateMeshBVHWorker (no GLB/BVH loading),
   so dist/index.html is fully standalone without this extra asset.
   Also scrub leftover non-GamePix https:// strings that trip portal validators. */
import { readdirSync, unlinkSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), 'dist');
let removed = 0;
for (const name of readdirSync(dist)) {
  if (/^generateMeshBVH\.worker-[A-Za-z0-9_-]+\.js$/.test(name)) {
    unlinkSync(join(dist, name));
    removed += 1;
  }
}
console.log(`[single-file] removed ${removed} unused worker asset(s)`);

const htmlPath = join(dist, 'index.html');
let html = readFileSync(htmlPath, 'utf8');
const before = html;
// Keep GamePix SDK + XML namespace; strip everything else that looks like an absolute URL.
html = html.replace(/https?:\/\/(?!(?:integration\.)?gamepix\.com(?:\/|"|'|\s|$)|www\.w3\.org\/)[^\s"'`)<|,]+/g, '');
if (html !== before) {
  writeFileSync(htmlPath, html);
  console.log('[single-file] scrubbed non-GamePix absolute URLs from dist/index.html');
} else {
  console.log('[single-file] no extra absolute URLs to scrub');
}
