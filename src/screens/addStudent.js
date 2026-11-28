// © MBOGLABS. All rights reserved.
// Add a student: first name only (we collect as little data about children as possible).
// Next screen: choose the class.

import { el, field, formError, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { addStudent, NAME_MAX } from '../services/students.js';

export function addStudentScreen(container) {
  const name = field({
    id: 'student-name', label: t('addStudent.name'), hint: t('addStudent.nameHint'),
    type: 'text', autocomplete: 'off', maxlength: NAME_MAX, required: true,
  });
  const error = formError();

  const form = el('form', {
    novalidate: true,
    onsubmit: async (event) => {
      event.preventDefault();
      error.clear();
      const account = await getCurrentAccount();
      const result = await addStudent(account.id, name.input.value); // saved on the phone: works offline
      if (result.ok) go('choose-class');
      else error.show(t(`err.${result.code}`));
    },
  },
    name.wrapper,
    error.box,
    el('button', { type: 'submit', class: 'btn-primary' }, t('addStudent.submit')),
  );

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('students') }, '← ', t('common.back')),
      languageToggle(),
    ),
    el('h1', {}, t('addStudent.title')),
    form,
  );
  name.input.focus();
}
