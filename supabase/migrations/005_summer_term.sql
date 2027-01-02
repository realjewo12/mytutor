-- © MBOGLABS. All rights reserved.
-- MYTUTOR: SUMMER TERM + upload helper.
-- Run ONCE in Supabase -> SQL Editor -> New query -> Run (after 004 and the
-- 2026-2027 calendar).
--
-- SUMMER TERM (term number 4):
--   * Sold like a term (same price as a term) for ANY exam class, so a student
--     can use the holidays to learn the class he will start in September
--     (e.g. a Form 4 student buys Form 5 for the summer).
--   * Starts the day after classes end (term 3 ends 11 June 2027), ends the day
--     before the next school year (6 September 2027).
--   * Exams run until 30 July 2027, so a TERM 3 purchase now stays open until
--     then, even though the summer term has started (they overlap).
--
-- NEW ACCESS RULE FOR A TERM PURCHASE: open from the term's first day until the
-- LATER of (a) the term's own end date and (b) the day before the next term
-- starts. The last term of the year (summer) runs until the school year ends.
-- So:  term 1 -> until term 2 starts (holiday included)
--      term 2 -> until term 3 starts
--      term 3 -> until 30 July (its end date below: the official end of exams)
--      summer -> until 6 September (end of the school year)

-- 1. Allow a 4th term.
alter table public.terms drop constraint terms_number_check;
alter table public.terms add constraint terms_number_check check (number between 1 and 4);
comment on column public.terms.number is '1, 2, 3 = school terms; 4 = summer term (holidays)';

-- 2. 2026-2027: school year to 6 September, term 3 to the end of exams, summer term.
update public.school_years set ends_on = '2027-09-06' where id = '2026-2027';
update public.terms set ends_on = '2027-07-30' where id = '2026-2027-t3';  -- official exams end
insert into public.terms values ('2026-2027-summer', '2026-2027', 4, '2027-06-12', '2027-09-06')
on conflict (id) do update set starts_on = excluded.starts_on, ends_on = excluded.ends_on;

-- 3. The access rule with the overlap (replaces the one from 004).
create or replace function public.can_access_lesson(p_class text, p_subject text, p_lesson text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.lesson_is_free(p_class, p_subject, p_lesson), false)
      or exists (
           -- paid for this class for a term (1, 2, 3 or summer)
           select 1
           from public.entitlements e
           join public.terms t on t.id = e.term_id
           join public.school_years y on y.id = t.school_year_id
           where e.account_id = (select auth.uid())
             and e.class_id = p_class
             and current_date >= t.starts_on
             and current_date <= greatest(
                   t.ends_on,
                   coalesce(
                     (select min(n.starts_on) - 1 from public.terms n
                       where n.school_year_id = t.school_year_id and n.number > t.number),
                     y.ends_on))
         )
      or exists (
           -- paid for this class for the whole school year (summer included)
           select 1
           from public.entitlements e
           join public.school_years y on y.id = e.school_year_id
           where e.account_id = (select auth.uid())
             and e.class_id = p_class
             and current_date between y.starts_on and y.ends_on
         );
$$;

revoke execute on function public.can_access_lesson(text, text, text) from public, anon;
grant execute on function public.can_access_lesson(text, text, text) to authenticated;

-- 4. Upload script helper: a fingerprint of each lesson file, so the script
--    raises "version" only when the file really changed.
alter table public.lesson_contents add column content_hash text;
