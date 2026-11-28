// © MBOGLABS. All rights reserved.
// Offline password check.
//
// After a successful ONLINE login we keep a "verifier" on the phone:
//   verifier = PBKDF2(password, random salt, 300 000 rounds of SHA-256)
// The password itself is never stored. Offline, we compute the same thing from
// what the user types and compare.
//
// Why PBKDF2 with many rounds? Each guess costs the phone ~0.2–1 s, so someone
// who copies the phone's data cannot try millions of passwords quickly.
// Why a random salt? Two accounts with the same password get different verifiers.
//
// Uses the browser's built-in Web Crypto (crypto.subtle): no library to download.
// NOTE: browsers only allow crypto.subtle on "secure" pages: https://, http://localhost
// and inside the Android/iPhone app. On http://192.168.x.x (phone on Wi-Fi during
// development) it is missing, so offline login is simply not offered there.

export const ALGORITHM = 'PBKDF2-SHA256';
export const ITERATIONS = 300_000; // stored with each verifier, so it can be raised later

const encoder = new TextEncoder();

export function isSupported() {
  return Boolean(globalThis.crypto?.subtle && globalThis.isSecureContext !== false);
}

/** Make a new verifier for this password. Returns plain data that can be saved as JSON. */
export async function createVerifier(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, ITERATIONS);
  return { algorithm: ALGORITHM, iterations: ITERATIONS, salt: toBase64(salt), hash: toBase64(hash) };
}

/** True if the password matches the saved verifier. */
export async function checkPassword(password, verifier) {
  if (!verifier || verifier.algorithm !== ALGORITHM) return false;
  const hash = await derive(password, fromBase64(verifier.salt), verifier.iterations);
  return constantTimeEqual(hash, fromBase64(verifier.hash));
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** Compares every byte, so the time taken does not reveal where they differ. */
function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(text) {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
