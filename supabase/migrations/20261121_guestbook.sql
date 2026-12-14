-- KnoxiaOS guestbook (visitors.txt), Phase 6b.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Needs 20260801_messenger_language_filter.sql (already applied for Messenger).
--
-- Anyone can read visible entries and add one. Nobody can edit or delete from
-- the site. To remove an entry: Table Editor -> knoxia_guestbook -> set hidden = true
-- (or delete the row).

create extension if not exists pgcrypto;

create table if not exists public.knoxia_guestbook (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 24),
    message text not null default '' check (char_length(message) <= 90),
    finished boolean not null default false,
    hidden boolean not null default false,
    created_at timestamptz not null default now()
);
create index if not exists knoxia_guestbook_created_idx on public.knoxia_guestbook(created_at desc);

alter table public.knoxia_guestbook enable row level security;

drop policy if exists "guestbook: read visible" on public.knoxia_guestbook;
create policy "guestbook: read visible" on public.knoxia_guestbook
    for select to anon, authenticated using (hidden = false);

drop policy if exists "guestbook: sign" on public.knoxia_guestbook;
create policy "guestbook: sign" on public.knoxia_guestbook
    for insert to anon, authenticated with check (hidden = false);

-- Only these columns can be written from the site.
revoke all on public.knoxia_guestbook from anon, authenticated;
grant select (name, message, finished, created_at) on public.knoxia_guestbook to anon, authenticated;
grant insert (name, message, finished) on public.knoxia_guestbook to anon, authenticated;

-- Clean up input, reuse the Messenger language filter, and slow down floods.
create or replace function public.knoxia_guestbook_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
    new.message := btrim(regexp_replace(coalesce(new.message, ''), '\s+', ' ', 'g'));
    if new.name = '' then
        raise exception 'KNOXIA_GUESTBOOK_EMPTY' using errcode = 'P0001';
    end if;
    if public.messenger_message_is_blocked(new.name || ' ' || new.message) then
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
