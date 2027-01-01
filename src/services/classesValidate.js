// © MBOGLABS. All rights reserved.
// Checks that classes.json has the right shape.
// This file uses no browser features, so the app AND the
// "npm run check:classes" command can both use it.

const LANGS = ['en', 'fr'];
export const LEVELS = ['primary', 'secondary'];
export const STREAMS = ['general', 'technical']; // technical: classes to be added later

/**
 * Throws an Error with a clear message if the config is wrong.
 * Returns the config unchanged if it is valid.
 */
export function validateClassesConfig(config) {
  const fail = (msg) => { throw new Error(`classes.json: ${msg}`); };

  if (!config || !Array.isArray(config.subsystems) || config.subsystems.length === 0) {
    fail('"subsystems" must be a non-empty list.');
  }

  const seenIds = new Set(); // class ids must be unique across ALL subsystems

  config.subsystems.forEach((sub, i) => {
    const where = `subsystem #${i + 1}`;
    if (!sub.id) fail(`${where} is missing "id".`);
    checkName(sub.name, `${where} ("${sub.id}")`, fail);
    if (!LANGS.includes(sub.defaultLang)) {
      fail(`subsystem "${sub.id}" needs "defaultLang" set to "en" or "fr".`);
    }
    if (!Array.isArray(sub.classes) || sub.classes.length === 0) {
      fail(`subsystem "${sub.id}" needs a non-empty "classes" list.`);
    }

    sub.classes.forEach((cls, j) => {
      const cwhere = `class #${j + 1} in "${sub.id}"`;
      if (!cls.id) fail(`${cwhere} is missing "id".`);
      if (!/^[a-z0-9-]+$/.test(cls.id)) {
        fail(`${cwhere}: id "${cls.id}" may only use lowercase letters, digits and "-".`);
      }
      if (seenIds.has(cls.id)) fail(`class id "${cls.id}" is used twice. Ids must be unique.`);
      seenIds.add(cls.id);
      checkName(cls.name, `${cwhere} ("${cls.id}")`, fail);
      // Level (primary / secondary) and, for secondary only, the stream.
      if (!LEVELS.includes(cls.level)) {
        fail(`${cwhere} ("${cls.id}"): "level" must be ${LEVELS.map((l) => `"${l}"`).join(' or ')}.`);
      }
      if (cls.level === 'primary' && cls.stream !== undefined) {
        fail(`${cwhere} ("${cls.id}"): a primary class has no "stream".`);
      }
      if (cls.level === 'secondary' && !STREAMS.includes(cls.stream)) {
        fail(`${cwhere} ("${cls.id}"): a secondary class needs "stream": ${STREAMS.map((s) => `"${s}"`).join(' or ')}.`);
      }
      if (cls.series !== undefined && (typeof cls.series !== 'string' || !/^[A-Z0-9]{1,6}$/.test(cls.series))) {
        fail(`${cwhere} ("${cls.id}"): "series" must be short capital letters, e.g. "C" or "ABI".`);
      }
      if (cls.lessons !== undefined && typeof cls.lessons !== 'string') {
        fail(`${cwhere}: "lessons" must be a text path, e.g. "lessons/${cls.id}/manifest.json".`);
      }
    });
  });

  return config;
}

function checkName(name, where, fail) {
  if (!name || typeof name !== 'object') fail(`${where} needs "name": { "en": "...", "fr": "..." }.`);
  for (const lang of LANGS) {
    if (typeof name[lang] !== 'string' || name[lang].trim() === '') {
      fail(`${where} is missing name.${lang}.`);
    }
  }
}
