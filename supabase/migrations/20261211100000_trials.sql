-- One free trial per person, and a monthly AI allowance. Only the server uses these
-- (server/trials.mjs, server/ai-limit.mjs). Emails, devices and networks are kept
-- as keyed hashes, never as themselves. No link to auth.users on purpose: deleting
-- an account must not hand out a second trial.
create table public.trials (
  user_id uuid primary key,
  email_key text not null,
  ip_key text,
  granted boolean not null,
  reason text,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index trials_email on public.trials (email_key);
create index trials_ip on public.trials (ip_key, created_at);

-- which accounts have been used on which device
create table public.trial_devices (
  device uuid not null,
  user_id uuid not null,
  seen_at timestamptz not null default now(),
  primary key (device, user_id)
);

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  cents numeric(10, 2) not null default 0,
  primary key (user_id, month)
);

alter table public.trials enable row level security;
alter table public.trial_devices enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.trials, public.trial_devices, public.ai_usage from anon, authenticated;
grant all on public.trials, public.trial_devices, public.ai_usage to service_role;

-- Decides once per account. p_known: the account was here before trials began.
-- p_block: a reason the server already has to refuse (a throwaway address).
create function public.claim_trial(p_user uuid, p_email text, p_device uuid, p_ip text, p_ends timestamptz, p_known boolean, p_block text)
  returns table (granted boolean, reason text, ends_at timestamptz)
  language plpgsql security definer set search_path = ''
  as $$
declare v_reason text;
begin
  -- one at a time, so two sign-ups in the same second can't both pass
  perform pg_advisory_xact_lock(hashtext('bell_claim_trial'));
  if p_device is not null then
    insert into public.trial_devices (device, user_id) values (p_device, p_user) on conflict do nothing;
  end if;
  return query select t.granted, t.reason, t.ends_at from public.trials t where t.user_id = p_user;
  if found then return; end if;

  if not p_known then
    v_reason := p_block;
    if v_reason is null and exists (select 1 from public.trials t where t.email_key = p_email) then v_reason := 'email'; end if;
    if v_reason is null and p_device is not null and exists (select 1 from public.trial_devices d where d.device = p_device and d.user_id <> p_user) then v_reason := 'device'; end if;
    -- a busy network (an office, a phone carrier) is only asked to wait, so nothing is written down
    if v_reason is null and p_ip is not null and (select count(*) from public.trials t where t.ip_key = p_ip and t.granted and t.created_at > now() - interval '1 day') >= 3 then
      return query select false, 'network'::text, p_ends;
      return;
    end if;
  end if;
  insert into public.trials (user_id, email_key, ip_key, granted, reason, ends_at) values (p_user, p_email, p_ip, v_reason is null, v_reason, p_ends);
  return query select v_reason is null, v_reason, p_ends;
end $$;

-- Adds to the month's AI cost, or returns false when that would pass p_limit.
-- Without a limit it settles an earlier estimate, so p_cents can be negative.
create function public.use_ai(p_user uuid, p_month date, p_cents numeric, p_limit numeric) returns boolean
  language sql security definer set search_path = ''
  as $$
  with used as (
    insert into public.ai_usage as u (user_id, month, cents) values (p_user, p_month, greatest(0, p_cents))
    on conflict (user_id, month) do update set cents = greatest(0, u.cents + p_cents) where p_limit is null or u.cents + p_cents <= p_limit
    returning 1)
  select exists (select 1 from used);
$$;
revoke all on function public.claim_trial(uuid, text, uuid, text, timestamptz, boolean, text) from public, anon, authenticated;
revoke all on function public.use_ai(uuid, date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.claim_trial(uuid, text, uuid, text, timestamptz, boolean, text) to service_role;
grant execute on function public.use_ai(uuid, date, numeric, numeric) to service_role;
