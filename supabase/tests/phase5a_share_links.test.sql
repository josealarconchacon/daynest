-- Phase 5a (§6.6, §8.3.10): the owner's share link — turn on, copy, replace, turn off.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws;
-- Tokens the RPCs return, kept to compare later. n: 1 = first link, 2 = replacement.
create temp table toks(n int, tok text);
grant select on fx to authenticated;
grant select, insert on toks to authenticated;

-- ── Not the owner ───────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select public.create_share_link((select maya_ws from fx)) $$,
  '42501', 'not_owner', 'another user cannot turn sharing on');
select throws_ok($$ select public.get_share_link((select maya_ws from fx)) $$,
  '42501', 'not_owner', 'another user cannot read the link');
select throws_ok($$ select public.revoke_share_link((select maya_ws from fx)) $$,
  '42501', 'not_owner', 'another user cannot turn sharing off');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select public.create_share_link((select maya_ws from fx)) $$,
  '42501', null, 'anon cannot call create_share_link');
select throws_ok($$ select public.get_share_link('00000000-0000-0000-0000-000000000000') $$,
  '42501', null, 'anon cannot call get_share_link');

-- ── Maya, the owner ─────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is(public.get_share_link((select maya_ws from fx)), null, 'no link until sharing is turned on');

insert into toks select 1, public.create_share_link((select maya_ws from fx));
select matches((select tok from toks where n = 1), '^[A-Za-z0-9_-]{43}$',
  'the token is 32 random bytes as 43 URL-safe characters');
select is(public.get_share_link((select maya_ws from fx)), (select tok from toks where n = 1),
  'the owner can copy the same link again');
select is((select count(*)::int from public.workspace_share_links), 1,
  'the owner can see her link''s details');
select throws_ok(
  $$ insert into public.workspace_share_links(workspace_id, token_hash) values ((select maya_ws from fx), '\x00') $$,
  '42501', null, 'links cannot be created directly, only through the function');

-- Replace the link.
insert into toks select 2, public.create_share_link((select maya_ws from fx));
select isnt((select tok from toks where n = 2), (select tok from toks where n = 1),
  'a replacement link has a new token');
select is(public.get_share_link((select maya_ws from fx)), (select tok from toks where n = 2),
  'copying gives the new link');

-- Sam sees no link details.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.workspace_share_links), 0,
  'another user cannot see the link''s details');

-- Turn sharing off, twice.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.revoke_share_link((select maya_ws from fx)) $$, 'the owner can turn sharing off');
select is(public.get_share_link((select maya_ws from fx)), null, 'with sharing off there is no link to copy');
select lives_ok($$ select public.revoke_share_link((select maya_ws from fx)) $$,
  'turning it off again is harmless');

-- ── What is stored ──────────────────────────────────────────────────────────
reset role;
select ok(
  (select token_hash from public.workspace_share_links
   where token_hash = extensions.digest((select tok from toks where n = 1), 'sha256')) is not null,
  'only the SHA-256 hash of the token is used for lookup');
select is((select revoked_at is not null from public.workspace_share_links
           where token_hash = extensions.digest((select tok from toks where n = 1), 'sha256')),
  true, 'replacing the link revoked the old one');
select is((select count(*)::int from public.workspace_share_links where revoked_at is null), 0,
  'after turning sharing off no link is active');
select results_eq(
  $$ select action, actor_name from public.workspace_activity
     where entity_type = 'share_link' order by id $$,
  $$ values ('link_enabled', 'Maya Lopez'), ('link_regenerated', 'Maya Lopez'), ('link_revoked', 'Maya Lopez') $$,
  'on, replaced and off are each logged once (the second "off" is not)');
select is((select count(*)::int from public.workspace_activity
           where entity_type = 'share_link' and actor_id = '00000000-0000-0000-0000-00000000000b'), 0,
  'Sam''s refused attempts leave no activity');

select * from finish();
rollback;
