-- Phase 2b (§5.6, §6.4, §8.3.8): editing categories with optimistic concurrency.
-- The client sends `... where id = X and version = <the version it loaded>`; these tests pin the
-- server behavior that makes that safe.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws;
grant select on fx to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.categories(id, workspace_id, name, color, position)
values ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 'green', 1024);

-- (Updates run as plain statements: pgTAP's result checks use cursors, which can't hold DML.)
-- Two editors both loaded version 1. The first save wins and bumps the version...
update public.categories set name = 'Household'
  where id = '00000000-0000-0000-0000-0000000000c1' and version = 1;
select is((select version from public.categories where id = '00000000-0000-0000-0000-0000000000c1'),
  2, 'a save against the current version applies and bumps the version');
-- ...so the second save, still based on version 1, matches nothing instead of overwriting.
update public.categories set name = 'Chores'
  where id = '00000000-0000-0000-0000-0000000000c1' and version = 1;
select results_eq(
  $$ select name, version from public.categories where id = '00000000-0000-0000-0000-0000000000c1' $$,
  $$ values ('Household', 2) $$,
  'a save against a stale version changes nothing: the first save is kept');

-- Clients cannot forge the bookkeeping columns.
update public.categories
  set version = 50, created_by = '00000000-0000-0000-0000-00000000000b',
      updated_by = '00000000-0000-0000-0000-00000000000b', color = 'blue'
  where id = '00000000-0000-0000-0000-0000000000c1';
select results_eq(
  $$ select version, created_by::text, updated_by::text from public.categories
     where id = '00000000-0000-0000-0000-0000000000c1' $$,
  $$ values (3, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a') $$,
  'version, created_by and updated_by are set by the server');

-- Renaming to another category's name (any case) is still rejected.
insert into public.categories(workspace_id, name, position) values ((select maya_ws from fx), 'Work', 2048);
select throws_ok(
  $$ update public.categories set name = 'WORK' where id = '00000000-0000-0000-0000-0000000000c1' $$,
  '23505', null, 'renaming onto an existing name is rejected');
select lives_ok(
  $$ update public.categories set name = 'household' where id = '00000000-0000-0000-0000-0000000000c1' $$,
  'changing only the case of its own name is allowed');

reset role;
-- Activity: a rename is logged as such; other edits as "edited".
select results_eq(
  $$ select action from public.workspace_activity
     where entity_id = '00000000-0000-0000-0000-0000000000c1' order by id $$,
  $$ values ('category_created'), ('category_renamed'), ('category_edited'), ('category_renamed') $$,
  'renames and other edits are logged separately');

-- Another user's stale-or-not update never reaches Maya's row.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
update public.categories set name = 'Hacked' where id = '00000000-0000-0000-0000-0000000000c1';
reset role;
select is((select name from public.categories where id = '00000000-0000-0000-0000-0000000000c1'),
  'household', 'Maya''s category is unchanged by Sam');

select * from finish();
rollback;
