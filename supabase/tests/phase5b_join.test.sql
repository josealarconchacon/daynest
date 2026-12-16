-- Phase 5b (§6.6, §8.3.11, §10): joining through a share link, and losing access.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- Maya owns a workspace; Zoe owns another; Sam is registered; Gus is a guest (anonymous).
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'zoe@example.test',  '{"display_name":"Zoe Park"}',   'authenticated', 'authenticated');
insert into auth.users (id, is_anonymous, aud, role)
values ('00000000-0000-0000-0000-00000000000c', true, 'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws,
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000d') as zoe_ws;
create temp table toks(n int, tok text);
grant select on fx to authenticated, anon;
grant select, insert on toks to authenticated, anon;

-- A task in each workspace.
insert into public.tasks(id, workspace_id, title) values
  ('00000000-0000-0000-0000-0000000000f1', (select maya_ws from fx), 'Maya''s task'),
  ('00000000-0000-0000-0000-0000000000f2', (select zoe_ws from fx),  'Zoe''s task');

-- Maya turns sharing on.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into toks select 1, public.create_share_link((select maya_ws from fx));

-- ── Peek (no session needed) ────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select results_eq($$ select * from public.peek_share_link((select tok from toks where n = 1)) $$,
  $$ values ('Maya''s workspace'::text) $$, 'peeking at a valid link shows the workspace name');
select is_empty($$ select * from public.peek_share_link('not-a-real-token') $$,
  'peeking at an unknown link shows nothing');
select throws_ok($$ select public.join_workspace((select tok from toks where n = 1), 'Gus') $$,
  '42501', null, 'joining needs a session (anon cannot)');

-- ── Gus, a guest ────────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';

select is((select count(*)::int from public.tasks), 0, 'before joining, a guest sees no tasks');
select throws_ok($$ select public.join_workspace((select tok from toks where n = 1), '   ') $$,
  '22023', 'invalid_display_name', 'a blank name is rejected');
select throws_ok($$ select public.join_workspace((select tok from toks where n = 1), repeat('a', 31)) $$,
  '22023', 'invalid_display_name', 'a name over 30 characters is rejected');
select throws_ok($$ select public.join_workspace('not-a-real-token', 'Gus') $$,
  'P0002', 'link_invalid', 'an unknown link is rejected');

select is(public.join_workspace((select tok from toks where n = 1), '  Gus  '), (select maya_ws from fx),
  'joining returns the workspace id');
select is((select count(*)::int from public.tasks), 1, 'after joining, the guest sees the workspace''s tasks');
select lives_ok($$ insert into public.tasks(workspace_id, title) values ((select maya_ws from fx), 'From Gus') $$,
  'the guest can add tasks');
select is((select count(*)::int from public.tasks where id = '00000000-0000-0000-0000-0000000000f2'), 0,
  'the guest cannot read another workspace''s task, even by id');
select is(public.join_workspace((select tok from toks where n = 1), 'Gus'), (select maya_ws from fx),
  'opening the same link again is fine');

-- Owner-only things stay closed to a guest.
select throws_ok($$ select public.create_share_link((select maya_ws from fx)) $$,
  '42501', 'not_owner', 'a guest cannot replace the link');
select throws_ok($$ select public.get_share_link((select maya_ws from fx)) $$,
  '42501', 'not_owner', 'a guest cannot read the link');
select throws_ok($$ select public.revoke_share_link((select maya_ws from fx)) $$,
  '42501', 'not_owner', 'a guest cannot turn sharing off');
update public.workspaces set name = 'Hacked' where id = (select maya_ws from fx);
select throws_ok(
  $$ insert into public.workspace_members(workspace_id, user_id, role, kind, display_name)
     values ((select zoe_ws from fx), '00000000-0000-0000-0000-00000000000c', 'owner', 'guest', 'Gus') $$,
  '42501', null, 'a guest cannot add memberships directly');

-- ── Sam, a registered user ──────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is(public.join_workspace((select tok from toks where n = 1), 'Sam Reed'), (select maya_ws from fx),
  'a registered user joins the same way');
select is((select count(*)::int from public.tasks where workspace_id = (select maya_ws from fx)), 2,
  'and sees the shared tasks');

-- ── Maya opens her own link ─────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is(public.join_workspace((select tok from toks where n = 1), 'Maya'), (select maya_ws from fx),
  'the owner opening her own link just gets her workspace');

reset role;
select results_eq(
  $$ select user_id::text, role::text, kind::text, display_name from public.workspace_members
     where workspace_id = (select maya_ws from fx) order by joined_at, user_id $$,
  $$ values ('00000000-0000-0000-0000-00000000000a', 'owner',  'registered', 'Maya Lopez'),
            ('00000000-0000-0000-0000-00000000000b', 'editor', 'registered', 'Sam Reed'),
            ('00000000-0000-0000-0000-00000000000c', 'editor', 'guest',      'Gus') $$,
  'members: the owner, plus each joiner once as an editor (guest or registered), name trimmed');
select is((select display_name from public.guest_sessions where user_id = '00000000-0000-0000-0000-00000000000c'),
  'Gus', 'a guest gets a guest session with their name');
select is((select count(*)::int from public.guest_sessions), 1, 'registered users get no guest session');
select is((select name from public.workspaces where id = (select maya_ws from fx)), 'Maya''s workspace',
  'a guest cannot rename the workspace');

-- ── Maya replaces the link: everyone who joined through the old one is out ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into toks select 2, public.create_share_link((select maya_ws from fx));

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select is((select count(*)::int from public.tasks), 0, 'after the link is replaced, the guest sees nothing');
select throws_ok($$ insert into public.tasks(workspace_id, title) values ((select maya_ws from fx), 'Too late') $$,
  '42501', null, 'and cannot add tasks');
select throws_ok($$ select public.join_workspace((select tok from toks where n = 1), 'Gus') $$,
  'P0002', 'link_invalid', 'the old link no longer works');
select is_empty($$ select * from public.peek_share_link((select tok from toks where n = 1)) $$,
  'peeking at the old link shows nothing');
select is(public.join_workspace((select tok from toks where n = 2), 'Gus'), (select maya_ws from fx),
  'the new link lets the guest back in');
select is((select count(*)::int from public.tasks), 2, 'with access again');

-- ── Maya turns sharing off: guests and registered joiners lose access (D3) ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ begin perform public.revoke_share_link((select maya_ws from fx)); end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select is((select count(*)::int from public.tasks), 0, 'after sharing is turned off, the guest sees nothing');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.tasks where workspace_id = (select maya_ws from fx)), 0,
  'and neither does a registered user who joined by link');

-- ── Activity ────────────────────────────────────────────────────────────────
reset role;
select results_eq(
  $$ select actor_name, metadata->>'kind' from public.workspace_activity
     where action = 'member_joined' order by id $$,
  $$ values ('Gus', 'guest'), ('Sam Reed', 'registered'), ('Gus', 'guest') $$,
  'each join is logged; opening the same link again is not, but rejoining through a new link is');

select * from finish();
rollback;
