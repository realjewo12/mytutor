// © MBOGLABS. All rights reserved.
// Supabase Edge Function: log in with PHONE + password.
//
// Why a server function? Supabase logs people in by email. To log in by
// phone we must find the email that belongs to the phone number. Doing that
// in the app would let anyone discover other people's emails. Here, on the
// server, the email is looked up and used, but NEVER sent back.
//
// ATTEMPT LIMIT: after 5 failed attempts for the same phone within
// 15 minutes, that phone is locked until the 15 minutes pass.
// (Needs the table from supabase/migrations/002_login_attempts.sql.)
//
// Input  (POST JSON): { "phone": "+237670000000", "password": "..." }
// Output (200):       { "access_token": "...", "refresh_token": "..." }
// Errors:             { "error": "invalid_credentials" | "rate_limited" | "bad_request" | "server_error" }
//
// Deploy with JWT verification OFF (the caller is not logged in yet). See README.

import { createClient } from 'npm:@supabase/supabase-js@2';


// New API keys (sb_secret_... / sb_publishable_...). Supabase gives them to
// functions as JSON: {"default": "sb_..."}. If they are missing, fall back to
// the legacy keys so the function keeps working during the switch.
function newKey(name: string): string | undefined {
  try { return JSON.parse(Deno.env.get(name) ?? '{}')['default']; } catch { return undefined; }
}
const SECRET_KEY = newKey('SUPABASE_SECRET_KEYS') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PUBLISHABLE_KEY = newKey('SUPABASE_PUBLISHABLE_KEYS') ?? Deno.env.get('SUPABASE_ANON_KEY')!;

const MAX_FAILURES = 5;     // failed attempts allowed...
const WINDOW_MINUTES = 15;  // ...within this many minutes, per phone number

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'bad_request' }, 405);

  let phone: unknown, password: unknown;
  try {
    ({ phone, password } = await req.json());
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (
    typeof phone !== 'string' || !/^\+[1-9]\d{7,14}$/.test(phone) ||
    typeof password !== 'string' || password.length === 0 || password.length > 128
  ) {
    return json({ error: 'bad_request' }, 400);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  // The service role key bypasses RLS. It exists ONLY on the server.
  const admin = createClient(url, SECRET_KEY, noSession);

  // 0. Is this phone locked? Count its failures in the last 15 minutes.
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const { count, error: countError } = await admin
    .from('login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('phone', phone)
    .gte('attempted_at', since);
  if (countError) {
    // "Fail closed": if we cannot check the limit, we do not allow the login.
    console.error('login_attempts check failed:', countError.message);
    return json({ error: 'server_error' }, 500);
  }
  if ((count ?? 0) >= MAX_FAILURES) return json({ error: 'rate_limited' }, 429);

  const recordFailure = async () => {
    const { error } = await admin.from('login_attempts').insert({ phone });
    if (error) console.error('login_attempts insert failed:', error.message);
  };

  // 1. phone -> account id -> email
  const { data: profile } = await admin
    .from('profiles').select('id').eq('phone', phone).maybeSingle();
  // Same answer (and same counting) for "unknown phone" and "wrong password",
  // so attackers cannot easily tell which phone numbers have accounts.
  if (!profile) {
    await recordFailure();
    return json({ error: 'invalid_credentials' }, 401);
  }

  const { data: userData } = await admin.auth.admin.getUserById(profile.id);
  const email = userData?.user?.email;
  if (!email) {
    await recordFailure();
    return json({ error: 'invalid_credentials' }, 401);
  }

  // 2. Normal password login with that email (Supabase checks the hash).
    const pub = createClient(url, PUBLISHABLE_KEY, noSession);
  const { data, error } = await pub.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    if (error?.status === 429) return json({ error: 'rate_limited' }, 429);
    await recordFailure();
    return json({ error: 'invalid_credentials' }, 401);
  }

  // 3. Success: forget this phone's failures.
  await admin.from('login_attempts').delete().eq('phone', phone);

  // Housekeeping now and then: remove rows older than 1 day so the table stays small.
  if (Math.random() < 0.05) {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    await admin.from('login_attempts').delete().lt('attempted_at', dayAgo);
  }

  // 4. Return only the session tokens; the app stores them.
  return json({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
});
