-- creating categories.
-- Server-side guarantees: names unique per workspace (any case), audit fields set by the server,
-- position appended when omitted, palette/icon enforced, activity logged, members only.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Fixtures (test-only; never in seeds or migrations — §11 rule 2)
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws,
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000b') as sam_ws;
grant select on fx to authenticated, anon;

-- ── Maya creates categories in her workspace ────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok(
  $$ insert into public.categories(id, workspace_id, name, color, position, created_by, version)
     values ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 'green', 1024,
             '00000000-0000-0000-0000-00000000000b', 99) $$,
  'a member can create a category');
select results_eq(
  $$ select created_by::text, version from public.categories where id = '00000000-0000-0000-0000-0000000000c1' $$,
  $$ values ('00000000-0000-0000-0000-00000000000a', 1) $$,
  'created_by and version are set by the server, not the client');
select throws_ok(
  $$ insert into public.categories(workspace_id, name, position) values ((select maya_ws from fx), '  home ', 2048) $$,
  '23505', null, 'duplicate names are rejected regardless of case and surrounding spaces');
select lives_ok(
  $$ insert into public.categories(id, workspace_id, name, position)
     values ('00000000-0000-0000-0000-0000000000c2', (select maya_ws from fx), 'Work', null) $$,
  'position may be omitted');
select is((select position from public.categories where id = '00000000-0000-0000-0000-0000000000c2'),
  2048::double precision, 'an omitted position is appended after the last category');
select throws_ok(
  $$ insert into public.categories(workspace_id, name, color, position) values ((select maya_ws from fx), 'Neon', 'neon', 1) $$,
  '23514', null, 'colors outside the palette are rejected');
select throws_ok(
  $$ insert into public.categories(workspace_id, name, icon, position) values ((select maya_ws from fx), 'Space', 'rocket', 1) $$,
  '23514', null, 'icons outside the list are rejected');
select throws_ok(
  $$ insert into public.categories(workspace_id, name, position) values ((select maya_ws from fx), '   ', 1) $$,
  '23514', null, 'blank names are rejected');

update public.categories set name = 'Household' where id = '00000000-0000-0000-0000-0000000000c1';
select is((select version from public.categories where id = '00000000-0000-0000-0000-0000000000c1'),
  2, 'each update bumps the version');
select throws_ok(
  $$ update public.categories set workspace_id = (select sam_ws from fx) where id = '00000000-0000-0000-0000-0000000000c1' $$,
  'P0001', 'workspace_id is immutable', 'a category cannot move to another workspace');

reset role;
select results_eq(
  $$ select action, actor_name, entity_title from public.workspace_activity
     where entity_id = '00000000-0000-0000-0000-0000000000c1' order by id $$,
  $$ values ('category_created', 'Maya Lopez', 'Home'), ('category_renamed', 'Maya Lopez', 'Household') $$,
  'create and rename are logged with the actor''s name');
select is((select metadata->>'from' from public.workspace_activity where action = 'category_renamed'),
  'Home', 'a rename records the old name');

-- ── Sam (another user) cannot touch Maya's categories ───────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is((select count(*)::int from public.categories), 0, 'Sam cannot see Maya''s categories');
select throws_ok(
  $$ insert into public.categories(workspace_id, name, position) values ((select maya_ws from fx), 'Sneaky', 1) $$,
  '42501', null, 'Sam cannot create categories in Maya''s workspace');
select lives_ok(
  $$ insert into public.categories(workspace_id, name, position) values ((select sam_ws from fx), 'Home', 1024) $$,
  'the same name is fine in a different workspace');
update public.categories set name = 'Hacked' where id = '00000000-0000-0000-0000-0000000000c1';
delete from public.categories where id = '00000000-0000-0000-0000-0000000000c1';
reset role;
select is((select name from public.categories where id = '00000000-0000-0000-0000-0000000000c1'),
  'Household', 'Sam cannot rename or delete Maya''s category');

-- ── anon (no session) ───────────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from public.categories), 0, 'anon reads no categories');

reset role;
select * from finish();
rollback;
