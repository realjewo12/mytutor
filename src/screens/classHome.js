// © MBOGLABS. All rights reserved.
// Class home (placeholder). Step 5 adds the settings menu and the
// 🔌 lesson plug-in spot (lessons from public/lessons/<class-id>/).

import { el, languageToggle } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { getCurrentStudent } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';

export async function classHomeScreen(container) {
  const account = await getCurrentAccount();
  const student = await getCurrentStudent(account.id);
  const { cls, subsystem } = findClass(await loadClasses(), student.classId); // guard checked it exists
  const className = label(cls.name, getLang());

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('students') }, '👥 ', t('classHome.switch')),
      languageToggle(),
    ),
    el('h1', {}, t('classHome.hello', { name: student.name })),
    el('p', { class: 'class-badge' }, className, el('span', { class: 'hint' }, ` · ${label(subsystem.name, getLang())}`)),

    // 🔌 LESSON PLUG-IN SPOT (step 5)
    el('section', { class: 'card lesson-slot' },
      el('h2', {}, t('classHome.lessonsTitle')),
      el('p', {}, t('classHome.lessonsPlaceholder', { className })),
    ),

    el('div', { class: 'stack' },
      el('button', { type: 'button', onclick: () => go('choose-class') }, t('classHome.changeClass')),
    ),
  );
}
