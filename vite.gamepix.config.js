import { defineConfig } from 'vite';

/** GamePix forbids external resource URLs; three-player-controller hardcodes unpkg DRACO. */
function scrubExternalUrls() {
  const replacements = [
    ['https://unpkg.com/three@0.186.0/examples/jsm/libs/draco/gltf/', ''],
    ['https://jcgt.org/published/0007/04/01/', ''],
  ];
  return {
    name: 'scrub-external-urls',
    transform(code) {
      let next = code;
      let changed = false;
      for (const [from, to] of replacements) {
        if (next.includes(from)) {
          next = next.split(from).join(to);
          changed = true;
        }
      }
      return changed ? { code: next, map: null } : null;
    },
  };
}

/** Multi-file build for GamePix: tiny index.html + relative assets (no 50MB singlefile). */
export default defineConfig({
  base: './',
  plugins: [scrubExternalUrls()],
  build: {
    outDir: 'dist-gamepix',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: { port: 5173, strictPort: false },
});
