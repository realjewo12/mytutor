// © MBOGLABS. All rights reserved.
// Shows ONE lesson page inside a SANDBOXED frame.
//
// SECURITY (risk #2): the frame gets sandbox="allow-scripts allow-modals" but
// NOT "allow-same-origin". The browser then treats the lesson as a stranger:
//   - it cannot read the app's storage (login session, accounts, students),
//   - it cannot change or navigate the app around it,
//   - it can still run its own JavaScript, SVG, animations, quiz, voice.
// Side effect: the lesson's OWN localStorage is unavailable (reads/writes throw).
// Your lesson prompts already require try/catch and "works without storage".

import { el } from '../ui.js';
import { getLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { getCurrentStudent } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';
import { findSubject, lessonUrl, getOpen } from '../services/lessons.js';

export async function lessonScreen(container) {
  const account = await getCurrentAccount();
  const student = await getCurrentStudent(account.id);
  const { cls } = findClass(await loadClasses(), student.classId);
  const open = await getOpen();
  const subject = open?.classId === cls.id ? await findSubject(cls, open.subjectId) : null;
  const lesson = subject?.lessons.find((l) => l.id === open.lessonId);

  if (!lesson) { go(subject ? 'subject' : 'class-home'); return; } // removed or stale

  const lang = getLang();
  const title = label(lesson.title, lang);
  document.body.classList.add('lesson-mode'); // full screen: no footer, no margins

  container.append(
    el('div', { class: 'lesson-bar' },
      el('button', { type: 'button', onclick: () => go('subject') }, '← ', label(subject.name, lang)),
      el('h1', { class: 'lesson-bar-title' }, title),
    ),
    el('iframe', {
      class: 'lesson-frame',
      title, // read by screen readers
      src: lessonUrl(cls, subject, lesson, lang),
      sandbox: 'allow-scripts allow-modals',
      referrerpolicy: 'no-referrer',
      allow: 'fullscreen',
    }),
  );
}
