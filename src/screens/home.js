// © MBOGLABS. All rights reserved.
// TEMPORARY screen after login (step 2).
// Step 4 replaces it with "Who is learning?" (the account's students).

import { el, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentUser, logOut } from '../services/auth.js';

export async function homeScreen(container) {
  const user = await getCurrentUser();
  const phone = user?.user_metadata?.phone;

  container.append(
    el('header', { class: 'screen-header' },
      el('h1', { class: 'brand' }, t('app.name')),
      languageToggle(),
    ),
    el('section', { class: 'card' },
      el('h2', {}, t('home.title')),
      // Text nodes only (el()), so an odd email cannot inject HTML.
      el('p', {}, t('home.loggedInAs', { who: user?.email ?? '' })),
      phone ? el('p', {}, phone) : null,
      el('p', { class: 'hint' }, t('home.next')),
    ),
    el('button', {
      type: 'button',
      onclick: async () => { await logOut(); go('welcome'); },
    }, t('common.logout')),
  );
}
