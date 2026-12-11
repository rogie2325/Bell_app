-- How many guest links each account has emailed today (server/send-link.mjs), so
-- Bell's address can't be used to send spam. Only the server uses it.
create table public.link_emails (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  sent int not null default 0,
  primary key (user_id, day)
);
alter table public.link_emails enable row level security;
revoke all on public.link_emails from anon, authenticated;
grant all on public.link_emails to service_role;

-- Takes p_count from the day's allowance, or returns false when that would pass p_limit.
create function public.use_link_emails(p_user uuid, p_day date, p_count int, p_limit int) returns boolean
  language sql security definer set search_path = ''
  as $$
  with used as (
    insert into public.link_emails as l (user_id, day, sent) select p_user, p_day, p_count where p_count <= p_limit
    on conflict (user_id, day) do update set sent = l.sent + p_count where l.sent + p_count <= p_limit
    returning 1)
  select exists (select 1 from used);
$$;
revoke all on function public.use_link_emails(uuid, date, int, int) from public, anon, authenticated;
grant execute on function public.use_link_emails(uuid, date, int, int) to service_role;
