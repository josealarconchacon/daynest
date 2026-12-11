-- Phase 3 (§8.3, §12): tasks — who can touch them, and what the server sets for you.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws,
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000b') as sam_ws;
grant select on fx to authenticated;

-- ── Maya creates tasks ──────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

-- The client tries to set the audit fields itself; the server overwrites them.
insert into public.tasks(id, workspace_id, title, created_by, version, status, due_time) values
  ('00000000-0000-0000-0000-0000000000f1', (select maya_ws from fx), 'Laundry',
   '00000000-0000-0000-0000-00000000000b', 99, 'pending', '09:00');

select results_eq(
  $$ select created_by::text, updated_by::text, version, priority::text, due_time
     from public.tasks where id = '00000000-0000-0000-0000-0000000000f1' $$,
  $$ values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 1, 'medium', null::time) $$,
  'the server sets the audit fields and version 1; a time with no due date is dropped');

select throws_ok(
  $$ insert into public.tasks(workspace_id, title) values ((select maya_ws from fx), '   ') $$,
  '23514', null, 'a blank title is rejected');
select throws_ok(
  $$ insert into public.tasks(workspace_id, title) values ((select maya_ws from fx), repeat('a', 201)) $$,
  '23514', null, 'a title over 200 characters is rejected');

-- ── Editing ─────────────────────────────────────────────────────────────────
update public.tasks set title = 'Laundry (darks)' where id = '00000000-0000-0000-0000-0000000000f1';
select is((select version from public.tasks where id = '00000000-0000-0000-0000-0000000000f1'), 2,
  'each update bumps the version');

-- A save based on an old version changes nothing (the app's conflict check).
update public.tasks set title = 'Stale edit'
  where id = '00000000-0000-0000-0000-0000000000f1' and version = 1;
select is((select title from public.tasks where id = '00000000-0000-0000-0000-0000000000f1'), 'Laundry (darks)',
  'an update with an old version matches no row');

select throws_ok(
  $$ update public.tasks set workspace_id = (select sam_ws from fx) where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'P0001', 'workspace_id is immutable', 'a task cannot move to another workspace');

-- ── Complete and reopen ─────────────────────────────────────────────────────
update public.tasks set status = 'completed' where id = '00000000-0000-0000-0000-0000000000f1';
select ok((select completed_at from public.tasks where id = '00000000-0000-0000-0000-0000000000f1') is not null,
  'completing sets completed_at');

update public.tasks set status = 'pending', completed_at = now() where id = '00000000-0000-0000-0000-0000000000f1';
select is((select completed_at from public.tasks where id = '00000000-0000-0000-0000-0000000000f1'), null,
  'reopening clears completed_at, even if the client sends one');

insert into public.tasks(id, workspace_id, title, status) values
  ('00000000-0000-0000-0000-0000000000f2', (select maya_ws from fx), 'Dishes', 'completed');
select ok((select completed_at from public.tasks where id = '00000000-0000-0000-0000-0000000000f2') is not null,
  'a task created as completed gets completed_at');

-- ── Categories must be from the same workspace ──────────────────────────────
insert into public.categories(id, workspace_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home');
select lives_ok(
  $$ update public.tasks set category_id = '00000000-0000-0000-0000-0000000000c1'
     where id = '00000000-0000-0000-0000-0000000000f2' $$,
  'a task can use a category from its own workspace');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.categories(id, workspace_id, name) values
  ('00000000-0000-0000-0000-0000000000c2', (select sam_ws from fx), 'Sam''s');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok(
  $$ insert into public.tasks(workspace_id, category_id, title)
     values ((select maya_ws from fx), '00000000-0000-0000-0000-0000000000c2', 'Sneaky') $$,
  '23503', null, 'a category from another workspace is rejected');

-- ── Sam (another user) cannot touch Maya's tasks ────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is((select count(*)::int from public.tasks), 0, 'Sam cannot see Maya''s tasks');
select is((select count(*)::int from public.tasks where id = '00000000-0000-0000-0000-0000000000f1'), 0,
  'not even by id');
select throws_ok(
  $$ insert into public.tasks(workspace_id, title) values ((select maya_ws from fx), 'Sneaky') $$,
  '42501', null, 'Sam cannot create tasks in Maya''s workspace');
update public.tasks set title = 'Hacked' where id = '00000000-0000-0000-0000-0000000000f1';
delete from public.tasks where id = '00000000-0000-0000-0000-0000000000f2';

reset role;
select is((select title from public.tasks where id = '00000000-0000-0000-0000-0000000000f1'), 'Laundry (darks)',
  'Sam cannot edit Maya''s task');
select is((select count(*)::int from public.tasks where id = '00000000-0000-0000-0000-0000000000f2'), 1,
  'Sam cannot delete Maya''s task');

-- ── anon (no session) ───────────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from public.tasks), 0, 'anon reads no tasks');

-- ── Maya deletes ────────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
delete from public.tasks where id = '00000000-0000-0000-0000-0000000000f2';
select is((select count(*)::int from public.tasks), 1, 'Maya can delete her own task');

-- ── Activity: one entry per change, named after the actor ───────────────────
reset role;
select results_eq(
  $$ select action, actor_name, entity_title from public.workspace_activity
     where entity_id = '00000000-0000-0000-0000-0000000000f1' order by id $$,
  $$ values ('task_created',   'Maya Lopez', 'Laundry'),
            ('task_edited',    'Maya Lopez', 'Laundry (darks)'),
            ('task_completed', 'Maya Lopez', 'Laundry (darks)'),
            ('task_reopened',  'Maya Lopez', 'Laundry (darks)') $$,
  'create, edit, complete and reopen are each logged once');
select results_eq(
  $$ select action from public.workspace_activity
     where entity_id = '00000000-0000-0000-0000-0000000000f2' order by id $$,
  $$ values ('task_created'), ('task_edited'), ('task_deleted') $$,
  'moving a task to a category is an edit; deleting it is logged too');
select is((select count(*)::int from public.workspace_activity where actor_name <> 'Maya Lopez'
           and entity_type = 'task'), 0,
  'Sam''s blocked attempts leave no activity');

select * from finish();
rollback;
