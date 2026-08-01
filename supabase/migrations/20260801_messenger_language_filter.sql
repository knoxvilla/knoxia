-- KnoxiaOS Messenger — balanced language filter
-- Apply after 20260801_messenger_v2.sql.
-- Blocks high-severity abuse while allowing ordinary casual profanity.

begin;

create table if not exists public.messenger_moderation_terms (
    id bigint generated always as identity primary key,
    term text not null unique check (term ~ '^[a-z0-9 ]+$'),
    category text not null check (category in ('hate', 'threat', 'sexual_harassment', 'targeted_harassment')),
    enabled boolean not null default true,
    created_at timestamptz not null default now()
);

alter table public.messenger_moderation_terms enable row level security;
revoke all on public.messenger_moderation_terms from public, anon, authenticated;
revoke all on sequence public.messenger_moderation_terms_id_seq from public, anon, authenticated;

insert into public.messenger_moderation_terms (term, category)
values
    ('nigger', 'hate'),
    ('nigga', 'hate'),
    ('faggot', 'hate'),
    ('kike', 'hate'),
    ('chink', 'hate'),
    ('gook', 'hate'),
    ('spic', 'hate'),
    ('wetback', 'hate'),
    ('beaner', 'hate'),
    ('tranny', 'hate'),
    ('kill yourself', 'threat'),
    ('kys', 'threat'),
    ('go kill yourself', 'threat'),
    ('go die', 'threat'),
    ('you should die', 'threat'),
    ('hope you die', 'threat'),
    ('i will kill you', 'threat'),
    ('ill kill you', 'threat'),
    ('send nudes', 'sexual_harassment'),
    ('show me your tits', 'sexual_harassment'),
    ('show me your dick', 'sexual_harassment'),
    ('i will rape you', 'sexual_harassment'),
    ('ill rape you', 'sexual_harassment'),
    ('rape you', 'sexual_harassment')
on conflict (term) do update
set category = excluded.category,
    enabled = true;

create or replace function public.messenger_term_pattern(source_term text)
returns text
language plpgsql
immutable
security definer
set search_path = ''
as $$
declare
    compact_term text := regexp_replace(lower(source_term), '[^a-z0-9]+', '', 'g');
    built_pattern text;
begin
    select string_agg(substr(compact_term, position_index, 1), '[^a-z0-9]*' order by position_index)
    into built_pattern
    from generate_series(1, char_length(compact_term)) position_index;

    return '(^|[^a-z0-9])' || built_pattern || '([^a-z0-9]|$)';
end;
$$;

create or replace function public.messenger_message_is_blocked(message_content text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.messenger_moderation_terms moderation_term
        where moderation_term.enabled
          and translate(
                lower(coalesce(message_content, '')),
                '013457@$!',
                'oieastasi'
              ) ~ public.messenger_term_pattern(moderation_term.term)
    );
$$;

create or replace function public.messenger_enforce_language_filter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if public.messenger_message_is_blocked(new.content) then
        raise exception 'KNOXIA_MESSAGE_BLOCKED' using errcode = 'P0001';
    end if;
    return new;
end;
$$;

drop trigger if exists messenger_messages_content_filter on public.messenger_messages;
create trigger messenger_messages_content_filter
before insert or update of content on public.messenger_messages
for each row execute function public.messenger_enforce_language_filter();

revoke all on function public.messenger_term_pattern(text) from public, anon, authenticated;
revoke all on function public.messenger_message_is_blocked(text) from public, anon, authenticated;
revoke all on function public.messenger_enforce_language_filter() from public, anon, authenticated;

commit;
