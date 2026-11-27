// © MBOGLABS. All rights reserved.
// Tiny translation helper: t('welcome.tagline') -> text in the current language.
// The JSON files are bundled into the app by Vite, so they work offline.

import en from './i18n/en.json';
import fr from './i18n/fr.json';
import * as storage from './services/storage.js';

const DICTS = { en, fr };
let lang = 'en';
const listeners = [];

/** Call once at start-up: restores the saved language, or guesses from the phone. */
export async function initI18n() {
  const saved = await storage.get('uiLang');
  const phone = (navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  applyLang(DICTS[saved] ? saved : phone);
}

export function getLang() {
  return lang;
}

export async function setLang(newLang) {
  if (!DICTS[newLang] || newLang === lang) return;
  applyLang(newLang);
  await storage.set('uiLang', newLang);
  listeners.forEach((fn) => fn(lang)); // e.g. the router redraws the screen
}

export function onLangChange(fn) {
  listeners.push(fn);
}

/** t('dev.classesOk', { classes: 26 }) replaces {classes} with 26. */
export function t(key, vars = {}) {
  // Fall back to English, then to the key itself, so a missing
  // translation is visible but never crashes the app.
  let text = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

function applyLang(newLang) {
  lang = newLang;
  document.documentElement.lang = newLang; // helps screen readers pronounce correctly
}
