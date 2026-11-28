// © MBOGLABS. All rights reserved.
// Start screen for someone who is not logged in.
// (Step 3 adds the "Who is learning?" list of accounts saved on this phone.)

import { el, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { go } from '../router.js';
import { isConfigured } from '../services/supabase.js';

export function welcomeScreen(container) {
  container.append(
    // Developer warning if .env is missing (see README, step 2).
    // (container.append would print the word "null", so we spread an empty list instead.)
    ...(isConfigured ? [] : [el('p', { class: 'form-error', role: 'alert' }, t('err.config'))]),
    el('header', { class: 'screen-header' },
      el('h1', { class: 'brand' }, t('app.name')),
      languageToggle(),
    ),
    el('p', { class: 'lead' }, t('welcome.tagline')),
    el('div', { class: 'stack' },
      el('button', { type: 'button', class: 'btn-primary', onclick: () => go('login') }, t('start.login')),
      el('button', { type: 'button', onclick: () => go('signup') }, t('start.signup')),
    ),
  );
}
