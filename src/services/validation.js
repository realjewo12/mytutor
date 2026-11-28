// © MBOGLABS. All rights reserved.
// Checks for what users type. (The server checks again: never trust only the app.)

export const PASSWORD_MIN = 8;

/** True if the text contains a space (or tab, line break...). Not allowed in passwords. */
export function hasWhitespace(input) {
  return /\s/.test(String(input ?? ''));
}

/**
 * Turns what the user typed into the international format "+237670000000".
 * Accepts: "6 70 00 00 00", "670000000", "237670000000", "+237 670-00-00-00",
 * "00237670000000", or any international number starting with "+".
 * Returns null if it does not look like a phone number.
 */
export function normalizePhone(input) {
  let s = String(input ?? '').replace(/[\s\-.()]/g, ''); // remove spaces, dashes, dots, brackets
  if (s.startsWith('00')) s = '+' + s.slice(2);           // 00237... -> +237...
  if (/^[26]\d{8}$/.test(s)) s = '+237' + s;              // Cameroon local number (9 digits)
  else if (/^237[26]\d{8}$/.test(s)) s = '+' + s;         // 237... without the +
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

export function isValidEmail(input) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input ?? '').trim());
}

export function normalizeEmail(input) {
  return String(input ?? '').trim().toLowerCase();
}

/** On the login screen one box accepts email OR phone. */
export function looksLikeEmail(identifier) {
  return String(identifier ?? '').includes('@');
}
