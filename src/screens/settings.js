// © MBOGLABS. All rights reserved.
// Settings / menu, opened from the class home (⚙️).

import { el, languageToggle } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount, hasOnlineSession, logOut, removeAccountFromDevice } from '../services/auth.js';
import { getCurrentStudent, removeStudent, pendingCount } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';
import { syncNow } from '../services/sync.js';
import { isOnline } from '../services/network.js';
import { isDemo } from '../services/demo.js';

export async function settingsScreen(container) {
  const account = await getCurrentAccount();
  const student = await getCurrentStudent(account.id);
  const found = findClass(await loadClasses(), student.classId);
  const className = found ? label(found.cls.name, getLang()) : t('students.noClass');
  const online = isOnline() && (await hasOnlineSession());
  const waiting = await pendingCount(account.id);

  const confirmThen = async (message, action) => {
    if (window.confirm(message)) await action();
  };

  container.append(
    el('header', { class: 'screen-header' },
      el('button', { type: 'button', onclick: () => go('class-home') }, '← ', t('common.back')),
    ),
    el('h1', {}, t('settings.title')),

    // ---- the student ----
    el('section', { class: 'card' },
      el('h2', {}, t('settings.student')),
      el('p', { class: 'student-name' }, student.name, el('span', { class: 'hint' }, ` · ${className}`)),
      el('div', { class: 'stack' },
        el('button', { type: 'button', onclick: () => go('choose-class') }, t('classHome.changeClass')),
        el('button', { type: 'button', onclick: () => go('students') }, t('settings.switchStudent')),
        el('button', {
          type: 'button',
          class: 'danger',
          onclick: () => confirmThen(t('settings.removeStudentConfirm', { name: student.name }), async () => {
            await removeStudent(account.id, student.id); // removed everywhere after the next sync
            if (online) await syncNow(); // online: send it now, so the list is up to date
            go('students');
          }),
        }, t('settings.removeStudent', { name: student.name })),
      ),
    ),

    // ---- language ----
    el('section', { class: 'card' },
      el('h2', {}, t('lang.label')),
      languageToggle(),
    ),

    // The demo has no account and no server, so the two cards below are not shown.
    ...(isDemo ? [] : [
    // ---- saving to the account ----
    el('section', { class: 'card' },
      el('h2', {}, t('settings.sync')),
      el('p', { class: online ? 'ok' : 'notice' },
        online ? t('home.modeOnline') : t('home.modeOffline'),
        waiting > 0 ? ` · ${t('students.waiting', { count: waiting })}` : ` · ${t('settings.allSaved')}`),
      el('button', {
        type: 'button',
        disabled: !online,
        onclick: async (event) => {
          event.target.disabled = true;
          event.target.textContent = t('common.wait');
          await syncNow();
          go('settings'); // redraw with the new status
        },
      }, t('settings.syncNow')),
    ),

    // ---- the account ----
    el('section', { class: 'card' },
      el('h2', {}, t('settings.account')),
      el('p', {}, account.email),
      account.phone ? el('p', { class: 'hint' }, account.phone) : null,
      el('div', { class: 'stack' },
        el('button', { type: 'button', onclick: async () => { await logOut(); go('welcome'); } }, t('common.logout')),
        el('button', {
          type: 'button',
          class: 'danger',
          onclick: () => confirmThen(
            t('welcome.removeConfirm', { who: account.email }) +
              // Changes never sent would be lost: say so clearly.
              (waiting > 0 && !online ? `\n\n⚠️ ${t('settings.unsentWarning', { count: waiting })}` : ''),
            async () => {
            // Try to send waiting changes first, so nothing is lost.
            if (waiting > 0 && online) await syncNow();
            await removeAccountFromDevice(account.id);
            go('welcome');
          },
          ),
        }, t('settings.removeAccount')),
      ),
    ),
    ]),
  );
}
