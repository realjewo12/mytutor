// © MBOGLABS. All rights reserved.
// Choose the class of the current student, in two steps:
//   1. subsystem (Anglophone / Francophone)   2. class
// Everything comes from public/config/classes.json, so adding a class there
// makes it appear here without any code change.

import { el, languageToggle } from '../ui.js';
import { t, getLang, setLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { getCurrentStudent, updateStudent } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';

export async function chooseClassScreen(container) {
  const account = await getCurrentAccount();
  const student = await getCurrentStudent(account.id);

  let config;
  try {
    config = await loadClasses();
  } catch (err) {
    container.append(
      el('h1', {}, t('chooseClass.title', { name: student.name })),
      el('p', { class: 'form-error', role: 'alert' }, t('dev.classesError', { message: err.message })),
    );
    return;
  }

  const current = student.classId ? findClass(config, student.classId) : null;
  const classWasRemoved = Boolean(student.classId && !current);
  const lang = getLang();

  // Internal state: which step we are on.
  let chosenSubsystem = null;

  const body = el('div', {});
  const draw = () => {
    body.replaceChildren(chosenSubsystem ? classStep() : subsystemStep());
    body.querySelector('h2')?.focus();
  };

  // ---- step 1: subsystem ----
  const subsystemStep = () => el('section', {},
    el('h2', { tabindex: '-1' }, t('chooseClass.subsystemQuestion')),
    el('div', { class: 'stack' }, config.subsystems.map((sub) => {
      const first = label(sub.classes[0].name, lang);
      const last = label(sub.classes[sub.classes.length - 1].name, lang);
      return el('button', {
        type: 'button',
        class: 'choice',
        'aria-current': current?.subsystem.id === sub.id ? 'true' : null,
        onclick: () => { chosenSubsystem = sub; draw(); },
      },
        el('span', { class: 'choice-title' }, label(sub.name, lang)),
        el('span', { class: 'hint' }, `${first} – ${last}`),
      );
    })),
  );

  // ---- step 2: class ----
  const classStep = () => el('section', {},
    el('h2', { tabindex: '-1' }, t('chooseClass.classQuestion', { subsystem: label(chosenSubsystem.name, lang) })),
    el('div', { class: 'class-grid' }, chosenSubsystem.classes.map((cls) =>
      el('button', {
        type: 'button',
        class: 'class-btn',
        'aria-current': current?.cls.id === cls.id ? 'true' : null,
        onclick: () => save(chosenSubsystem, cls),
      }, label(cls.name, lang)),
    )),
    el('button', { type: 'button', class: 'link', onclick: () => { chosenSubsystem = null; draw(); } },
      '← ', t('chooseClass.otherSubsystem')),
  );

  const save = async (subsystem, cls) => {
    const changes = { classId: cls.id };
    // New subsystem (or first class): use that subsystem's language by default.
    if (current?.subsystem.id !== subsystem.id || !student.lang) changes.lang = subsystem.defaultLang;
    await updateStudent(account.id, student.id, changes); // saved on the phone; synced later
    go('class-home');
    if (changes.lang && changes.lang !== getLang()) await setLang(changes.lang);
  };

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go(current ? 'class-home' : 'students') }, '← ', t('common.back')),
      languageToggle(),
    ),
    el('h1', {}, t('chooseClass.title', { name: student.name })),
    ...(classWasRemoved ? [el('p', { class: 'notice' }, t('chooseClass.removed'))] : []),
    body,
  );
  draw();
}
