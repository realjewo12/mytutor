// © MBOGLABS. All rights reserved.
// Create an account (parent / guardian). Needs internet.

import { el, field, formError, showPasswordToggle, withBusy, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { landingScreen } from '../services/landing.js';
import { syncWithTimeout } from '../services/sync.js';
import { go } from '../router.js';
import { signUp } from '../services/auth.js';
import { PASSWORD_MIN } from '../services/validation.js';

export function signupScreen(container) {
  const email = field({
    id: 'email', label: t('field.email'), type: 'email',
    autocomplete: 'email', inputmode: 'email', required: true,
  });
  const phone = field({
    id: 'phone', label: t('field.phone'), hint: t('field.phoneHint'), type: 'tel',
    autocomplete: 'tel', inputmode: 'tel', required: true,
  });
  const password = field({
    id: 'password', label: t('field.password'), hint: t('field.passwordHint'),
    type: 'password', autocomplete: 'new-password', minlength: PASSWORD_MIN, required: true,
  });
  const confirm = field({
    id: 'password-confirm', label: t('field.passwordConfirm'),
    type: 'password', autocomplete: 'new-password', required: true,
  });
  const error = formError();
  const submit = el('button', { type: 'submit', class: 'btn-primary' }, t('signup.submit'));

  const form = el('form', {
    novalidate: true, // we show our own bilingual messages instead of the browser's
    onsubmit: async (event) => {
      event.preventDefault();
      error.clear();
      const result = await withBusy(submit, () => signUp({
        email: email.input.value,
        phone: phone.input.value,
        password: password.input.value,
        passwordConfirm: confirm.input.value,
      }));
      if (result.ok) {
        // Download this account's students first (max 4 s), so a new phone
        // lands on the right student and class.
        if (result.mode !== 'offline') await syncWithTimeout();
        go(await landingScreen());
      }
      else error.show(t(`err.${result.code}`));
    },
  },
    email.wrapper, phone.wrapper, password.wrapper, confirm.wrapper,
    showPasswordToggle([password.input, confirm.input]),
    error.box,
    submit,
  );

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('welcome') }, '← ', t('common.back')),
      languageToggle(),
    ),
    el('h1', {}, t('signup.title')),
    el('p', { class: 'lead' }, t('signup.intro')),
    form,
    el('p', { class: 'switch-link' },
      t('signup.haveAccount'), ' ',
      el('button', { type: 'button', class: 'link', onclick: () => go('login') }, t('start.login')),
    ),
  );
}
