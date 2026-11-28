// © MBOGLABS. All rights reserved.
// TEMPORARY screen after login (steps 2–3).
// Step 4 replaces it with "Who is learning?" (the account's students).

import { el, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount, hasOnlineSession, logOut } from '../services/auth.js';

export async function homeScreen(container) {
  const account = await getCurrentAccount(); // read from the phone: works offline
  const online = navigator.onLine && (await hasOnlineSession());

  container.append(
    el('header', { class: 'screen-header' },
      el('h1', { class: 'brand' }, t('app.name')),
      languageToggle(),
    ),
    el('section', { class: 'card' },
      el('h2', {}, t('home.title')),
      // Text nodes only (el()), so an odd email cannot inject HTML.
      el('p', {}, t('home.loggedInAs', { who: account?.email ?? '' })),
      account?.phone ? el('p', {}, account.phone) : null,
      el('p', { class: online ? 'ok' : 'notice' }, online ? t('home.modeOnline') : t('home.modeOffline')),
      el('p', { class: 'hint' }, t('home.next')),
    ),
    el('button', {
      type: 'button',
      onclick: async () => { await logOut(); go('welcome'); },
    }, t('common.logout')),
  );
}
