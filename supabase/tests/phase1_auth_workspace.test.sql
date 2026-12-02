-- Phase 1 acceptance (§9, §10): sign-up creates exactly one EMPTY workspace, and RLS
-- keeps every user (and anonymous visitors) out of workspaces they don't belong to.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- Fixtures (test-only; never in seeds or migrations — §11 rule 2)
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{}',                             'authenticated', 'authenticated');
insert into auth.users (id, is_anonymous, aud, role)
values ('00000000-0000-0000-0000-00000000000c', true, 'authenticated', 'authenticated');

-- ── handle_new_user ─────────────────────────────────────────────────────────
select is((select count(*)::int from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a'),
  1, 'sign-up creates exactly one workspace');
select is((select name from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a'),
  'Maya''s workspace', 'workspace is named after the first name');
select is((select name from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000b'),
  'sam''s workspace', 'without a display name, the email local part is used');
select is((select count(*)::int from public.categories c join public.workspaces w on w.id = c.workspace_id
           where w.owner_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'new workspace has ZERO categories');
select is((select count(*)::int from public.tasks t join public.workspaces w on w.id = t.workspace_id
           where w.owner_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'new workspace has ZERO tasks');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Maya Lopez', 'profile stores the display name');
select ok((select last_workspace_id = w.id from public.profiles p join public.workspaces w on w.owner_id = p.id
           where p.id = '00000000-0000-0000-0000-00000000000a'),
  'profile.last_workspace_id points at the new workspace');
select results_eq(
  $$ select role::text, kind::text from public.workspace_members where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('owner', 'registered') $$,
  'owner membership is created');
select is((select count(*)::int from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000c'),
  0, 'anonymous (guest) users get no workspace');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  0, 'anonymous (guest) users get no profile');

-- Capture ids while still privileged, so later checks don't depend on what RLS lets a user see.
create temp table fx as
  select (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000b') as sam_ws;
grant select on fx to authenticated, anon;

-- ── Maya, signed in ─────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is((select count(*)::int from public.workspaces), 1, 'Maya sees only her own workspace');
select is((select count(*)::int from public.workspace_members), 1, 'Maya sees only her own workspace''s members');
select is((select count(*)::int from public.profiles), 1, 'Maya sees only her own profile');
select throws_ok(
  $$ insert into public.workspaces(name, owner_id) values ('Sneaky', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'clients cannot insert workspaces directly');
select throws_ok(
  $$ insert into public.workspace_members(workspace_id, user_id, role, kind, display_name)
     values ((select sam_ws from fx), '00000000-0000-0000-0000-00000000000a', 'owner', 'registered', 'x') $$,
  '42501', null, 'clients cannot insert memberships directly');
update public.workspaces set name = 'Renamed directly';
select is((select count(*)::int from public.workspaces where name = 'Renamed directly'), 0,
  'direct workspace updates are ignored (rename goes through an owner RPC)');
update public.profiles set display_name = 'Maya L';
select is((select display_name from public.profiles), 'Maya L', 'Maya can update her own profile');
select throws_ok(
  $$ select public.member_display_name(
       (select id from public.workspaces limit 1), '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'member_display_name is not callable by clients');

-- ── Sam, signed in: cannot see Maya's data ──────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'Sam cannot read Maya''s workspace');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  0, 'Sam cannot read Maya''s profile');
update public.profiles set display_name = 'hijacked' where id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Maya L', 'Sam cannot update Maya''s profile');

-- ── Anonymous guest without membership ──────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select is((select count(*)::int from public.workspaces), 0, 'a guest with no membership sees no workspaces');

-- ── anon role (no session at all) ───────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from public.workspaces), 0, 'anon reads no workspaces');
select is((select count(*)::int from public.profiles), 0, 'anon reads no profiles');

select * from finish();
rollback;
