-- KnoxiaOS guestbook fix. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.
--
-- Signing failed with "could not be reached" while reading worked. Two causes are
-- covered here:
--   1. The guard called public.messenger_message_is_blocked(), the Messenger
--      word filter. If that function isn't in the database, every insert fails.
--      Now the filter is only used when it exists.
--   2. The insert rights are granted again, in case part of the first script
--      didn't run.

create or replace function public.knoxia_guestbook_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    blocked boolean := false;
begin
    new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
    new.message := btrim(regexp_replace(coalesce(new.message, ''), '\s+', ' ', 'g'));
    if new.name = '' then
        raise exception 'KNOXIA_GUESTBOOK_EMPTY' using errcode = 'P0001';
    end if;
    if to_regprocedure('public.messenger_message_is_blocked(text)') is not null then
        execute 'select public.messenger_message_is_blocked($1)' into blocked using new.name || ' ' || new.message;
    end if;
    if blocked then
        raise exception 'KNOXIA_MESSAGE_BLOCKED' using errcode = 'P0001';
    end if;
    if (select count(*) from public.knoxia_guestbook g where g.created_at > now() - interval '1 minute') >= 8 then
        raise exception 'KNOXIA_GUESTBOOK_BUSY' using errcode = 'P0001';
    end if;
    new.id := gen_random_uuid();
    new.hidden := false;
    new.created_at := now();
    return new;
end;
$$;
revoke all on function public.knoxia_guestbook_guard() from public, anon, authenticated;

drop trigger if exists knoxia_guestbook_guard on public.knoxia_guestbook;
create trigger knoxia_guestbook_guard
before insert on public.knoxia_guestbook
for each row execute function public.knoxia_guestbook_guard();

drop policy if exists "guestbook: sign" on public.knoxia_guestbook;
create policy "guestbook: sign" on public.knoxia_guestbook
    for insert to anon, authenticated with check (hidden = false);
grant insert (name, message, finished) on public.knoxia_guestbook to anon, authenticated;
