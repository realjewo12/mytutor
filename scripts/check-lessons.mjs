// © MBOGLABS. All rights reserved.
// Run with: npm run check:lessons
// For every class in classes.json, checks its lessons manifest (if any):
//   ✘ error   (the command fails, and so does the demo build):
//             bad manifest, missing lesson file, EMPTY lesson file
//   ⚠ warning (reported, but the command still passes):
//             an .html file in the class folder that no manifest entry lists
//             (users never see it: forgotten, misnamed or in the wrong folder)
import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validateClassesConfig } from '../src/services/classesValidate.js';
import { validateLessonsManifest } from '../src/services/lessonsValidate.js';

const publicDir = new URL('../public/', import.meta.url);
let problems = 0;
let warnings = 0;

const config = validateClassesConfig(JSON.parse(await readFile(new URL('config/classes.json', publicDir), 'utf8')));

/** All .html files under a folder, as paths relative to it ("maths/shapes.html"). */
async function htmlFilesIn(dir) {
  const out = [];
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const f of await htmlFilesIn(full)) out.push(`${entry.name}/${f}`);
    } else if (/\.html$/i.test(entry.name)) {
      out.push(entry.name);
    }
  }
  return out;
}

for (const sub of config.subsystems) {
  for (const cls of sub.classes) {
    if (!cls.lessons) { console.log(`· ${cls.id}: no "lessons" path in classes.json`); continue; }
    const manifestUrl = new URL(cls.lessons, publicDir);
    let raw;
    try { raw = await readFile(manifestUrl, 'utf8'); } catch { console.log(`· ${cls.id}: no lessons yet`); continue; }
    try {
      const manifest = validateLessonsManifest(JSON.parse(raw), cls.lessons);
      const missing = [];
      const empty = [];
      const listed = new Set();
      const counts = [];
      for (const subject of manifest.subjects) {
        for (const lesson of subject.lessons) {
          const rel = `${subject.id}/${lesson.file}`;
          listed.add(rel);
          try {
            if ((await stat(new URL(rel, manifestUrl))).size === 0) empty.push(rel);
          } catch {
            missing.push(rel);
          }
        }
        counts.push(`${subject.id} ${subject.lessons.length}`);
      }

      const classDir = path.dirname(fileURLToPath(manifestUrl));
      const unlisted = (await htmlFilesIn(classDir)).filter((f) => !listed.has(f));

      if (missing.length || empty.length) {
        problems++;
        if (missing.length) console.error(`✘ ${cls.id}: missing file(s): ${missing.join(', ')}`);
        if (empty.length) console.error(`✘ ${cls.id}: EMPTY file(s) (0 bytes): ${empty.join(', ')}`);
      } else {
        console.log(`✔ ${cls.id}: ${manifest.subjects.length} subject(s): ${counts.join(', ')}`);
      }
      if (unlisted.length) {
        warnings++;
        console.warn(`⚠ ${cls.id}: not listed in manifest.json (users cannot open them): ${unlisted.join(', ')}`);
      }
    } catch (err) {
      problems++;
      console.error(`✘ ${cls.id}: ${err instanceof SyntaxError ? 'manifest.json is not valid JSON' : err.message}`);
    }
  }
}

if (problems) console.log(`\n${problems} problem(s) found.`);
else console.log(`\nAll lessons OK.${warnings ? ` (${warnings} warning(s) above)` : ''}`);
process.exit(problems ? 1 : 0);
