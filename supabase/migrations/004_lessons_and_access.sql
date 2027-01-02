-- © MBOGLABS. All rights reserved.
-- MYTUTOR lessons in the database + who may open them.
-- Run ONCE in Supabase -> SQL Editor -> New query -> Run (after 001, 002, 003).
--
-- RULES (decided January 2027):
--   * Normal classes: every lesson is FREE.
--   * Exam classes (Class 6, CM2, Form 5, 3e, Upper Sixth, and every series of
--     Premiere and Terminale):
--       - the first 10 lessons of EVERY subject are free,
--       - the rest is paid PER CLASS: one purchase opens every subject of that class,
--       - sold for ONE TERM or for the whole SCHOOL YEAR (cheaper),
--       - one payment covers every student of the account in that class.
--   Prices (FCFA) are stored on the classes table: the app shows them and the
--   payment function charges them, so both always use the same numbers.
--   A TERM purchase stays open through the holiday after that term, until the
--   next term starts (term 3: until the school year ends).
--
-- WHERE THINGS LIVE:
--   classes / subjects / lessons tables = the CATALOG (order, rules).
--     Everyone logged in can read the whole catalog, so parents can SEE
--     the paid lessons before buying.
--   lesson_contents                      = each lesson ONCE: titles, file, version.
--     A lesson can be SHARED by several classes (e.g. the same Computer
--     Science lesson in 2nde D and 2nde TI): one content, many placements.
--   Storage bucket "lessons" (private)  = the lesson HTML FILES (content/<id>.html).
--     A file can only be downloaded if can_access_lesson() says yes for at
--     least ONE class that shows it.
--   entitlements                         = what an account has paid for.
--
-- WHO WRITES: nobody from the app. Catalog rows are added by your upload
-- script (service role key, on YOUR computer only); entitlements are added by
-- the payment function after mobile money confirms the payment.
--
-- DATA STRUCTURES: every primary key and index below is a B-tree, so
-- "lessons of Form 5 Maths in order" and "has this account paid?" are
-- O(log n) lookups, however many lessons you add.

-- ---------------------------------------------------------------------------
-- 1. CLASSES (same ids as public/config/classes.json)
-- ---------------------------------------------------------------------------
create table public.classes (
  id            text primary key,
  subsystem     text not null check (subsystem in ('anglophone', 'francophone')),
  position      int  not null,            -- order inside its subsystem
  level         text not null check (level in ('primary', 'secondary')),
  stream        text check (stream in ('general', 'technical')),   -- secondary only
  series        text check (series ~ '^[A-Z0-9]{1,6}$'),          -- 'C', 'D', 'ABI'... or NULL
  is_exam_class boolean not null default false,
  free_lessons  int  not null default 10 check (free_lessons >= 0), -- per subject, exam classes only
  price_term_fcfa int check (price_term_fcfa > 0),   -- NULL for free classes
  price_year_fcfa int check (price_year_fcfa > 0),
  updated_at    timestamptz not null default now(),
  -- primary: no stream;  secondary: a stream is required
  check ((level = 'primary' and stream is null) or (level = 'secondary' and stream is not null))
);

-- Tree used by the app: subsystem -> level -> stream -> class (series = one class each).
-- Stored as columns, not as a separate tree table: the depth is fixed, and the
-- class id stays the only key used by students, lessons, prices and purchases.
-- Same list and order as public/config/classes.json.
insert into public.classes (id, subsystem, position, level, stream, series, is_exam_class) values
  ('class-1', 'anglophone', 1, 'primary', null, null, false),
  ('class-2', 'anglophone', 2, 'primary', null, null, false),
  ('class-3', 'anglophone', 3, 'primary', null, null, false),
  ('class-4', 'anglophone', 4, 'primary', null, null, false),
  ('class-5', 'anglophone', 5, 'primary', null, null, false),
  ('class-6', 'anglophone', 6, 'primary', null, null, true),
  ('form-1', 'anglophone', 7, 'secondary', 'general', null, false),
  ('form-2', 'anglophone', 8, 'secondary', 'general', null, false),
  ('form-3', 'anglophone', 9, 'secondary', 'general', null, false),
  ('form-4', 'anglophone', 10, 'secondary', 'general', null, false),
  ('form-5', 'anglophone', 11, 'secondary', 'general', null, true),
  ('lower-sixth', 'anglophone', 12, 'secondary', 'general', null, false),
  ('upper-sixth', 'anglophone', 13, 'secondary', 'general', null, true),
  ('sil', 'francophone', 1, 'primary', null, null, false),
  ('cp', 'francophone', 2, 'primary', null, null, false),
  ('ce1', 'francophone', 3, 'primary', null, null, false),
  ('ce2', 'francophone', 4, 'primary', null, null, false),
  ('cm1', 'francophone', 5, 'primary', null, null, false),
  ('cm2', 'francophone', 6, 'primary', null, null, true),
  ('6e', 'francophone', 7, 'secondary', 'general', null, false),
  ('5e', 'francophone', 8, 'secondary', 'general', null, false),
  ('4e', 'francophone', 9, 'secondary', 'general', null, false),
  ('3e', 'francophone', 10, 'secondary', 'general', null, true),
  ('2nde-a', 'francophone', 11, 'secondary', 'general', 'A', false),
  ('2nde-abi', 'francophone', 12, 'secondary', 'general', 'ABI', false),
  ('2nde-ac', 'francophone', 13, 'secondary', 'general', 'AC', false),
  ('2nde-c', 'francophone', 14, 'secondary', 'general', 'C', false),
  ('2nde-d', 'francophone', 15, 'secondary', 'general', 'D', false),
  ('2nde-e', 'francophone', 16, 'secondary', 'general', 'E', false),
  ('2nde-sh', 'francophone', 17, 'secondary', 'general', 'SH', false),
  ('2nde-ti', 'francophone', 18, 'secondary', 'general', 'TI', false),
  ('1ere-a', 'francophone', 19, 'secondary', 'general', 'A', true),
  ('1ere-abi', 'francophone', 20, 'secondary', 'general', 'ABI', true),
  ('1ere-ac', 'francophone', 21, 'secondary', 'general', 'AC', true),
  ('1ere-c', 'francophone', 22, 'secondary', 'general', 'C', true),
  ('1ere-d', 'francophone', 23, 'secondary', 'general', 'D', true),
  ('1ere-e', 'francophone', 24, 'secondary', 'general', 'E', true),
  ('1ere-sh', 'francophone', 25, 'secondary', 'general', 'SH', true),
  ('1ere-ti', 'francophone', 26, 'secondary', 'general', 'TI', true),
  ('terminale-a', 'francophone', 27, 'secondary', 'general', 'A', true),
  ('terminale-abi', 'francophone', 28, 'secondary', 'general', 'ABI', true),
  ('terminale-ac', 'francophone', 29, 'secondary', 'general', 'AC', true),
  ('terminale-c', 'francophone', 30, 'secondary', 'general', 'C', true),
  ('terminale-d', 'francophone', 31, 'secondary', 'general', 'D', true),
  ('terminale-e', 'francophone', 32, 'secondary', 'general', 'E', true),
  ('terminale-sh', 'francophone', 33, 'secondary', 'general', 'SH', true),
  ('terminale-ti', 'francophone', 34, 'secondary', 'general', 'TI', true);

-- Prices confirmed 1 January 2027. To change one later:
--   update public.classes set price_term_fcfa = ..., price_year_fcfa = ... where id = '...';
update public.classes set price_term_fcfa = 1000, price_year_fcfa = 2500
  where id in ('class-6', 'cm2');
update public.classes set price_term_fcfa = 1500, price_year_fcfa = 4000
  where id in ('form-5', '3e', 'upper-sixth') or id like '1ere-%' or id like 'terminale-%';

-- ---------------------------------------------------------------------------
-- 2. SUBJECTS of a class
-- ---------------------------------------------------------------------------
create table public.subjects (
  class_id   text not null references public.classes (id) on delete cascade,
  id         text not null check (id ~ '^[a-z0-9][a-z0-9-]*$'),   -- e.g. "maths"
  name_en    text not null,
  name_fr    text not null,
  icon       text,
  position   int  not null,               -- menu order
  updated_at timestamptz not null default now(),
  primary key (class_id, id)
);

-- ---------------------------------------------------------------------------
-- 3. LESSONS
--    lesson_contents = WHAT the lesson is (stored once, even if shared).
--    lessons         = WHERE it appears: class + subject + position.
--    This is a MANY-TO-MANY link between classes and lesson contents:
--    fix a shared lesson once (version + 1) and every class gets the fix.
--    Permanent ids: content id (e.g. "cs-intro-algorithms") and
--    class_id + subject_id + content_id. NEVER rename or reuse them:
--    progress and payments will point to them.
-- ---------------------------------------------------------------------------
create table public.lesson_contents (
  id         text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),  -- e.g. "cs-intro-algorithms"
  title_en   text not null,
  title_fr   text not null,
  icon       text,
  file_path  text not null unique,         -- in the "lessons" bucket: content/<id>.html
  version    int  not null default 1,      -- +1 when you change the lesson -> phones re-download it
  updated_at timestamptz not null default now(),
  check (file_path = 'content/' || id || '.html')
);

create table public.lessons (
  class_id   text not null,
  subject_id text not null,
  content_id text not null references public.lesson_contents (id) on delete restrict,
  position   int  not null,                -- order inside the subject (1, 2, 3...); the free-10 rule uses it
  published  boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (class_id, subject_id, content_id),  -- a lesson appears once per subject of a class
  foreign key (class_id, subject_id) references public.subjects (class_id, id) on delete cascade
);

-- "Lessons of this subject, in order" (menus, next/previous, the free-10 rule).
create index lessons_order_idx on public.lessons (class_id, subject_id, position, content_id);
-- "Which classes show this content?" (the download rule for shared files).
create index lessons_content_idx on public.lessons (content_id);
-- "What changed since my last sync?" (phones download only new/updated rows).
create index lessons_updated_idx on public.lessons (updated_at);
create index subjects_updated_idx on public.subjects (updated_at);
create index lesson_contents_updated_idx on public.lesson_contents (updated_at);

create trigger classes_touch_updated_at before update on public.classes
  for each row execute function public.touch_updated_at();
create trigger subjects_touch_updated_at before update on public.subjects
  for each row execute function public.touch_updated_at();
create trigger lessons_touch_updated_at before update on public.lessons
  for each row execute function public.touch_updated_at();
create trigger lesson_contents_touch_updated_at before update on public.lesson_contents
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 4. SCHOOL YEARS and TERMS (what a purchase is valid for)
-- ---------------------------------------------------------------------------
create table public.school_years (
  id        text primary key check (id ~ '^[0-9]{4}-[0-9]{4}$'),  -- e.g. "2026-2027"
  starts_on date not null,
  ends_on   date not null,
  check (ends_on > starts_on)
);

create table public.terms (
  id             text primary key,         -- e.g. "2026-2027-t2"
  school_year_id text not null references public.school_years (id),
  number         int  not null check (number between 1 and 3),
  starts_on      date not null,
  ends_on        date not null,
  check (ends_on > starts_on),
  unique (school_year_id, number)
);
-- Add each year and its terms when the school calendar is known, for example:
-- insert into public.school_years values ('2026-2027', '2026-09-07', '2027-06-30');
-- insert into public.terms values ('2026-2027-t2', '2026-2027', 2, '2027-01-05', '2027-03-31');

-- ---------------------------------------------------------------------------
-- 5. ENTITLEMENTS = which CLASS an account has paid for, and until when
--    plan 'term' -> term_id is set;   plan 'year' -> school_year_id is set.
--    One row opens EVERY subject of the class, for ALL students of the account
--    who are in that class.
-- ---------------------------------------------------------------------------
create table public.entitlements (
  id             uuid primary key default gen_random_uuid(),
  account_id     uuid not null references auth.users (id) on delete cascade,
  class_id       text not null references public.classes (id),
  plan           text not null check (plan in ('term', 'year')),
  term_id        text references public.terms (id),
  school_year_id text references public.school_years (id),
  source         text not null check (source in ('payment', 'school', 'code')),
  reference      text,                     -- mobile money transaction id, school name, code...
  amount_fcfa    int check (amount_fcfa >= 0),  -- what was paid (0 or NULL for school/code)
  created_at     timestamptz not null default now(),
  check (
    (plan = 'term' and term_id is not null and school_year_id is null) or
    (plan = 'year' and school_year_id is not null and term_id is null)
  )
);

-- "Has this account paid for this class?" in O(log n).
create index entitlements_lookup_idx on public.entitlements (account_id, class_id);
-- The same purchase cannot be recorded twice.
create unique index entitlements_no_duplicate_idx
  on public.entitlements (account_id, class_id, coalesce(term_id, school_year_id));

-- ---------------------------------------------------------------------------
-- 6. THE ACCESS RULE (one place, used by the Storage policy and by the app)
-- ---------------------------------------------------------------------------

-- Free = normal class, or one of the first <free_lessons> lessons of its subject.
create function public.lesson_is_free(p_class text, p_subject text, p_lesson text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not c.is_exam_class then true
    else (
      select count(*)
      from public.lessons earlier
      where earlier.class_id = l.class_id
        and earlier.subject_id = l.subject_id
        and earlier.published
        and (earlier.position, earlier.content_id) < (l.position, l.content_id)
    ) < c.free_lessons
  end
  from public.lessons l
  join public.classes c on c.id = l.class_id
  where l.class_id = p_class and l.subject_id = p_subject and l.content_id = p_lesson
    and l.published;
$$;

-- Free, or the logged-in account paid for this class (term or year) that is running now.
create function public.can_access_lesson(p_class text, p_subject text, p_lesson text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.lesson_is_free(p_class, p_subject, p_lesson), false)
      or exists (
           -- paid for this class for a term: open from the term's first day
           -- until the next term starts (holiday included); term 3 until year end
           select 1
           from public.entitlements e
           join public.terms t on t.id = e.term_id
           join public.school_years y on y.id = t.school_year_id
           where e.account_id = (select auth.uid())
             and e.class_id = p_class
             and current_date >= t.starts_on
             and current_date < coalesce(
                   (select min(n.starts_on) from public.terms n
                     where n.school_year_id = t.school_year_id and n.number > t.number),
                   y.ends_on + 1)
         )
      or exists (
           -- paid for this class for the school year that is running now
           select 1
           from public.entitlements e
           join public.school_years y on y.id = e.school_year_id
           where e.account_id = (select auth.uid())
             and e.class_id = p_class
             and current_date between y.starts_on and y.ends_on
         );
$$;

-- Same rule, from a file path in the bucket (used by the Storage policy).
-- A SHARED file may be downloaded if ANY class that shows it is open to the
-- account (so a lesson placed in a free class is free everywhere).
create function public.can_read_lesson_file(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(bool_or(public.can_access_lesson(l.class_id, l.subject_id, l.content_id)), false)
  from public.lesson_contents c
  join public.lessons l on l.content_id = c.id
  where c.file_path = p_path and l.published;
$$;

revoke execute on function public.lesson_is_free(text, text, text) from public, anon;
revoke execute on function public.can_access_lesson(text, text, text) from public, anon;
revoke execute on function public.can_read_lesson_file(text) from public, anon;
grant execute on function public.lesson_is_free(text, text, text) to authenticated;
grant execute on function public.can_access_lesson(text, text, text) to authenticated;
grant execute on function public.can_read_lesson_file(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
alter table public.classes      enable row level security;
alter table public.subjects     enable row level security;
alter table public.lessons      enable row level security;
alter table public.lesson_contents enable row level security;
alter table public.school_years enable row level security;
alter table public.terms        enable row level security;
alter table public.entitlements enable row level security;

-- The catalog is readable by every logged-in account (titles only, not files).
create policy "Read classes"  on public.classes  for select to authenticated using (true);
create policy "Read subjects" on public.subjects for select to authenticated using (true);
create policy "Read lessons"  on public.lessons  for select to authenticated using (published);
create policy "Read lesson contents" on public.lesson_contents for select to authenticated using (true);
create policy "Read school years" on public.school_years for select to authenticated using (true);
create policy "Read terms"    on public.terms    for select to authenticated using (true);

-- An account sees only its own purchases, and can never add or change one.
create policy "Read own entitlements"
  on public.entitlements for select
  to authenticated
  using ((select auth.uid()) = account_id);

revoke insert, update, delete on public.classes, public.subjects, public.lessons, public.lesson_contents,
  public.school_years, public.terms, public.entitlements from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. PRIVATE STORAGE BUCKET for the lesson files
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('lessons', 'lessons', false)
on conflict (id) do nothing;

create policy "Download allowed lesson files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'lessons' and public.can_read_lesson_file(name));
-- No insert/update/delete policy: only the upload script (service role) adds files.
