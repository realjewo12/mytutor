-- © MBOGLABS. All rights reserved.
-- Attempt limit for PHONE login (run once in SQL Editor -> New query -> Run).
--
-- The login-with-phone function writes one row per FAILED attempt.
-- 5 failures for the same phone within 15 minutes = that phone is locked
-- for the rest of those 15 minutes. A successful login clears its rows.

create table public.login_attempts (
  id           bigint generated always as identity primary key,
  phone        text not null,
  attempted_at timestamptz not null default now()
);

-- Makes "count failures for this phone in the last 15 minutes" fast.
create index login_attempts_phone_time_idx
  on public.login_attempts (phone, attempted_at);

-- RLS ON with NO policies = the app (anon / logged-in users) can neither
-- read nor write this table. Only the server function, which uses the
-- service role key, can. So attackers cannot erase their own failures.
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;
