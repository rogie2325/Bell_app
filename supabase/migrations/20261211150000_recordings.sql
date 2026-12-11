-- Recorded calls. The presenter's browser records and uploads a part every half
-- minute, so a crash loses seconds, not the call. Everything else (starting,
-- listing, opening, deleting, limits) goes through server/recordings.mjs.
create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  deck_id uuid references public.demo_decks (id) on delete set null,
  title text not null default '' check (char_length(title) <= 120),
  mime text not null,
  max_parts int not null check (max_parts between 1 and 600),
  seconds int not null default 0,
  status text not null default 'recording' check (status in ('recording', 'ready')),
  created_at timestamptz not null default now()
);
create index recordings_owner on public.recordings (owner_id, created_at desc);
alter table public.recordings enable row level security;
revoke all on public.recordings from anon, authenticated;
grant all on public.recordings to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('recordings', 'recordings', false, 8388608, array['video/mp4', 'video/webm']);

-- A part is "<owner>/<recording>/00042". It can only be added by the owner, while
-- that recording is running, and no more of them than the server allowed.
create function public.can_add_recording_part(p_name text) returns boolean
  language sql stable security definer set search_path = ''
  as $$
  select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]{5}$' and exists (
    select 1 from public.recordings r
    where r.owner_id = (select auth.uid()) and split_part(p_name, '/', 1) = r.owner_id::text and split_part(p_name, '/', 2) = r.id::text
      and split_part(p_name, '/', 3)::int < r.max_parts and r.status = 'recording' and r.created_at > now() - interval '8 hours');
$$;
revoke all on function public.can_add_recording_part(text) from public, anon;
grant execute on function public.can_add_recording_part(text) to authenticated;
create policy "Presenters add parts to their running recording" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and public.can_add_recording_part(name));

-- What is stored, for limits and the list. The server only.
create function public.recording_sizes(p_owner uuid) returns table (recording text, owner text, parts int, bytes bigint)
  language sql stable security definer set search_path = ''
  as $$
  select split_part(o.name, '/', 2), split_part(o.name, '/', 1), count(*)::int, coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
  from storage.objects o where o.bucket_id = 'recordings' and (p_owner is null or split_part(o.name, '/', 1) = p_owner::text) group by 1, 2;
$$;
revoke all on function public.recording_sizes(uuid) from public, anon, authenticated;
grant execute on function public.recording_sizes(uuid) to service_role;
