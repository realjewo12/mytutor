// © MBOGLABS. All rights reserved.
// Log in with email OR phone number + password.

import { el, field, formError, showPasswordToggle, withBusy, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { landingScreen } from '../services/landing.js';
import { syncWithTimeout } from '../services/sync.js';
import { go, getParams } from '../router.js';
import { logIn } from '../services/auth.js';
import { isOnline } from '../services/network.js';

export function loginScreen(container) {
  const identifier = field({
    id: 'identifier', label: t('field.identifier'), hint: t('field.identifierHint'),
    type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false',
    required: true,
  });
  const password = field({
    id: 'password', label: t('field.password'),
    type: 'password', autocomplete: 'current-password', required: true,
  });
  const error = formError();
  const submit = el('button', { type: 'submit', class: 'btn-primary' }, t('login.submit'));

  // Coming from an account on the start screen: fill it in, ask only for the password.
  const prefill = getParams().identifier;
  if (prefill) identifier.input.value = prefill;

  const form = el('form', {
    novalidate: true,
    onsubmit: async (event) => {
      event.preventDefault();
      error.clear();
      const result = await withBusy(submit, () => logIn({
        identifier: identifier.input.value.trim(),
        password: password.input.value,
      }));
      if (result.ok) {
        // Download this account's students first (max 4 s), so a new phone
        // lands on the right student and class.
        if (result.mode !== 'offline') await syncWithTimeout();
        go(await landingScreen());
      }
      else {
        error.show(t(`err.${result.code}`));
        password.input.value = ''; // never leave a wrong password in the box
        password.input.focus();
      }
    },
  },
    identifier.wrapper, password.wrapper,
    showPasswordToggle([password.input]),
    error.box,
    submit,
  );

  container.append(...[
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('welcome') }, '← ', t('common.back')),
      languageToggle(),
    ),
    el('h1', {}, t('login.title')),
    isOnline() ? null : el('p', { class: 'notice' }, t('login.offlineNotice')),
    form,
    el('p', { class: 'switch-link' },
      t('login.noAccount'), ' ',
      el('button', { type: 'button', class: 'link', onclick: () => go('signup') }, t('start.signup')),
    ),
  ].filter(Boolean)); // drop the empty notice slot when online

  if (prefill) password.input.focus();
}
