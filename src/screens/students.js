// © MBOGLABS. All rights reserved.
// "Who is learning?": the students of the logged-in account.
// Tap a student -> their class home (or choose a class first).

import { el, languageToggle } from '../ui.js';
import { t, getLang, setLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount, hasOnlineSession, logOut } from '../services/auth.js';
import { listStudents, setCurrentStudent, pendingCount } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';
import { landingScreen } from '../services/landing.js';
import { isOnline } from '../services/network.js';
import { isDemo } from '../services/demo.js';

export async function studentsScreen(container) {
  const account = await getCurrentAccount();
  const list = await listStudents(account.id);
  const config = await loadClasses().catch(() => null);
  const online = isOnline() && (await hasOnlineSession());
  const waiting = await pendingCount(account.id);

  const className = (student) => {
    const found = config && student.classId ? findClass(config, student.classId) : null;
    return found ? label(found.cls.name, getLang()) : t('students.noClass');
  };

  const choose = async (student) => {
    await setCurrentStudent(account.id, student.id);
    go(await landingScreen());
    // Each student keeps their own language (e.g. a Francophone child in French).
    if (student.lang && student.lang !== getLang()) await setLang(student.lang);
  };

  container.append(
    el('header', { class: 'screen-header' },
      el('h1', {}, t('students.title')),
      languageToggle(),
    ),
    ...(isDemo ? [el('p', { class: 'notice' }, t('demo.notice'))] : [
      el('p', { class: 'hint' }, t('home.loggedInAs', { who: account.email })),
      el('p', { class: online ? 'ok' : 'notice' },
        online ? t('home.modeOnline') : t('home.modeOffline'),
        waiting > 0 ? ` · ${t('students.waiting', { count: waiting })}` : '',
      ),
    ]),
  );

  if (list.length === 0) {
    container.append(el('p', { class: 'lead' }, t('students.empty')));
  } else {
    container.append(
      el('ul', { class: 'student-list' }, list.map((student) =>
        el('li', {},
          el('button', { type: 'button', class: 'student-card', onclick: () => choose(student) },
            // First letter as a simple avatar (text only: safe).
            el('span', { class: 'avatar', 'aria-hidden': 'true' }, student.name.charAt(0).toUpperCase()),
            el('span', { class: 'student-text' },
              el('span', { class: 'student-name' }, student.name),
              el('span', { class: 'hint' }, className(student)),
            ),
          ),
        ),
      )),
    );
  }

  container.append(
    el('div', { class: 'stack' },
      el('button', { type: 'button', class: list.length ? '' : 'btn-primary', onclick: () => go('add-student') },
        '+ ', t('students.add')),
      el('button', {
        type: 'button',
        class: 'link',
        onclick: async () => { await logOut(); go('welcome'); },
      }, t(isDemo ? 'demo.leave' : 'common.logout')),
    ),
  );
}
