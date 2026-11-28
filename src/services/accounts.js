// © MBOGLABS. All rights reserved.
// Accounts saved on THIS phone (several are allowed, e.g. two families
// sharing one phone), and which one is currently logged in.
//
// Saved record (one per account):
//   { id, email, phone, verifier, failedAttempts, lockedUntil, lastLoginAt }
// "verifier" is the offline password check from offlineVault.js (never the password).

import * as storage from './storage.js';

const LIST_KEY = 'accounts';
const CURRENT_KEY = 'currentAccountId';

export const OFFLINE_MAX_FAILURES = 5;  // same rule as the server:
export const OFFLINE_LOCK_MINUTES = 15; // 5 wrong passwords -> wait 15 minutes

async function readAll() {
  const list = await storage.get(LIST_KEY, []);
  return Array.isArray(list) ? list : [];
}

async function writeAll(list) {
  return storage.set(LIST_KEY, list);
}

/** Accounts for the start screen, most recently used first. No secrets included. */
export async function listAccounts() {
  const list = await readAll();
  return list
    .sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''))
    .map(({ id, email, phone, verifier }) => ({ id, email, phone, canLogInOffline: Boolean(verifier) }));
}

export async function getAccount(id) {
  return (await readAll()).find((a) => a.id === id) ?? null;
}

/** Find by email (lowercase) or phone (+237...). */
export async function findAccount({ email, phone }) {
  const list = await readAll();
  return list.find((a) => (email && a.email === email) || (phone && a.phone === phone)) ?? null;
}

/** Add or update an account (matched by id). */
export async function saveAccount(record) {
  const list = await readAll();
  const index = list.findIndex((a) => a.id === record.id);
  if (index >= 0) list[index] = { ...list[index], ...record };
  else list.push(record);
  await writeAll(list);
}

export async function removeAccount(id) {
  await writeAll((await readAll()).filter((a) => a.id !== id));
  if ((await storage.get(CURRENT_KEY)) === id) await storage.remove(CURRENT_KEY);
}

// ----- who is logged in on this phone -----
export async function getCurrentAccount() {
  const id = await storage.get(CURRENT_KEY);
  return id ? getAccount(id) : null;
}

export async function setCurrentAccount(id) {
  await storage.set(CURRENT_KEY, id);
}

export async function clearCurrentAccount() {
  await storage.remove(CURRENT_KEY);
}

// ----- offline wrong-password limit -----
export function isLocked(account) {
  return Boolean(account.lockedUntil && new Date(account.lockedUntil) > new Date());
}

/** Count a wrong offline password; lock after OFFLINE_MAX_FAILURES. Returns true if now locked. */
export async function recordOfflineFailure(account) {
  const failedAttempts = (account.failedAttempts || 0) + 1;
  const locked = failedAttempts >= OFFLINE_MAX_FAILURES;
  await saveAccount({
    id: account.id,
    failedAttempts: locked ? 0 : failedAttempts,
    lockedUntil: locked ? new Date(Date.now() + OFFLINE_LOCK_MINUTES * 60_000).toISOString() : null,
  });
  return locked;
}

export async function resetOfflineFailures(id) {
  await saveAccount({ id, failedAttempts: 0, lockedUntil: null });
}
