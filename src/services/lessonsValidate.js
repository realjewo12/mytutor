// © MBOGLABS. All rights reserved.
// Checks a class's lessons manifest (public/lessons/<class-id>/manifest.json).
// No browser features here, so the app AND "npm run check:lessons" use it.
//
// A class has SUBJECTS; each subject has LESSONS. Each subject's files live in
// a folder named after the subject id:  lessons/<class-id>/<subject-id>/<file>
//
// {
//   "version": 2,
//   "subjects": [
//     { "id": "maths",
//       "name": { "en": "Mathematics", "fr": "Mathématiques" },
//       "icon": "🔢",                                                    (optional)
//       "lessons": [
//         { "id": "counting-to-10",
//           "title": { "en": "Counting to 10", "fr": "Compter jusqu'à 10" },
//           "file":  "counting-to-10.html",          -> lessons/class-1/maths/counting-to-10.html
//           "icon":  "🔟" }                                               (optional)
//       ] }
//   ]
// }

const LANGS = ['en', 'fr'];
const ID = /^[a-z0-9-]+$/;

/**
 * SECURITY: a lesson file must be a page INSIDE its subject folder.
 * Refused: "../" (leaving the folder), "/..." (absolute), "http:", "javascript:"
 * (any ":"), backslashes, spaces. So a manifest can never open a remote website.
 */
export function isSafeLessonFile(file) {
  return (
    typeof file === 'string' &&
    /\.html$/i.test(file) &&
    !file.startsWith('/') &&
    !file.includes('..') &&
    !file.includes(':') &&
    !file.includes('\\') &&
    !/\s/.test(file)
  );
}

export function validateLessonsManifest(manifest, where = 'manifest.json') {
  const fail = (msg) => { throw new Error(`${where}: ${msg}`); };
  if (!manifest || !Array.isArray(manifest.subjects)) {
    fail('"subjects" must be a list (it can be empty). See docs/LESSONS.md.');
  }

  const subjectIds = new Set();
  manifest.subjects.forEach((subject, i) => {
    const at = `subject #${i + 1}`;
    if (!subject.id || !ID.test(subject.id)) fail(`${at}: "id" is required (lowercase letters, digits and "-"); it is also the folder name.`);
    if (subjectIds.has(subject.id)) fail(`subject id "${subject.id}" is used twice.`);
    subjectIds.add(subject.id);
    checkText(subject.name, `subject "${subject.id}" name`, fail);
    checkIcon(subject.icon, `subject "${subject.id}"`, fail);
    if (!Array.isArray(subject.lessons)) fail(`subject "${subject.id}": "lessons" must be a list (it can be empty).`);

    const lessonIds = new Set();
    subject.lessons.forEach((lesson, j) => {
      const lat = `subject "${subject.id}", lesson #${j + 1}`;
      if (!lesson.id || !ID.test(lesson.id)) fail(`${lat}: "id" is required (lowercase letters, digits and "-").`);
      if (lessonIds.has(lesson.id)) fail(`subject "${subject.id}": lesson id "${lesson.id}" is used twice.`);
      lessonIds.add(lesson.id);
      checkText(lesson.title, `${lat} ("${lesson.id}") title`, fail);
      if (!isSafeLessonFile(lesson.file)) {
        fail(`${lat} ("${lesson.id}"): "file" must be an .html file inside the "${subject.id}" folder, e.g. "${lesson.id}.html".`);
      }
      checkIcon(lesson.icon, lat, fail);
    });
  });
  return manifest;
}

function checkText(obj, where, fail) {
  if (!obj || typeof obj !== 'object') fail(`${where} needs { "en": "...", "fr": "..." }.`);
  for (const lang of LANGS) {
    if (typeof obj[lang] !== 'string' || obj[lang].trim() === '') fail(`${where} is missing "${lang}".`);
  }
}

function checkIcon(icon, where, fail) {
  if (icon !== undefined && (typeof icon !== 'string' || icon.length > 8)) {
    fail(`${where}: "icon" must be one emoji, e.g. "🔢".`);
  }
}
