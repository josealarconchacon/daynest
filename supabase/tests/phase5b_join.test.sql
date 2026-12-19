-- Phase 5 (§6.6, §8.3.11, §10, rework): joining a shared category with an account,
-- and what that allows inside the owner's workspace.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- Maya owns a workspace; Zoe owns another; Sam and Ann have accounts; Gus is anonymous.
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'zoe@example.test',  '{"display_name":"Zoe Park"}',   'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000e', 'ann@example.test',  '{"display_name":"Ann Lee"}',    'authenticated', 'authenticated');
insert into auth.users (id, is_anonymous, aud, role)
values ('00000000-0000-0000-0000-00000000000c', true, 'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws,
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000d') as zoe_ws;
create temp table toks(n int, tok text);
grant select on fx to authenticated, anon;
grant select, insert on toks to authenticated, anon;

-- Maya: Home (Laundry), Work (Report), and a task with no category. Zoe: one task.
insert into public.categories(id, workspace_id, name, position) values
  ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 1024),
  ('00000000-0000-0000-0000-0000000000c2', (select maya_ws from fx), 'Work', 2048);
insert into public.tasks(id, workspace_id, category_id, title) values
  ('00000000-0000-0000-0000-0000000000f1', (select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', 'Laundry'),
  ('00000000-0000-0000-0000-0000000000f2', (select maya_ws from fx), '00000000-0000-0000-0000-0000000000c2', 'Report'),
  ('00000000-0000-0000-0000-0000000000f3', (select maya_ws from fx), null, 'Call mom'),
  ('00000000-0000-0000-0000-0000000000f4', (select zoe_ws from fx), null, 'Zoe''s task');

-- Maya shares Home.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into toks select 1, public.create_share_link('00000000-0000-0000-0000-0000000000c1');

-- ── Peek (no session needed) ────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select results_eq($$ select * from public.peek_share_link((select tok from toks where n = 1)) $$,
  $$ values ('Home'::text, 'Maya Lopez'::text) $$, 'peeking shows the category and who shared it');
select is_empty($$ select * from public.peek_share_link('not-a-real-token') $$,
  'peeking at an unknown link shows nothing');
select throws_ok($$ select public.join_category((select tok from toks where n = 1)) $$,
  '42501', null, 'joining needs a session (anon cannot)');

-- ── Accounts only ───────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select throws_ok($$ select public.join_category((select tok from toks where n = 1)) $$,
  '42501', 'account_required', 'an anonymous (guest) session cannot join');

-- ── Sam joins Home ──────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.tasks), 0, 'before joining, Sam sees no tasks');
select is((select count(*)::int from public.workspaces), 1, 'and only his own workspace');
select throws_ok($$ select public.join_category('not-a-real-token') $$,
  'P0002', 'link_invalid', 'an unknown link is rejected');
select is(public.join_category((select tok from toks where n = 1)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'joining returns the category id');

-- Inside Maya's workspace: only the shared category and its tasks.
select results_eq($$ select title from public.tasks order by title $$, $$ values ('Laundry'::text) $$,
  'Sam sees only the shared category''s tasks');
select results_eq($$ select name from public.categories order by name $$, $$ values ('Home'::text) $$,
  'and only the shared category');
select is((select count(*)::int from public.workspaces where id = (select maya_ws from fx)), 1,
  'he can now see Maya''s workspace (to open it in the app)');
select is((select count(*)::int from public.tasks where id = '00000000-0000-0000-0000-0000000000f4'), 0,
  'but not another workspace''s task, even by id');

-- Editing tasks inside it.
select lives_ok(
  $$ insert into public.tasks(workspace_id, category_id, title)
     values ((select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', 'From Sam') $$,
  'he can add a task to the shared category');
select throws_ok(
  $$ insert into public.tasks(workspace_id, title) values ((select maya_ws from fx), 'No category') $$,
  '42501', null, 'but not one with no category in Maya''s workspace');
select throws_ok(
  $$ insert into public.tasks(workspace_id, category_id, title)
     values ((select maya_ws from fx), '00000000-0000-0000-0000-0000000000c2', 'In Work') $$,
  '42501', null, 'or one in another category');
select lives_ok($$ update public.tasks set status = 'completed' where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'he can complete a shared task');
select throws_ok(
  $$ update public.tasks set category_id = null where id = '00000000-0000-0000-0000-0000000000f1' $$,
  '42501', null, 'but cannot move it out of the shared category');
select lives_ok($$ delete from public.tasks where title = 'From Sam' $$, 'he can delete a shared task');

-- The category, the workspace and owner-only things stay closed.
update public.categories set name = 'Hacked' where id = '00000000-0000-0000-0000-0000000000c1';
update public.workspaces set name = 'Hacked' where id = (select maya_ws from fx);
select throws_ok(
  $$ insert into public.categories(workspace_id, name, position) values ((select maya_ws from fx), 'Mine', 1) $$,
  '42501', null, 'he cannot create categories in Maya''s workspace');
select throws_ok($$ select public.create_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', 'not_owner', 'he cannot replace the link');
select is(public.join_category((select tok from toks where n = 1)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'opening the same link again is fine');

-- ── Ann joins too; Maya opens her own link ──────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is(public.join_category((select tok from toks where n = 1)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'another account joins the same way');
select is((select count(*)::int from public.tasks where workspace_id = (select maya_ws from fx)), 1,
  'and also sees only the shared tasks');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is(public.join_category((select tok from toks where n = 1)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'the owner opening her own link changes nothing');

reset role;
select results_eq(
  $$ select user_id::text, kind::text, display_name from public.category_members order by user_id $$,
  $$ values ('00000000-0000-0000-0000-00000000000b', 'registered', 'Sam Reed'),
            ('00000000-0000-0000-0000-00000000000e', 'registered', 'Ann Lee') $$,
  'each joiner is recorded once, under their profile name; the owner is not');
select is((select name from public.categories where id = '00000000-0000-0000-0000-0000000000c1'), 'Home',
  'a joiner cannot rename the category');
select is((select name from public.workspaces where id = (select maya_ws from fx)), 'Maya''s workspace',
  'or the workspace');
select is((select actor_name from public.workspace_activity where action = 'task_created' and entity_title = 'From Sam'),
  'Sam Reed', 'activity names the joiner');
select is((select count(*)::int from public.guest_sessions), 0, 'no guest sessions are created');

-- ── Maya replaces Home's link: joiners through the old one are out ──────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into toks select 2, public.create_share_link('00000000-0000-0000-0000-0000000000c1');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.tasks), 0, 'after the link is replaced, Sam sees no shared tasks');
select is((select count(*)::int from public.workspaces where id = (select maya_ws from fx)), 0,
  'nor Maya''s workspace');
select throws_ok(
  $$ insert into public.tasks(workspace_id, category_id, title)
     values ((select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', 'Too late') $$,
  '42501', null, 'and cannot add tasks');
select throws_ok($$ select public.join_category((select tok from toks where n = 1)) $$,
  'P0002', 'link_invalid', 'the old link no longer works');
select is(public.join_category((select tok from toks where n = 2)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'the new link lets him back in');
select is((select count(*)::int from public.tasks), 1, 'with access again');

-- ── Maya shares Work and turns Home off ─────────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into toks select 3, public.create_share_link('00000000-0000-0000-0000-0000000000c2');
do $$ begin perform public.revoke_share_link('00000000-0000-0000-0000-0000000000c1'); end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.tasks), 0, 'with Home turned off, Sam sees nothing of Maya''s');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
do $$ begin perform public.join_category((select tok from toks where n = 3)); end $$;
select results_eq($$ select title from public.tasks order by title $$, $$ values ('Report'::text) $$,
  'Ann, joined to Work only now, sees just Work''s tasks');

-- ── Activity ────────────────────────────────────────────────────────────────
reset role;
select results_eq(
  $$ select actor_name, metadata->>'category' from public.workspace_activity
     where action = 'member_joined' order by id $$,
  $$ values ('Sam Reed', 'Home'), ('Ann Lee', 'Home'), ('Sam Reed', 'Home'), ('Ann Lee', 'Work') $$,
  'each join is logged with the category; reopening the same link is not');

select * from finish();
rollback;
