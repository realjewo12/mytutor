// © MBOGLABS. All rights reserved.
// Accounts: sign up, log in (online OR offline, by email or phone), log out.
//
// Every function returns { ok: true, ... } or { ok: false, code }.
// "code" is a short name; screens turn it into a message with t('err.' + code).
//
// Passwords are NEVER stored. Online, Supabase checks them (bcrypt on its server).
// Offline, we compare with a salted PBKDF2 "verifier" saved after a successful
// online login (see offlineVault.js).
//
// LOGIN RULES
// 1. Internet available -> always log in ONLINE (it also refreshes the verifier).
//    A wrong password online is final: we do NOT fall back to the offline check,
//    because the password may have been changed on another phone.
// 2. No internet (or the server cannot be reached) -> OFFLINE check, only for
//    accounts that already logged in online on this phone.
// "Logged in" for the app = a current account saved on this phone (accounts.js).
// The Supabase session is only needed to talk to the server (sync, step 4).

import { supabase, isConfigured, SESSION_STORAGE_KEY } from './supabase.js';
import {
  PASSWORD_MIN, normalizePhone, isValidEmail, normalizeEmail, looksLikeEmail, hasEdgeSpaces,
} from './validation.js';
import * as vault from './offlineVault.js';
import * as accounts from './accounts.js';
import { clearLocalData as clearStudents } from './students.js';
import { getLang } from '../i18n.js';
import { isOnline } from './network.js';

// After an OFFLINE login we keep the password in memory only (never saved), so we
// can open the online session quietly when the internet comes back.
// It disappears when the app is closed or the user logs out.
let pendingReconnect = null; // { accountId, password }

// ---------- sign up ----------
export async function signUp({ email, phone, password, passwordConfirm }) {
  if (!isConfigured) return fail('config');

  // 1. Check the form before calling the server.
  const cleanEmail = normalizeEmail(email);
  const cleanPhone = normalizePhone(phone);
  if (!isValidEmail(cleanEmail)) return fail('emailInvalid');
  if (!cleanPhone) return fail('phoneInvalid');
  if (hasEdgeSpaces(password)) return fail('passwordSpaces');
  if ((password ?? '').length < PASSWORD_MIN) return fail('passwordShort');
  if (password !== passwordConfirm) return fail('passwordMismatch');
  if (!isOnline()) return fail('offline');

  // 2. Is the phone number free? (database function from 003_phone_check.sql)
  //    Checking first gives a clear message instead of a vague server error.
  const { data: phoneFree, error: phoneError } = await supabase.rpc('is_phone_available', {
    p_phone: cleanPhone,
  });
  if (phoneError) {
    const code = mapAuthError(phoneError); // also logs the real error in the Console
    // No connection: stop here with a clear message.
    if (code === 'offline' || code === 'serverUnreachable') return fail(code);
    // Check not available (e.g. 003_phone_check.sql not run yet): continue.
    // The database's UNIQUE phone rule still refuses a duplicate number.
  } else if (phoneFree === false) {
    return fail('phoneTaken');
  }

  // 3. Create the account. Phone + language travel as "metadata";
  //    the database trigger copies them into the profiles table.
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: { data: { phone: cleanPhone, ui_lang: getLang() } },
  });

  if (error) return fail(mapAuthError(error));
  // If "Confirm email" is ON in Supabase, there is no session yet.
  if (!data.session) return fail('confirmEmail');

  await rememberAccount(data.user, password);
  return { ok: true };
}

// ---------- log in ----------
export async function logIn({ identifier, password }) {
  if (!identifier || !password) return fail('identifierInvalid');

  // Work out whether the person typed an email or a phone number.
  let key;
  if (looksLikeEmail(identifier)) {
    const email = normalizeEmail(identifier);
    if (!isValidEmail(email)) return fail('emailInvalid');
    key = { email };
  } else {
    const phone = normalizePhone(identifier);
    if (!phone) return fail('phoneInvalid');
    key = { phone };
  }

  // Rule 1: online first.
  if (isOnline() && isConfigured) {
    const online = key.email
      ? await onlineLogInWithEmail(key.email, password)
      : await onlineLogInWithPhone(key.phone, password);

    if (online.ok) {
      await rememberAccount(online.user, password);
      return { ok: true, mode: 'online' };
    }
    // Only a CONNECTION problem lets us try offline. Wrong password = stop.
    if (online.code !== 'offline' && online.code !== 'serverUnreachable') return online;
  }

  // Rule 2: offline.
  return offlineLogIn(key, password);
}

async function onlineLogInWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return fail(mapAuthError(error));
  return { ok: true, user: data.user };
}

async function onlineLogInWithPhone(phone, password) {
  // Calls the server function in supabase/functions/login-with-phone.
  const { data, error } = await supabase.functions.invoke('login-with-phone', {
    body: { phone, password },
  });

  if (error) {
    if (error.name === 'FunctionsHttpError') {
      const status = error.context?.status;
      if (status === 429) return fail('rateLimited');
      if (status === 401 || status === 400) return fail('invalidCredentials');
      if (status === 404) return fail('phoneLoginMissing'); // function not deployed
      return fail('generic');
    }
    // FunctionsFetchError / FunctionsRelayError: the request did not get through.
    return fail(isOnline() ? 'serverUnreachable' : 'offline');
  }

  // Store the session the server gave us, exactly like an email login.
  const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
  if (sessionError) return fail(mapAuthError(sessionError));
  return { ok: true, user: sessionData.user };
}

async function offlineLogIn(key, password) {
  const account = await accounts.findAccount(key);
  // Never logged in online on this phone (or crypto not available): impossible offline.
  if (!account || !account.verifier) {
    return fail(isOnline() ? 'serverUnreachable' : 'offlineUnknownAccount');
  }
  if (accounts.isLocked(account)) return fail('offlineLocked');

  const matches = await vault.checkPassword(password, account.verifier);
  if (!matches) {
    const nowLocked = await accounts.recordOfflineFailure(account);
    return fail(nowLocked ? 'offlineLocked' : 'invalidCredentials');
  }

  await accounts.resetOfflineFailures(account.id);
  await accounts.saveAccount({ id: account.id, lastLoginAt: new Date().toISOString() });

  // If the phone still holds an online session of ANOTHER account, drop it,
  // so nothing can ever be sent to the server under the wrong account.
  const sessionUser = await getSessionUserId();
  if (sessionUser && sessionUser !== account.id) clearLocalSession();
  if (sessionUser !== account.id) pendingReconnect = { accountId: account.id, password };

  await accounts.setCurrentAccount(account.id);
  return { ok: true, mode: 'offline' };
}

/**
 * Called when the internet comes back (see main.js). After an offline login,
 * quietly opens the online session with the password kept in memory.
 * Returns 'signedOut' if the password no longer works (changed elsewhere).
 */
export async function reconnectIfNeeded() {
  if (!pendingReconnect || !isOnline() || !isConfigured) return 'nothing';
  const current = await accounts.getCurrentAccount();
  if (!current || current.id !== pendingReconnect.accountId) {
    pendingReconnect = null;
    return 'nothing';
  }
  const result = await onlineLogInWithEmail(current.email, pendingReconnect.password);
  if (result.ok) {
    await rememberAccount(result.user, pendingReconnect.password);
    pendingReconnect = null;
    return 'reconnected';
  }
  if (result.code === 'invalidCredentials') {
    // The password was changed on another phone: the old one must stop working here.
    await accounts.saveAccount({ id: current.id, verifier: null });
    await logOut();
    return 'signedOut';
  }
  return 'nothing'; // still no connection: try again when the network comes back
}

// ---------- log out / remove ----------
/** Log out on THIS phone. The account stays in the list for quick (offline) login. */
export async function logOut() {
  pendingReconnect = null;
  await accounts.clearCurrentAccount();
  if (!isConfigured) return;
  // scope 'local' = this phone only, not the family's other devices.
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) clearLocalSession(); // offline: just forget the session here
}

/** Forget an account on this phone (it is NOT deleted on the server). */
export async function removeAccountFromDevice(id) {
  const current = await accounts.getCurrentAccount();
  if (current?.id === id) await logOut();
  if ((await getSessionUserId()) === id) clearLocalSession();
  await accounts.removeAccount(id);
  // Its students on this phone too (they stay safe on the server if they were synced).
  await clearStudents(id);
}

// ---------- current account ----------
/** The account logged in on this phone, or null. Works offline. */
export async function getCurrentAccount() {
  const account = await accounts.getCurrentAccount();
  if (!account) return null;
  const { verifier, ...safe } = account; // screens never need the verifier
  return safe;
}

/** True if the phone holds an online session for the current account. */
export async function hasOnlineSession() {
  const current = await accounts.getCurrentAccount();
  return Boolean(current && (await getSessionUserId()) === current.id);
}

// ---------- helpers ----------
/** Save the account on this phone with a fresh offline verifier, and make it current. */
async function rememberAccount(user, password) {
  const verifier = vault.isSupported() ? await vault.createVerifier(password) : null;
  await accounts.saveAccount({
    id: user.id,
    email: user.email,
    phone: user.user_metadata?.phone ?? null,
    verifier,
    failedAttempts: 0,
    lockedUntil: null,
    lastLoginAt: new Date().toISOString(),
  });
  await accounts.setCurrentAccount(user.id);
}

async function getSessionUserId() {
  if (!isConfigured) return null;
  const { data } = await supabase.auth.getSession(); // reads the phone's storage
  return data.session?.user?.id ?? null;
}

function clearLocalSession() {
  try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* ignore */ }
}

function fail(code) {
  return { ok: false, code };
}

/** Turn Supabase errors into our short codes (and never show raw server text). */
function mapAuthError(error) {
  // Always log the real error for you (browser DevTools -> Console).
  console.warn('[auth] Supabase error:', error.name, error.status, error.code, error.message);

  const msg = (error.message || '').toLowerCase();
  const networkFailure =
    (error.name === 'AuthRetryableFetchError' && !error.status) ||
    /failed to fetch|networkerror|load failed/.test(msg);
  if (networkFailure) {
    // Only say "no internet" when the phone really is offline.
    return isOnline() ? 'serverUnreachable' : 'offline';
  }
  if ([502, 503, 504].includes(error.status)) return 'serverUnreachable';
  if (error.status === 429) return 'rateLimited';
  if (error.code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'invalidCredentials';
  }
  if (error.code === 'user_already_exists' || msg.includes('already registered')) return 'emailTaken';
  // Too short, or found in a list of leaked passwords ("Prevent use of leaked passwords").
  if (error.code === 'weak_password') return 'passwordWeak';
  if (error.code === 'email_not_confirmed') return 'confirmEmail';
  // Backup only: the profiles trigger failed (usually the UNIQUE phone rule,
  // e.g. two people signing up with the same number at the same moment).
  if (msg.includes('database error saving new user') || error.code === 'unexpected_failure') {
    return 'phoneTaken';
  }
  return 'generic';
}
