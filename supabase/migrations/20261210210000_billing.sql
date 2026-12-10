-- Plans paid for with Stripe. Only the server reads or writes these columns
-- (server/billing.mjs); members never read the teams table directly.
alter table public.teams
  add column stripe_customer_id text unique,
  add column stripe_subscription_id text unique,
  add column billing_status text,
  add column paid_until timestamptz;
alter table public.teams drop constraint teams_plan_check;
-- 'unpaid': made, waiting for checkout, or ended. Nobody new can join it; what people have stays.
alter table public.teams add constraint teams_plan_check check (plan in ('unpaid', 'preview', 'solo', 'team', 'business', 'enterprise'));
revoke select on public.teams from authenticated;

-- Stripe can send the same event twice, and late ones out of order.
create table public.billing_events (id text primary key, created_at timestamptz not null default now());
alter table public.billing_events enable row level security;
revoke all on public.billing_events from anon, authenticated;
grant all on public.billing_events to service_role;
