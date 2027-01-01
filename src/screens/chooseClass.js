// © MBOGLABS. All rights reserved.
// Choose the class of the current student, in three steps:
//   1. subsystem (Anglophone / Francophone)   2. level (Primary / Secondary)
//   3. class, grouped by stream (General / Technical) with series in one row
// Everything comes from public/config/classes.json, so adding a class there
// makes it appear here without any code change.

import { el, languageToggle } from '../ui.js';
import { t, getLang, setLang } from '../i18n.js';
import { go } from '../router.js';
import { getCurrentAccount } from '../services/auth.js';
import { getCurrentStudent, updateStudent } from '../services/students.js';
import { loadClasses, findClass, label } from '../services/classes.js';
import { LEVELS, STREAMS } from '../services/classesValidate.js';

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
  let chosenLevel = null; // 'primary' | 'secondary'

  const body = el('div', {});
  const draw = () => {
    body.replaceChildren(
      !chosenSubsystem ? subsystemStep() : !chosenLevel ? levelStep() : classStep(),
    );
    body.querySelector('h2')?.focus();
  };

  const classesOf = (sub, level) => sub.classes.filter((c) => c.level === level);

  // ---- step 1: subsystem ----
  const subsystemStep = () => el('section', {},
    el('h2', { tabindex: '-1' }, t('chooseClass.subsystemQuestion')),
    el('div', { class: 'stack' }, config.subsystems.map((sub) => {
      const first = shortName(sub.classes[0]);
      const last = shortName(sub.classes[sub.classes.length - 1]);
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

  // ---- step 2: level (primary / secondary) ----
  const levelStep = () => el('section', {},
    el('h2', { tabindex: '-1' }, t('chooseClass.levelQuestion', { subsystem: label(chosenSubsystem.name, lang) })),
    el('div', { class: 'stack' }, LEVELS.filter((lv) => classesOf(chosenSubsystem, lv).length > 0).map((lv) => {
      const list = classesOf(chosenSubsystem, lv);
      return el('button', {
        type: 'button',
        class: 'choice',
        'aria-current': current?.subsystem.id === chosenSubsystem.id && current.cls.level === lv ? 'true' : null,
        onclick: () => { chosenLevel = lv; draw(); },
      },
        el('span', { class: 'choice-title' }, t(`level.${lv}`)),
        el('span', { class: 'hint' }, `${shortName(list[0])} – ${shortName(list[list.length - 1])}`),
      );
    })),
    el('button', { type: 'button', class: 'link', onclick: () => { chosenSubsystem = null; draw(); } },
      '← ', t('chooseClass.otherSubsystem')),
  );

  // Name without the series: "Terminale C" -> "Terminale".
  const shortName = (cls) => {
    const name = label(cls.name, lang);
    return cls.series && name.endsWith(` ${cls.series}`) ? name.slice(0, -cls.series.length - 1) : name;
  };

  const classButton = (cls, text) => el('button', {
    type: 'button',
    class: 'class-btn',
    'aria-current': current?.cls.id === cls.id ? 'true' : null,
    'aria-label': label(cls.name, lang),
    onclick: () => save(chosenSubsystem, cls),
  }, text);

  // Classes of one stream: plain classes in a grid; a class with series
  // (Seconde A, Seconde C...) becomes one row: "Seconde" + its series buttons.
  const classBlocks = (list) => {
    const blocks = [];
    let plain = null;
    let seriesRow = null;
    for (const cls of list) {
      if (!cls.series) {
        seriesRow = null;
        if (!plain) { plain = el('div', { class: 'class-grid' }); blocks.push(plain); }
        plain.append(classButton(cls, label(cls.name, lang)));
      } else {
        plain = null;
        const base = shortName(cls);
        if (!seriesRow || seriesRow.base !== base) {
          seriesRow = { base, grid: el('div', { class: 'class-grid series-grid' }) };
          blocks.push(el('div', { class: 'series-row' }, el('h4', {}, base), seriesRow.grid));
        }
        seriesRow.grid.append(classButton(cls, cls.series));
      }
    }
    return blocks;
  };

  // ---- step 3: class ----
  const classStep = () => {
    const list = classesOf(chosenSubsystem, chosenLevel);
    const sections = chosenLevel === 'secondary'
      ? STREAMS.filter((s) => list.some((c) => c.stream === s)).map((s) =>
          el('section', { class: 'stream' },
            el('h3', {}, t(`stream.${s}`)),
            ...classBlocks(list.filter((c) => c.stream === s))))
      : classBlocks(list);
    return el('section', {},
      el('h2', { tabindex: '-1' }, t('chooseClass.classQuestion', {
        subsystem: `${label(chosenSubsystem.name, lang)} · ${t(`level.${chosenLevel}`)}`,
      })),
      ...sections,
      el('button', { type: 'button', class: 'link', onclick: () => { chosenLevel = null; draw(); } },
        '← ', t('chooseClass.otherLevel')),
    );
  };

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
