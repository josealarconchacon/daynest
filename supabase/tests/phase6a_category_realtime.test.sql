-- Phase 6 (§5.5, rework): live updates on category:{id} channels for shared categories.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Maya owns a workspace (Home, Work); Sam joins Home; Zoe owns another workspace.
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'zoe@example.test',  '{"display_name":"Zoe Park"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws,
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000d') as zoe_ws;
create temp table toks(n int, tok text);
grant select on fx to authenticated, anon;
grant select, insert on toks to authenticated, anon;

insert into public.categories(id, workspace_id, name, position) values
  ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 1024),
  ('00000000-0000-0000-0000-0000000000c2', (select maya_ws from fx), 'Work', 2048);

-- ── Where a change is sent ───────────────────────────────────────────────────
select results_eq(
  $$ select topic, event from public.category_change_messages('INSERT', 'tasks',
       '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1"}', null) $$,
  $$ values ('category:00000000-0000-0000-0000-0000000000c1', 'INSERT') $$,
  'a new task goes to its category''s channel');
select is_empty(
  $$ select * from public.category_change_messages('INSERT', 'tasks', '{"id":"t1","category_id":null}', null) $$,
  'a task with no category goes to no category channel');
select results_eq(
  $$ select topic, event from public.category_change_messages('UPDATE', 'tasks',
       '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1","title":"New"}',
       '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1","title":"Old"}') $$,
  $$ values ('category:00000000-0000-0000-0000-0000000000c1', 'UPDATE') $$,
  'an edit inside a category is an UPDATE on its channel');
select results_eq(
  $$ select topic, event from public.category_change_messages('UPDATE', 'tasks',
       '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c2"}',
       '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1"}') order by event $$,
  $$ values ('category:00000000-0000-0000-0000-0000000000c1', 'DELETE'),
            ('category:00000000-0000-0000-0000-0000000000c2', 'INSERT') $$,
  'moving a task: DELETE on the old category, INSERT on the new one');
select is(
  (select payload->'record' from public.category_change_messages('UPDATE', 'tasks',
     '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c2"}',
     '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1"}') where event = 'DELETE'),
  'null'::jsonb, 'the old category is not told where the task went');
select results_eq(
  $$ select topic, event from public.category_change_messages('UPDATE', 'tasks',
       '{"id":"t1","category_id":null}',
       '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1"}') $$,
  $$ values ('category:00000000-0000-0000-0000-0000000000c1', 'DELETE') $$,
  'moving a task to No category: only a DELETE on the old category');
select results_eq(
  $$ select topic, event from public.category_change_messages('DELETE', 'tasks',
       null, '{"id":"t1","category_id":"00000000-0000-0000-0000-0000000000c1"}') $$,
  $$ values ('category:00000000-0000-0000-0000-0000000000c1', 'DELETE') $$,
  'a deleted task is a DELETE on its category''s channel');
select results_eq(
  $$ select topic, event from public.category_change_messages('UPDATE', 'categories',
       '{"id":"00000000-0000-0000-0000-0000000000c1","name":"House"}',
       '{"id":"00000000-0000-0000-0000-0000000000c1","name":"Home"}') $$,
  $$ values ('category:00000000-0000-0000-0000-0000000000c1', 'UPDATE') $$,
  'renaming a category goes to its own channel');
select is_empty(
  $$ select * from public.category_change_messages('INSERT', 'workspace_activity', '{"id":"a1"}', null) $$,
  'activity is not sent on category channels');

-- The trigger still runs for every change.
select lives_ok(
  $$ insert into public.tasks(id, workspace_id, category_id, title)
     values ('00000000-0000-0000-0000-0000000000f1', (select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', 'Laundry') $$,
  'adding a task broadcasts without error');
select lives_ok(
  $$ update public.tasks set category_id = '00000000-0000-0000-0000-0000000000c2'
     where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'moving a task broadcasts without error');
select lives_ok(
  $$ delete from public.tasks where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'deleting a task broadcasts without error');

-- The realtime policies use the new rule.
select ok((select qual like '%realtime_topic_allowed%' from pg_policies
           where schemaname = 'realtime' and tablename = 'messages' and policyname = 'rt_receive'),
  'receiving checks realtime_topic_allowed');
select ok((select with_check like '%realtime_topic_allowed%' and with_check like '%presence%' from pg_policies
           where schemaname = 'realtime' and tablename = 'messages' and policyname = 'rt_presence'),
  'sending presence checks realtime_topic_allowed');

-- Revoking or replacing a link tells open pages.
select ok(pg_get_functiondef('public.revoke_share_link(uuid)'::regprocedure) like '%access_revoked%',
  'revoking a link sends access_revoked');
select ok(pg_get_functiondef('public.create_share_link(uuid)'::regprocedure) like '%access_revoked%',
  'replacing a link sends access_revoked');

-- ── Who may listen ───────────────────────────────────────────────────────────
-- Maya shares Home.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into toks select 1, public.create_share_link('00000000-0000-0000-0000-0000000000c1');

select ok(public.realtime_topic_allowed('workspace:' || (select maya_ws from fx)),
  'the owner can listen to her workspace');
select ok(public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c1'),
  'and to a shared category of hers');
select ok(public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c2'),
  'and to one she has not shared');
select ok(not public.realtime_topic_allowed('workspace:' || (select zoe_ws from fx)),
  'but not to someone else''s workspace');

-- Malformed topics are refused, not errors.
select ok(not public.realtime_topic_allowed('category:not-a-uuid'), 'a malformed id is refused');
select ok(not public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c1:x'),
  'extra parts are refused');
select ok(not public.realtime_topic_allowed('other:00000000-0000-0000-0000-0000000000c1'),
  'an unknown kind is refused');
select ok(not public.realtime_topic_allowed(null), 'no topic is refused');

-- Sam joins Home.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin perform public.join_category((select tok from toks where n = 1)); end $$;
select ok(public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c1'),
  'a joiner can listen to the category shared with him');
select ok(not public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c2'),
  'but not to another category of that workspace');
select ok(not public.realtime_topic_allowed('workspace:' || (select maya_ws from fx)),
  'nor to the whole workspace (it carries every category)');

-- Zoe has nothing to do with Maya's workspace.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select ok(not public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c1'),
  'a stranger cannot listen to a shared category');

-- Maya turns sharing off: Sam can no longer listen.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ begin perform public.revoke_share_link('00000000-0000-0000-0000-0000000000c1'); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select ok(not public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c1'),
  'after revoking, the joiner can no longer listen');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select public.realtime_topic_allowed('category:00000000-0000-0000-0000-0000000000c1') $$,
  '42501', null, 'anon cannot call realtime_topic_allowed');

select * from finish();
rollback;
