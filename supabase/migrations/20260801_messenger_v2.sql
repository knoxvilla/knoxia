-- KnoxiaOS Messenger v2
-- Review locally before applying to the Supabase project.
-- Requires Anonymous Sign-Ins to be enabled in Authentication settings.

create extension if not exists pgcrypto;

create table if not exists public.messenger_profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null check (char_length(display_name) between 2 and 28),
    personal_message text not null default '' check (char_length(personal_message) <= 80),
    status text not null default 'online' check (status in ('online', 'busy', 'away', 'appear_offline')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.messenger_rooms (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('public', 'direct')),
    slug text unique,
    direct_key text unique,
    title text not null check (char_length(title) between 1 and 60),
    created_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    check (
        (kind = 'public' and slug is not null and direct_key is null)
        or (kind = 'direct' and slug is null and direct_key is not null)
    )
);

create table if not exists public.messenger_room_members (
    room_id uuid not null references public.messenger_rooms(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    joined_at timestamptz not null default now(),
    last_read_at timestamptz not null default now(),
    primary key (room_id, user_id)
);

create table if not exists public.messenger_messages (
    id uuid primary key default gen_random_uuid(),
    room_id uuid not null references public.messenger_rooms(id) on delete cascade,
    author_id uuid not null references auth.users(id) on delete cascade,
    content text not null check (char_length(btrim(content)) between 1 and 500),
    created_at timestamptz not null default now(),
    edited_at timestamptz,
    deleted_at timestamptz
);

create index if not exists messenger_messages_room_created_idx
    on public.messenger_messages(room_id, created_at desc);
create index if not exists messenger_messages_author_created_idx
    on public.messenger_messages(author_id, created_at desc);

create table if not exists public.messenger_reports (
    id uuid primary key default gen_random_uuid(),
    message_id uuid not null references public.messenger_messages(id) on delete cascade,
    reporter_id uuid not null references auth.users(id) on delete cascade,
    reason text not null check (reason in ('spam', 'harassment', 'hate', 'sexual', 'other')),
    details text not null default '' check (char_length(details) <= 300),
    created_at timestamptz not null default now(),
    unique (message_id, reporter_id)
);

insert into public.messenger_rooms (id, kind, slug, title)
values ('00000000-0000-0000-0000-000000000001', 'public', 'lobby', 'Knoxia Lobby')
on conflict (id) do update set title = excluded.title;

create or replace function public.messenger_touch_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists messenger_profiles_touch_updated_at on public.messenger_profiles;
create trigger messenger_profiles_touch_updated_at
before update on public.messenger_profiles
for each row execute function public.messenger_touch_profile();

create or replace function public.messenger_protect_host_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    normalized_name text := lower(regexp_replace(new.display_name, '[^a-zA-Z0-9]+', '', 'g'));
    messenger_role text;
begin
    select user_row.raw_app_meta_data ->> 'messenger_role'
    into messenger_role
    from auth.users user_row
    where user_row.id = new.id;

    if normalized_name in ('knox', 'ramsey', 'ramseyknox', 'knoxia', 'knoxiaadmin', 'admin', 'moderator', 'system')
       and coalesce(messenger_role, '') not in ('host', 'moderator') then
        raise exception 'That display name is reserved';
    end if;
    return new;
end;
$$;

drop trigger if exists messenger_profiles_protect_host_names on public.messenger_profiles;
create trigger messenger_profiles_protect_host_names
before insert or update on public.messenger_profiles
for each row execute function public.messenger_protect_host_names();

create or replace function public.messenger_can_access_room(target_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.messenger_rooms room
        where room.id = target_room
          and (
              room.kind = 'public'
              or exists (
                  select 1
                  from public.messenger_room_members member
                  where member.room_id = room.id
                    and member.user_id = auth.uid()
              )
          )
    );
$$;

create or replace function public.messenger_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.messenger_profiles (id, display_name)
    values (new.id, 'Visitor_' || upper(substr(replace(new.id::text, '-', ''), 1, 6)))
    on conflict (id) do nothing;

    insert into public.messenger_room_members (room_id, user_id)
    values ('00000000-0000-0000-0000-000000000001', new.id)
    on conflict (room_id, user_id) do nothing;

    return new;
end;
$$;

drop trigger if exists messenger_on_auth_user_created on auth.users;
create trigger messenger_on_auth_user_created
after insert on auth.users
for each row execute function public.messenger_handle_new_user();

create or replace function public.messenger_create_direct_room(other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    caller uuid := auth.uid();
    direct_room uuid;
    room_key text;
begin
    if caller is null or other_user is null or caller = other_user then
        raise exception 'Invalid direct-message recipient';
    end if;

    if not exists (select 1 from public.messenger_profiles where id = other_user) then
        raise exception 'Recipient does not exist';
    end if;

    room_key := least(caller::text, other_user::text) || ':' || greatest(caller::text, other_user::text);

    select room.id into direct_room
    from public.messenger_rooms room
    where room.direct_key = room_key
    limit 1;

    if direct_room is null then
        insert into public.messenger_rooms (kind, direct_key, title, created_by)
        values ('direct', room_key, 'Direct Conversation', caller)
        on conflict (direct_key) do update set direct_key = excluded.direct_key
        returning id into direct_room;

        insert into public.messenger_room_members (room_id, user_id)
        values (direct_room, caller), (direct_room, other_user)
        on conflict (room_id, user_id) do nothing;
    end if;

    return direct_room;
end;
$$;

create or replace function public.messenger_enforce_message_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (
        select count(*)
        from public.messenger_messages message
        where message.author_id = new.author_id
          and message.created_at > now() - interval '60 seconds'
    ) >= 5 then
        raise exception 'Message rate limit exceeded' using errcode = 'P0001';
    end if;
    return new;
end;
$$;

drop trigger if exists messenger_messages_rate_limit on public.messenger_messages;
create trigger messenger_messages_rate_limit
before insert on public.messenger_messages
for each row execute function public.messenger_enforce_message_rate();

alter table public.messenger_profiles enable row level security;
alter table public.messenger_rooms enable row level security;
alter table public.messenger_room_members enable row level security;
alter table public.messenger_messages enable row level security;
alter table public.messenger_reports enable row level security;

revoke all on public.messenger_profiles from anon;
revoke all on public.messenger_rooms from anon;
revoke all on public.messenger_room_members from anon;
revoke all on public.messenger_messages from anon;
revoke all on public.messenger_reports from anon;

revoke all on function public.messenger_touch_profile() from public, anon, authenticated;
revoke all on function public.messenger_protect_host_names() from public, anon, authenticated;
revoke all on function public.messenger_handle_new_user() from public, anon, authenticated;
revoke all on function public.messenger_enforce_message_rate() from public, anon, authenticated;
revoke all on function public.messenger_create_direct_room(uuid) from public, anon;
revoke all on function public.messenger_can_access_room(uuid) from public, anon;

grant select on public.messenger_profiles to authenticated;
grant update(display_name, personal_message, status) on public.messenger_profiles to authenticated;
grant select on public.messenger_rooms to authenticated;
grant select on public.messenger_room_members to authenticated;
grant update(last_read_at) on public.messenger_room_members to authenticated;
grant select, insert, delete on public.messenger_messages to authenticated;
grant update(content, edited_at, deleted_at) on public.messenger_messages to authenticated;
grant insert on public.messenger_reports to authenticated;
grant execute on function public.messenger_create_direct_room(uuid) to authenticated;
grant execute on function public.messenger_can_access_room(uuid) to authenticated;

drop policy if exists "profiles readable by signed-in visitors" on public.messenger_profiles;
create policy "profiles readable by signed-in visitors"
on public.messenger_profiles for select to authenticated
using (true);

drop policy if exists "visitors update their own profile" on public.messenger_profiles;
create policy "visitors update their own profile"
on public.messenger_profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "accessible rooms are readable" on public.messenger_rooms;
create policy "accessible rooms are readable"
on public.messenger_rooms for select to authenticated
using (public.messenger_can_access_room(id));

drop policy if exists "accessible room membership is readable" on public.messenger_room_members;
create policy "accessible room membership is readable"
on public.messenger_room_members for select to authenticated
using (public.messenger_can_access_room(room_id));

drop policy if exists "visitors update their own read state" on public.messenger_room_members;
create policy "visitors update their own read state"
on public.messenger_room_members for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "accessible room messages are readable" on public.messenger_messages;
create policy "accessible room messages are readable"
on public.messenger_messages for select to authenticated
using (public.messenger_can_access_room(room_id));

drop policy if exists "visitors send messages as themselves" on public.messenger_messages;
create policy "visitors send messages as themselves"
on public.messenger_messages for insert to authenticated
with check (author_id = auth.uid() and public.messenger_can_access_room(room_id));

drop policy if exists "visitors edit their own recent messages" on public.messenger_messages;
create policy "visitors edit their own recent messages"
on public.messenger_messages for update to authenticated
using (author_id = auth.uid() and created_at > now() - interval '15 minutes')
with check (author_id = auth.uid() and public.messenger_can_access_room(room_id));

drop policy if exists "visitors delete their own recent messages" on public.messenger_messages;
create policy "visitors delete their own recent messages"
on public.messenger_messages for delete to authenticated
using (author_id = auth.uid() and created_at > now() - interval '15 minutes');

drop policy if exists "visitors report visible messages" on public.messenger_reports;
create policy "visitors report visible messages"
on public.messenger_reports for insert to authenticated
with check (
    reporter_id = auth.uid()
    and exists (
        select 1
        from public.messenger_messages message
        where message.id = message_id
          and public.messenger_can_access_room(message.room_id)
    )
);

-- Persisted messages continue to use Postgres Changes. Presence and typing
-- indicators use Realtime Presence/Broadcast channels in the client.
do $$
begin
    if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'messenger_messages'
    ) then
        alter publication supabase_realtime add table public.messenger_messages;
    end if;
end;
$$;
