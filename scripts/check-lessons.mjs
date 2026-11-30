// © MBOGLABS. All rights reserved.
// Run with: npm run check:lessons
// For every class in classes.json: checks its lessons manifest (if any) and
// that every lesson file really exists in lessons/<class-id>/<subject-id>/.
import { readFile, access } from 'node:fs/promises';
import { validateClassesConfig } from '../src/services/classesValidate.js';
import { validateLessonsManifest } from '../src/services/lessonsValidate.js';

const publicDir = new URL('../public/', import.meta.url);
let problems = 0;

const config = validateClassesConfig(JSON.parse(await readFile(new URL('config/classes.json', publicDir), 'utf8')));

for (const sub of config.subsystems) {
  for (const cls of sub.classes) {
    if (!cls.lessons) { console.log(`· ${cls.id}: no "lessons" path in classes.json`); continue; }
    const manifestUrl = new URL(cls.lessons, publicDir);
    let raw;
    try { raw = await readFile(manifestUrl, 'utf8'); } catch { console.log(`· ${cls.id}: no lessons yet`); continue; }
    try {
      const manifest = validateLessonsManifest(JSON.parse(raw), cls.lessons);
      const missing = [];
      const counts = [];
      for (const subject of manifest.subjects) {
        for (const lesson of subject.lessons) {
          const path = `${subject.id}/${lesson.file}`;
          try { await access(new URL(path, manifestUrl)); } catch { missing.push(path); }
        }
        counts.push(`${subject.id} ${subject.lessons.length}`);
      }
      if (missing.length) { problems++; console.error(`✘ ${cls.id}: missing file(s): ${missing.join(', ')}`); }
      else console.log(`✔ ${cls.id}: ${manifest.subjects.length} subject(s): ${counts.join(', ')}`);
    } catch (err) {
      problems++;
      console.error(`✘ ${cls.id}: ${err instanceof SyntaxError ? 'manifest.json is not valid JSON' : err.message}`);
    }
  }
}
console.log(problems ? `\n${problems} problem(s) found.` : '\nAll lessons OK.');
process.exit(problems ? 1 : 0);
