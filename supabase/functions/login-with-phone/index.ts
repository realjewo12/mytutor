// © MBOGLABS. All rights reserved.
// Supabase Edge Function: log in with PHONE + password.
//
// Why a server function? Supabase logs people in by email. To log in by
// phone we must find the email that belongs to the phone number. Doing that
// in the app would let anyone discover other people's emails. Here, on the
// server, the email is looked up and used, but NEVER sent back.
//
// Input  (POST JSON): { "phone": "+237670000000", "password": "..." }
// Output (200):       { "access_token": "...", "refresh_token": "..." }
// Errors:             { "error": "invalid_credentials" | "rate_limited" | "bad_request" }
//
// Deploy with JWT verification OFF (the caller is not logged in yet). See README.

import { createClient } from 'npm:@supabase/supabase-js@2';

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
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, noSession);

  // 1. phone -> account id -> email
  const { data: profile } = await admin
    .from('profiles').select('id').eq('phone', phone).maybeSingle();
  // Same answer for "unknown phone" and "wrong password", so attackers
  // cannot easily tell which phone numbers have accounts.
  if (!profile) return json({ error: 'invalid_credentials' }, 401);

  const { data: userData } = await admin.auth.admin.getUserById(profile.id);
  const email = userData?.user?.email;
  if (!email) return json({ error: 'invalid_credentials' }, 401);

  // 2. Normal password login with that email (Supabase checks the hash).
  const pub = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, noSession);
  const { data, error } = await pub.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    if (error?.status === 429) return json({ error: 'rate_limited' }, 429);
    return json({ error: 'invalid_credentials' }, 401);
  }

  // 3. Return only the session tokens; the app stores them.
  return json({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
});
