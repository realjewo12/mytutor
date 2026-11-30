// © MBOGLABS. All rights reserved.
// One subject of the class (e.g. Mathematics): its lessons, one button each.

import { el } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { getCurrentStudent } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';
import { findSubject, getOpen, setOpen } from '../services/lessons.js';

export async function subjectScreen(container) {
  const account = await getCurrentAccount();
  const student = await getCurrentStudent(account.id);
  const { cls } = findClass(await loadClasses(), student.classId);
  const open = await getOpen();
  const subject = open?.classId === cls.id ? await findSubject(cls, open.subjectId) : null;
  if (!subject) { go('class-home'); return; } // subject removed, or opened for another class

  const lang = getLang();

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('class-home') }, '← ', t('subject.back')),
    ),
    el('h1', {}, el('span', { 'aria-hidden': 'true' }, `${subject.icon || '📚'} `), label(subject.name, lang)),
    el('p', { class: 'class-badge' }, label(cls.name, lang)),
  );

  if (subject.lessons.length === 0) {
    container.append(el('p', { class: 'lead' }, t('subject.empty')));
    return;
  }

  container.append(el('ul', { class: 'lesson-list' }, subject.lessons.map((lesson, index) =>
    el('li', {},
      el('button', {
        type: 'button',
        class: 'lesson-btn',
        onclick: async () => { await setOpen(cls.id, subject.id, lesson.id); go('lesson'); },
      },
        el('span', { class: 'lesson-icon', 'aria-hidden': 'true' }, lesson.icon || String(index + 1)),
        el('span', { class: 'lesson-title' }, label(lesson.title, lang)),
      ),
    ),
  )));
}
