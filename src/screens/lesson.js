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
import { t, getLang } from '../i18n.js';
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
  const src = lessonUrl(cls, subject, lesson, lang);

  // Two ways to show the lesson in the sandboxed frame:
  //  - Android app / development: the frame opens the file itself (lesson.html?lang=fr).
  //  - Web app with the offline cache: browsers never let the offline cache answer
  //    a sandboxed frame, so the APP reads the file (through the cache) and hands
  //    its content to the frame ("srcdoc"). The language is then given as
  //    window.MYTUTOR.lang, because a srcdoc page has no ?lang= in its address.
  const frameAttrs = {
    class: 'lesson-frame',
    title, // read by screen readers
    sandbox: 'allow-scripts allow-modals', // never add allow-same-origin (see top)
    referrerpolicy: 'no-referrer',
    allow: 'fullscreen',
  };
  if (navigator.serviceWorker?.controller) {
    const html = await readLessonThroughCache(src);
    if (html === null) {
      // Offline and this lesson was never opened with internet.
      container.append(
        el('header', { class: 'screen-header' },
          el('button', { type: 'button', onclick: () => go('subject') }, '← ', label(subject.name, lang)),
        ),
        el('h1', {}, title),
        el('p', { class: 'notice' }, t('lesson.notSavedOffline')),
      );
      return;
    }
    frameAttrs.srcdoc = withAppInfo(html, { lang, folder: new URL('.', new URL(src, location.href)).href });
  } else {
    frameAttrs.src = src;
  }

  document.body.classList.add('lesson-mode'); // full screen: no footer, no margins

  container.append(
    el('div', { class: 'lesson-bar' },
      el('button', { type: 'button', onclick: () => go('subject') }, '← ', label(subject.name, lang)),
      el('h1', { class: 'lesson-bar-title' }, title),
    ),
    el('iframe', frameAttrs),
  );
}

/** Lesson HTML via fetch (network first, saved copy offline). null = not available. */
async function readLessonThroughCache(src) {
  try {
    const res = await fetch(src.split('?')[0]);
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

/**
 * Adds, at the very start of the lesson's <head>:
 *  - window.MYTUTOR = { lang }   so the lesson knows its start language,
 *  - <base href>                 so any relative link still points to the lesson folder.
 */
function withAppInfo(html, { lang, folder }) {
  const info = `<script>window.MYTUTOR=Object.freeze({lang:${JSON.stringify(lang)}});</script>`
    + `<base href="${folder.replace(/"/g, '%22')}">`;
  const head = html.match(/<head[^>]*>/i);
  return head ? html.replace(head[0], () => head[0] + info) : info + html; // () => : no "$" surprises
}
