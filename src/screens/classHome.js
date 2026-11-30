// © MBOGLABS. All rights reserved.
// Class home: the current student's class and its SUBJECTS (one button per subject).

import { el } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { getCurrentStudent } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';
import { loadSubjects, setOpen } from '../services/lessons.js';

export async function classHomeScreen(container) {
  const account = await getCurrentAccount();
  const student = await getCurrentStudent(account.id);
  const { cls, subsystem } = findClass(await loadClasses(), student.classId); // guard checked it exists
  const lang = getLang();
  const className = label(cls.name, lang);

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('students') }, '👥 ', t('classHome.switch')),
      el('button', { type: 'button', onclick: () => go('settings') }, '⚙️ ', t('settings.open')),
    ),
    el('h1', {}, t('classHome.hello', { name: student.name })),
    el('p', { class: 'class-badge' }, className, el('span', { class: 'hint' }, ` · ${label(subsystem.name, lang)}`)),
  );

  // ===================== 🔌 LESSON PLUG-IN SPOT =====================
  // Subjects and lessons come from the class's manifest (see docs/LESSONS.md).
  // Nothing here is class-specific: each lesson brings its own look.
  const slot = el('section', { class: 'card lesson-slot', 'aria-labelledby': 'subjects-title' },
    el('h2', { id: 'subjects-title' }, t('classHome.subjectsTitle')),
  );
  container.append(slot);

  const result = await loadSubjects(cls);
  if (result.status === 'error') {
    slot.append(el('p', { class: 'form-error', role: 'alert' }, t('classHome.lessonsError', { message: result.message })));
  } else if (result.status === 'none' || result.subjects.length === 0) {
    slot.append(el('p', {}, t('classHome.noLessons', { className })));
  } else {
    slot.append(el('div', { class: 'subject-grid' }, result.subjects.map((subject) =>
      el('button', {
        type: 'button',
        class: 'subject-btn',
        onclick: async () => { await setOpen(cls.id, subject.id); go('subject'); },
      },
        el('span', { class: 'subject-icon', 'aria-hidden': 'true' }, subject.icon || '📚'),
        el('span', { class: 'subject-name' }, label(subject.name, lang)),
        el('span', { class: 'hint' }, t('subject.lessonCount', { count: subject.lessons.length })),
      ),
    )));
  }
  // ==================================================================
}
