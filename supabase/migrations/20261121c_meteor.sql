-- KnoxiaOS meteor (shared world event). Run once in Supabase:
-- SQL Editor -> New query -> paste -> Run. Safe to run again.
--
-- One meteor at a time for everybody. Two ways it happens:
--   natural   a nightly lottery, decided by the database (Stockholm 21:00-03:00)
--   summoned  someone solves the ORBIT puzzle; their name is announced to everyone
-- 30 days must pass between any two impacts. The puzzle answer is stored only as
-- a hash, here, never in the site's code.
--
-- To change the puzzle answer later, run:
--   update public.knoxia_private set value = encode(extensions.digest('new answer', 'sha256'), 'hex') where key = 'meteor_answer_sha256';
-- (lowercase, single spaces: the site sends "kx-1147 pmecc" style text)
-- To end a meteor early (e.g. testing): delete from public.knoxia_meteor;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.knoxia_meteor (
    id bigserial primary key,
    kind text not null check (kind in ('natural', 'summoned')),
    triggered_by text,
    impact_at timestamptz not null,
    rain_at timestamptz,
    night date unique,
    created_at timestamptz not null default now()
);
create index if not exists knoxia_meteor_impact_idx on public.knoxia_meteor(impact_at desc);
alter table public.knoxia_meteor enable row level security;
drop policy if exists "meteor: read" on public.knoxia_meteor;
create policy "meteor: read" on public.knoxia_meteor for select to anon, authenticated using (true);
revoke all on public.knoxia_meteor from anon, authenticated;
grant select (id, kind, triggered_by, impact_at, rain_at) on public.knoxia_meteor to anon, authenticated;

-- private settings: no access from the site at all
create table if not exists public.knoxia_private (key text primary key, value text not null);
alter table public.knoxia_private enable row level security;
revoke all on public.knoxia_private from anon, authenticated;
insert into public.knoxia_private (key, value) values ('meteor_salt', encode(extensions.gen_random_bytes(16), 'hex')) on conflict (key) do nothing;
insert into public.knoxia_private (key, value) values ('meteor_answer_sha256', encode(extensions.digest('kx-1147 pmecc', 'sha256'), 'hex')) on conflict (key) do nothing;

create table if not exists public.knoxia_meteor_attempts (attempted_at timestamptz not null default now());
alter table public.knoxia_meteor_attempts enable row level security;
revoke all on public.knoxia_meteor_attempts from anon, authenticated;

-- Natural meteors. Any visitor's browser calls this now and then at night; the
-- database decides. Each night has a 30 % chance once 30 days have passed, at a
-- fixed minute between 21:00 and 03:00 Stockholm time chosen from a secret salt,
-- so it doesn't depend on how many people are online. First call after that
-- minute starts it (12 s later, so everyone online sees it coming).
create or replace function public.knoxia_meteor_tick()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
    local_now timestamp := now() at time zone 'Europe/Stockholm';
    night_date date := (local_now - interval '12 hours')::date;
    salt text;
    h bigint;
    at_local timestamp;
begin
    if extract(hour from local_now) between 4 and 20 then return; end if;
    if exists (select 1 from public.knoxia_meteor where impact_at > now() - interval '30 days') then return; end if;
    select value into salt from public.knoxia_private where key = 'meteor_salt';
    h := ('x' || substr(md5(coalesce(salt, '') || night_date::text), 1, 8))::bit(32)::bigint;
    if h % 1000 >= 300 then return; end if;
    at_local := night_date + time '21:00' + make_interval(mins => ((h / 1000) % 360)::int);
    if local_now < at_local then return; end if;
    insert into public.knoxia_meteor (kind, impact_at, night) values ('natural', now() + interval '12 seconds', night_date)
        on conflict (night) do nothing;
end;
$$;

-- The ORBIT puzzle. Returns 'ok', 'wrong', 'busy' or 'cooldown:<date>'.
create or replace function public.knoxia_meteor_summon(answer text, who text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
    normal text := lower(regexp_replace(btrim(coalesce(answer, '')), '\s+', ' ', 'g'));
    wanted text;
    last_hit timestamptz;
    who_clean text := btrim(regexp_replace(coalesce(who, ''), '\s+', ' ', 'g'));
    blocked boolean := false;
begin
    delete from public.knoxia_meteor_attempts where attempted_at < now() - interval '10 minutes';
    if (select count(*) from public.knoxia_meteor_attempts where attempted_at > now() - interval '1 minute') >= 30 then return 'busy'; end if;
    insert into public.knoxia_meteor_attempts default values;
    select value into wanted from public.knoxia_private where key = 'meteor_answer_sha256';
    if wanted is null or encode(digest(normal, 'sha256'), 'hex') <> wanted then return 'wrong'; end if;
    select max(impact_at) into last_hit from public.knoxia_meteor;
    if last_hit is not null and last_hit > now() - interval '30 days' then
        return 'cooldown:' || to_char((last_hit + interval '30 days') at time zone 'Europe/Stockholm', 'YYYY-MM-DD');
    end if;
    who_clean := left(who_clean, 20);
    if who_clean = '' then who_clean := 'someone'; end if;
    if to_regprocedure('public.messenger_message_is_blocked(text)') is not null then
        execute 'select public.messenger_message_is_blocked($1)' into blocked using who_clean;
        if blocked then who_clean := 'someone'; end if;
    end if;
    insert into public.knoxia_meteor (kind, triggered_by, impact_at) values ('summoned', who_clean, now() + interval '20 seconds');
    return 'ok';
end;
$$;

-- Rain reached the burning hill (reported by visitors' browsers from the live
-- Stockholm weather). Only the first report counts; the fire then dies down
-- over an hour on everyone's screen.
create or replace function public.knoxia_meteor_rain()
returns void language plpgsql security definer set search_path = public as $$
begin
    update public.knoxia_meteor set rain_at = now()
    where id = (select id from public.knoxia_meteor order by impact_at desc limit 1)
      and rain_at is null and impact_at < now() - interval '60 seconds';
end;
$$;

revoke all on function public.knoxia_meteor_tick() from public;
revoke all on function public.knoxia_meteor_summon(text, text) from public;
revoke all on function public.knoxia_meteor_rain() from public;
grant execute on function public.knoxia_meteor_tick() to anon, authenticated;
grant execute on function public.knoxia_meteor_summon(text, text) to anon, authenticated;
grant execute on function public.knoxia_meteor_rain() to anon, authenticated;

-- live updates for everyone online
do $$ begin
    alter publication supabase_realtime add table public.knoxia_meteor;
exception when duplicate_object then null; when undefined_object then null;
end $$;
