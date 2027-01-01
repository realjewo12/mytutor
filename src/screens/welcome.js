// © MBOGLABS. All rights reserved.
// Start screen for someone who is not logged in.
// Shows the accounts already used on this phone (tap one to log in, even
// offline), plus "Log in" with another account and "Create an account".

import { el, languageToggle } from '../ui.js';
import { t } from '../i18n.js';
import { go } from '../router.js';
import { isConfigured } from '../services/supabase.js';
import { listAccounts } from '../services/accounts.js';
import { removeAccountFromDevice } from '../services/auth.js';
import { isDemo, startDemo } from '../services/demo.js';

export async function welcomeScreen(container) {
  const saved = isDemo ? [] : await listAccounts();

  container.append(
    // Developer warning if .env is missing (see README, step 2).
    // (container.append would print the word "null", so we spread an empty list instead.)
    ...(isConfigured || isDemo ? [] : [el('p', { class: 'form-error', role: 'alert' }, t('err.config'))]),
    el('header', { class: 'screen-header' },
      el('h1', { class: 'brand' },
        // alt="" : the name next to it already says MYTUTOR (no double reading for screen readers)
        el('img', { class: 'brand-logo', src: 'icons/icon-192.png', alt: '', width: 48, height: 48 }),
        t('app.name'),
      ),
      languageToggle(),
    ),
    el('p', { class: 'lead' }, t('welcome.tagline')),
  );

  if (isDemo) {
    container.append(
      el('div', { class: 'stack' },
        el('button', {
          type: 'button',
          class: 'btn-primary',
          onclick: async () => { await startDemo(); go('students'); },
        }, t('demo.start')),
      ),
      el('p', { class: 'hint' }, t('demo.about')),
    );
    return;
  }

  if (saved.length > 0) {
    container.append(
      el('h2', { class: 'section-title' }, t('welcome.savedAccounts')),
      el('ul', { class: 'account-list' }, saved.map((account) => accountRow(account, container))),
    );
  }

  container.append(
    el('div', { class: 'stack' },
      el('button', { type: 'button', class: saved.length ? '' : 'btn-primary', onclick: () => go('login') },
        saved.length ? t('welcome.otherAccount') : t('start.login')),
      el('button', { type: 'button', onclick: () => go('signup') }, t('start.signup')),
    ),
  );
}

function accountRow(account) {
  const who = account.email;
  return el('li', { class: 'account-row' },
    el('button', {
      type: 'button',
      class: 'account-main',
      'aria-label': t('welcome.useAccount', { who }),
      onclick: () => go('login', { identifier: account.email }),
    },
      el('span', { class: 'account-icon', 'aria-hidden': 'true' }, '👤'),
      el('span', { class: 'account-text' },
        el('span', { class: 'account-email' }, account.email), // text only: safe
        account.phone ? el('span', { class: 'hint' }, account.phone) : null,
      ),
    ),
    el('button', {
      type: 'button',
      class: 'account-remove',
      'aria-label': t('welcome.remove', { who }),
      title: t('welcome.remove', { who }),
      onclick: async () => {
        // Native confirm: simple, accessible, works offline.
        if (!window.confirm(t('welcome.removeConfirm', { who }))) return;
        await removeAccountFromDevice(account.id);
        go('welcome'); // redraw the list
      },
    }, '✕'),
  );
}
