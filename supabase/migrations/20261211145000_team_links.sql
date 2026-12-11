-- A link that lets people join a team as a member. Null: there is none. A new
-- code makes every earlier link stop working. Only the server reads it.
alter table public.teams add column join_code text unique check (join_code ~ '^[A-Za-z0-9_-]{22}$');
