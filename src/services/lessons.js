// © MBOGLABS. All rights reserved.
// 🔌 Lesson plug-in: reads the subjects and lessons of a class from its manifest.
// classes.json says where:  "lessons": "lessons/class-1/manifest.json"
// Lesson pages:             lessons/class-1/<subject-id>/<file>.html
// See docs/LESSONS.md.

import { validateLessonsManifest } from './lessonsValidate.js';
import * as storage from './storage.js';
import { isDemo } from './demo.js';

/**
 * Returns one of:
 *   { status: 'ok', subjects: [...] }
 *   { status: 'none' }               no manifest yet = no lessons for this class (normal)
 *   { status: 'error', message }     manifest exists but is broken (for you, the developer)
 */
export async function loadSubjects(cls) {
  if (!cls.lessons) return { status: 'none' };
  let text;
  try {
    const res = await fetch(cls.lessons, { cache: 'no-cache' });
    if (!res.ok) return { status: 'none' };
    text = await res.text();
  } catch {
    return { status: 'none' };
  }
  // The dev server answers missing files with the app's own HTML page: treat as "no lessons".
  if (text.trimStart().startsWith('<')) return { status: 'none' };
  try {
    const manifest = validateLessonsManifest(JSON.parse(text), cls.lessons);
    return { status: 'ok', subjects: manifest.subjects.filter((s) => !(isDemo && s.id === 'test')) }; // no developer test page in the demo
  } catch (err) {
    return { status: 'error', message: err instanceof SyntaxError ? `${cls.lessons}: not valid JSON.` : err.message };
  }
}

/** Find a subject (and optionally a lesson) of a class. Returns null if it no longer exists. */
export async function findSubject(cls, subjectId) {
  const result = await loadSubjects(cls);
  return result.status === 'ok' ? result.subjects.find((s) => s.id === subjectId) ?? null : null;
}

/** Address of a lesson page, with the language for the lesson to start in. */
export function lessonUrl(cls, subject, lesson, lang) {
  const classFolder = cls.lessons.replace(/[^/]+$/, ''); // "lessons/class-1/"
  return `${classFolder}${subject.id}/${lesson.file}?lang=${encodeURIComponent(lang)}`;
}

// What is open (kept so a page reload, or the phone's Back button, still works).
export async function setOpen(classId, subjectId, lessonId = null) {
  await storage.set('openLesson', { classId, subjectId, lessonId });
}

export async function getOpen() {
  return storage.get('openLesson');
}
