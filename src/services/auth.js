// © MBOGLABS. All rights reserved.
// Accounts: sign up, log in (email or phone), log out, current account.
//
// Every function returns { ok: true, ... } or { ok: false, code }.
// "code" is a short name; screens turn it into a message with t('err.' + code).
// Passwords are NEVER stored by the app: Supabase hashes them (bcrypt) on its
// server. (Step 3 adds a separate, salted verifier for offline login.)

import { supabase, isConfigured, SESSION_STORAGE_KEY } from './supabase.js';
import {
  PASSWORD_MIN, normalizePhone, isValidEmail, normalizeEmail, looksLikeEmail,
} from './validation.js';
import { getLang } from '../i18n.js';

// ---------- sign up ----------
export async function signUp({ email, phone, password, passwordConfirm }) {
  if (!isConfigured) return fail('config');

  // 1. Check the form before calling the server.
  const cleanEmail = normalizeEmail(email);
  const cleanPhone = normalizePhone(phone);
  if (!isValidEmail(cleanEmail)) return fail('emailInvalid');
  if (!cleanPhone) return fail('phoneInvalid');
  if ((password ?? '').length < PASSWORD_MIN) return fail('passwordShort');
  if (password !== passwordConfirm) return fail('passwordMismatch');
  if (!navigator.onLine) return fail('offline');

  // 2. Create the account. Phone + language travel as "metadata";
  //    the database trigger copies them into the profiles table.
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: { data: { phone: cleanPhone, ui_lang: getLang() } },
  });

  if (error) return fail(mapAuthError(error));
  // If "Confirm email" is ON in Supabase, there is no session yet.
  if (!data.session) return fail('confirmEmail');
  return { ok: true, user: data.user };
}

// ---------- log in ----------
export async function logIn({ identifier, password }) {
  if (!isConfigured) return fail('config');
  if (!identifier || !password) return fail('identifierInvalid');
  if (!navigator.onLine) return fail('offline'); // step 3 adds offline login here

  if (looksLikeEmail(identifier)) {
    const email = normalizeEmail(identifier);
    if (!isValidEmail(email)) return fail('emailInvalid');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return fail(mapAuthError(error));
    return { ok: true, user: data.user };
  }

  const phone = normalizePhone(identifier);
  if (!phone) return fail('phoneInvalid');
  return logInWithPhone(phone, password);
}

async function logInWithPhone(phone, password) {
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
    return fail('offline'); // FunctionsFetchError / FunctionsRelayError: no connection
  }

  // Store the session the server gave us, exactly like an email login.
  const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
  if (sessionError) return fail(mapAuthError(sessionError));
  return { ok: true, user: sessionData.user };
}

// ---------- log out ----------
export async function logOut() {
  if (!isConfigured) return;
  // scope 'local' = log out on THIS phone only, not on the family's other devices.
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    // Without internet Supabase cannot tell the server; we still remove the
    // session from this phone so the user is logged out here.
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* ignore */ }
  }
}

// ---------- current account ----------
/** Returns the logged-in user, or null. Reads the phone's storage: works offline. */
export async function getCurrentUser() {
  if (!isConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

/** Call fn() when the user is logged out (e.g. session expired). */
export function onSignedOut(fn) {
  if (!isConfigured) return;
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') fn();
  });
}

// ---------- helpers ----------
function fail(code) {
  return { ok: false, code };
}

/** Turn Supabase errors into our short codes (and never show raw server text). */
function mapAuthError(error) {
  const msg = (error.message || '').toLowerCase();
  if (error.name === 'AuthRetryableFetchError' || msg.includes('failed to fetch')) return 'offline';
  if (error.status === 429) return 'rateLimited';
  if (error.code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'invalidCredentials';
  }
  if (error.code === 'user_already_exists' || msg.includes('already registered')) return 'emailTaken';
  if (error.code === 'weak_password') return 'passwordShort';
  if (error.code === 'email_not_confirmed') return 'confirmEmail';
  // The profiles trigger failed: almost always the UNIQUE phone rule.
  if (msg.includes('database error saving new user')) return 'phoneTaken';
  console.warn('Unmapped auth error:', error); // visible to you in the browser console
  return 'generic';
}
