-- © MBOGLABS. All rights reserved.
-- Lets the sign-up screen check, BEFORE creating the account, whether a
-- phone number is already used. Run once in SQL Editor -> New query -> Run.
--
-- It only answers true/false: it never returns whose number it is.
-- "security definer" lets it look inside profiles even though RLS hides
-- other people's rows from the caller.

create function public.is_phone_available(p_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles where phone = p_phone);
$$;

-- Only this function is opened to the app, nothing else.
revoke execute on function public.is_phone_available(text) from public;
grant execute on function public.is_phone_available(text) to anon, authenticated;
