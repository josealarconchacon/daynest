-- Phase 2c (§6.6, §8.3.9): delete_category in both modes.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws;
grant select on fx to authenticated;

-- Maya's workspace: Home (2 tasks), Work (1 task), plus 1 task with no category.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.categories(id, workspace_id, name, position) values
  ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 1024),
  ('00000000-0000-0000-0000-0000000000c2', (select maya_ws from fx), 'Work', 2048);
insert into public.tasks(id, workspace_id, category_id, title) values
  ('00000000-0000-0000-0000-0000000000f1', (select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', 'Laundry'),
  ('00000000-0000-0000-0000-0000000000f2', (select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', 'Dishes'),
  ('00000000-0000-0000-0000-0000000000f3', (select maya_ws from fx), '00000000-0000-0000-0000-0000000000c2', 'Report'),
  ('00000000-0000-0000-0000-0000000000f4', (select maya_ws from fx), null,                                     'Call mom');

-- ── Not a member: same error as "doesn't exist" ─────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok(
  $$ select public.delete_category('00000000-0000-0000-0000-0000000000c1', 'unassign') $$,
  'P0002', 'not_found', 'a non-member cannot delete (and cannot tell the category exists)');

-- ── anon has no access at all ───────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$ select public.delete_category('00000000-0000-0000-0000-0000000000c1', 'unassign') $$,
  '42501', null, 'anon cannot call delete_category');

-- ── Maya ────────────────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok(
  $$ select public.delete_category('00000000-0000-0000-0000-0000000000c1', 'everything') $$,
  '22023', 'invalid_mode', 'an unknown mode is rejected');

-- Mode 1: keep the tasks
select is(public.delete_category('00000000-0000-0000-0000-0000000000c1', 'unassign'), 2,
  'unassign returns how many tasks were moved');
select is((select count(*)::int from public.categories where id = '00000000-0000-0000-0000-0000000000c1'), 0,
  'the category is gone');
select results_eq(
  $$ select id::text, category_id from public.tasks
     where id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2') order by title $$,
  $$ values ('00000000-0000-0000-0000-0000000000f2', null::uuid), ('00000000-0000-0000-0000-0000000000f1', null::uuid) $$,
  'its tasks are kept, now with no category');

-- Mode 2: delete the tasks too
select is(public.delete_category('00000000-0000-0000-0000-0000000000c2', 'delete_tasks'), 1,
  'delete_tasks returns how many tasks were deleted');
select is((select count(*)::int from public.tasks where id = '00000000-0000-0000-0000-0000000000f3'), 0,
  'the category''s tasks are deleted');
select is((select count(*)::int from public.tasks where id = '00000000-0000-0000-0000-0000000000f4'), 1,
  'tasks in other categories (or none) are untouched');

select throws_ok(
  $$ select public.delete_category('00000000-0000-0000-0000-0000000000c1', 'unassign') $$,
  'P0002', 'not_found', 'deleting an already-deleted category says not found');

reset role;
-- Activity: one summary entry per delete, no per-task noise.
select results_eq(
  $$ select entity_title, metadata->>'mode', (metadata->>'task_count')::int, actor_name
     from public.workspace_activity where action = 'category_deleted' order by id $$,
  $$ values ('Home', 'unassign', 2, 'Maya Lopez'), ('Work', 'delete_tasks', 1, 'Maya Lopez') $$,
  'each delete logs one entry with its mode and task count');
select is((select count(*)::int from public.workspace_activity where action in ('task_edited', 'task_deleted')), 0,
  'the bulk task changes are not logged one by one');
select is(current_setting('daynest.bulk', true), 'off',
  'the bulk flag is switched off again afterwards');

select * from finish();
rollback;
