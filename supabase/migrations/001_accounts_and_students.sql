-- © MBOGLABS. All rights reserved.
-- MYTUTOR database: run this ONCE in Supabase -> SQL Editor -> New query -> Run.
--
-- Concepts:
--   auth.users   (managed by Supabase)  = ACCOUNTS: email + hashed password
--   public.profiles                      = extra account data: phone, language
--   public.students                      = the children of an account, each with a class
--
-- SECURITY: Row Level Security (RLS) is ON for both tables. The app's public
-- key can only see / change rows that belong to the logged-in account.

-- ---------------------------------------------------------------------------
-- 1. PROFILES (one row per account, created automatically at sign up)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  -- International format, e.g. +237670000000. UNIQUE: one phone = one account.
  phone      text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  ui_lang    text not null default 'en' check (ui_lang in ('en', 'fr')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Read own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Users may change ONLY their language, not their phone
-- (changing the phone will need SMS verification later).
revoke update on public.profiles from authenticated, anon;
grant update (ui_lang) on public.profiles to authenticated;

-- Create the profile automatically when Supabase creates the account.
-- The app sends phone + language as "metadata" during sign up.
-- "security definer" = runs with the owner's rights, so it can insert
-- even though users have no INSERT permission on profiles.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, phone, ui_lang)
  values (
    new.id,
    new.raw_user_meta_data ->> 'phone',              -- NULL -> sign up fails (phone required)
    coalesce(new.raw_user_meta_data ->> 'ui_lang', 'en')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. STUDENTS (used from step 4): an account can have many students
-- ---------------------------------------------------------------------------
create table public.students (
  -- The app creates the id itself, so a student added offline keeps
  -- the same id when it is sent to the server later.
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  class_id   text,  -- id from classes.json; NULL until a class is chosen
  lang       text check (lang in ('en', 'fr')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index students_account_id_idx on public.students (account_id);

alter table public.students enable row level security;

create policy "Manage own students"
  on public.students for all
  to authenticated
  using ((select auth.uid()) = account_id)
  with check ((select auth.uid()) = account_id);

-- Keep updated_at correct on every change (used to sync offline edits).
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger students_touch_updated_at
  before update on public.students
  for each row execute function public.touch_updated_at();
