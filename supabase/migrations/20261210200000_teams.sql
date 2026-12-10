-- Teams: a shared workspace. Everything people already have stays private to
-- them; a presentation is seen by the team only when its owner shares it.
-- Members and invitations are written by the server alone (server/team.mjs).

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users (id) on delete cascade,
  plan text not null default 'preview' check (plan in ('preview', 'solo', 'team', 'business', 'enterprise')),
  seats int not null default 10 check (seats between 1 and 5000),
  brand jsonb,
  created_at timestamptz not null default now()
);

-- one team per person
create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 200),
  role text not null default 'member' check (role in ('admin', 'member')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (team_id, email)
);
create index team_invites_email on public.team_invites (email);
create index teams_owner on public.teams (owner_id);
create index team_invites_invited_by on public.team_invites (invited_by);

alter table public.demo_decks add column team_id uuid references public.teams (id) on delete set null;
create index demo_decks_team on public.demo_decks (team_id) where team_id is not null;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
revoke all on public.teams, public.team_members, public.team_invites from anon, authenticated;
grant select on public.teams, public.team_members to authenticated;
grant all on public.teams, public.team_members, public.team_invites to service_role;

-- The signed-in person's team. Security definer, so the rules below can ask it
-- without the members table's own rule calling itself.
create function public.my_team() returns uuid
  language sql stable security definer set search_path = ''
  as $$ select team_id from public.team_members where user_id = (select auth.uid()) $$;
revoke all on function public.my_team() from public, anon;
grant execute on function public.my_team() to authenticated, service_role;

create policy "Members read their team" on public.teams for select to authenticated using (id = (select public.my_team()));
create policy "Members see their teammates" on public.team_members for select to authenticated using (team_id = (select public.my_team()));

-- Sharing a presentation. Teammates read it; only its owner changes or deletes it.
create policy "Teammates read shared decks" on public.demo_decks for select to authenticated
  using (team_id is not null and team_id = (select public.my_team()));
-- "restrictive": on top of the owner rules, a deck can only be shared with your own team
create policy "Share only with your own team" on public.demo_decks as restrictive for insert to authenticated
  with check (team_id is null or team_id = (select public.my_team()));
create policy "Keep sharing inside your own team" on public.demo_decks as restrictive for update to authenticated
  using (true) with check (team_id is null or team_id = (select public.my_team()));

-- A teammate who presents a shared deck keeps the votes and bookings from their call.
create policy "Teammates record results on shared decks" on public.demo_results for insert to authenticated
  with check ((select auth.uid()) = owner_id and exists (
    select 1 from public.demo_decks d where d.id = demo_results.deck_id and d.team_id is not null and d.team_id = (select public.my_team())));

-- Joining takes a seat. The team row is locked, so two people can't take the last one.
create function public.team_join(p_team uuid, p_user uuid, p_role text) returns text
  language plpgsql security definer set search_path = ''
  as $$
declare v_seats int; v_used int;
begin
  select seats into v_seats from public.teams where id = p_team for update;
  if v_seats is null then return 'gone'; end if;
  if exists (select 1 from public.team_members where user_id = p_user) then return 'in_team'; end if;
  select count(*) into v_used from public.team_members where team_id = p_team;
  if v_used >= v_seats then return 'full'; end if;
  insert into public.team_members (team_id, user_id, role) values (p_team, p_user, p_role);
  return 'ok';
end $$;

-- Leaving takes your shared presentations back to private, so they go with you.
create function public.team_leave(p_team uuid, p_user uuid) returns void
  language sql security definer set search_path = ''
  as $$
  update public.demo_decks set team_id = null where owner_id = p_user and team_id = p_team;
  delete from public.team_members where team_id = p_team and user_id = p_user and role <> 'owner';
$$;
revoke all on function public.team_join(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.team_leave(uuid, uuid) from public, anon, authenticated;
grant execute on function public.team_join(uuid, uuid, text) to service_role;
grant execute on function public.team_leave(uuid, uuid) to service_role;
