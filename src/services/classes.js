// © MBOGLABS. All rights reserved.
// Loads the class list from public/config/classes.json.
// The file is part of the app itself (not downloaded from the internet),
// so it works offline.

import { validateClassesConfig } from './classesValidate.js';

let cache = null;

export async function loadClasses() {
  if (cache) return cache;
  // Relative path (no leading "/") so it also works inside the Android app.
  // "no-cache" = during development you see your edits after a reload.
  const res = await fetch('config/classes.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`classes.json could not be loaded (HTTP ${res.status}).`);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('classes.json is not valid JSON (check commas and quotes).');
  }
  cache = validateClassesConfig(data);
  return cache;
}

/** Find a class by id. Returns { subsystem, cls } or null (e.g. class was removed). */
export function findClass(config, classId) {
  for (const subsystem of config.subsystems) {
    const cls = subsystem.classes.find((c) => c.id === classId);
    if (cls) return { subsystem, cls };
  }
  return null;
}

/** Pick the name in the current language, e.g. label(cls.name, 'fr'). */
export function label(nameObj, lang) {
  return nameObj[lang] || nameObj.en;
}
