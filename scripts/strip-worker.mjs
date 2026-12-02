/* Remove the unused three-mesh-bvh worker after a single-file build.
   The game never instantiates GenerateMeshBVHWorker (no GLB/BVH loading),
   so dist/index.html is fully standalone without this extra asset. */
import { readdirSync, unlinkSync } from 'node:fs';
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
