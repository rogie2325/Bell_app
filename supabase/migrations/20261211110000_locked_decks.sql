-- A locked presentation can be opened and presented by its owner, and nothing else:
-- no edits, sharing or deleting from the app, not even by them. Only the server key
-- or the Supabase dashboard can unlock it.
alter table public.demo_decks add column locked boolean not null default false;
create policy "Locked decks cannot change" on public.demo_decks as restrictive for update to authenticated using (not locked) with check (not locked);
create policy "Locked decks cannot be deleted" on public.demo_decks as restrictive for delete to authenticated using (not locked);
create policy "Locked decks are the owner's alone" on public.demo_decks as restrictive for select to authenticated using (not locked or owner_id = (select auth.uid()));
