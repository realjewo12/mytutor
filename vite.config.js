// © MBOGLABS. All rights reserved.
// Vite = the dev server (npm run dev) and the build tool (npm run build).
import { defineConfig } from 'vite';
import { writePrecacheManifest } from './scripts/precache.mjs';

// Tiny plugin: after "npm run build", list the files the offline cache must keep.
function offlineCacheList() {
  let outDir = 'dist';
  return {
    name: 'mytutor-offline-cache-list',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir; },
    async closeBundle() {
      const m = await writePrecacheManifest(outDir);
      console.log(`\n✔ offline cache list: version ${m.version}, ${m.files.length} files`);
    },
  };
}

export default defineConfig({
  // './' makes every path in the built app relative, so the same build works
  // on a website, as an installed web app, and inside the Android app (Capacitor).
  base: './',
  server: {
    // Lets a phone on the same Wi-Fi open the dev app (see README).
    host: true,
  },
  plugins: [offlineCacheList()],
});
