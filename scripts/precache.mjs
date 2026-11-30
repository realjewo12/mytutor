// © MBOGLABS. All rights reserved.
// Runs automatically at the end of "npm run build" (see vite.config.js).
// Writes dist/sw-manifest.json: the list of files the service worker (public/sw.js)
// saves on the phone at the first visit, so the web app works offline after that.
//
// - "version" changes whenever any file changes -> phones download the new version.
// - Lessons are NOT in the list (they could be many megabytes): each lesson is
//   saved the first time it is opened online. The Android app (APK) contains
//   all lessons anyway.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const SKIP = [/^sw\.js$/, /^sw-manifest\.json$/, /^lessons\//, /\.map$/];

async function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full, base)));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

export async function writePrecacheManifest(distDir) {
  const files = (await listFiles(distDir)).filter((f) => !SKIP.some((re) => re.test(f))).sort();
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file);
    hash.update(await readFile(path.join(distDir, file)));
  }
  const manifest = { version: hash.digest('hex').slice(0, 12), files: ['./', ...files] };
  await writeFile(path.join(distDir, 'sw-manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

// Also usable by hand: node scripts/precache.mjs dist
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const m = await writePrecacheManifest(process.argv[2] || 'dist');
  console.log(`sw-manifest.json: version ${m.version}, ${m.files.length} files`);
}
