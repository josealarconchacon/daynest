-- Phase 5 (§6.6, §8.3.10, rework): the owner's share links, one per category.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws;
-- Tokens the RPCs return. n: 1 = Home's first link, 2 = Home's replacement, 3 = Work's link.
create temp table toks(n int, tok text);
grant select on fx to authenticated;
grant select, insert on toks to authenticated;

insert into public.categories(id, workspace_id, name, position) values
  ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 1024),
  ('00000000-0000-0000-0000-0000000000c2', (select maya_ws from fx), 'Work', 2048);

-- ── Not the owner ───────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select public.create_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', 'not_owner', 'another user cannot share a category');
select throws_ok($$ select public.get_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', 'not_owner', 'another user cannot read its link');
select throws_ok($$ select public.revoke_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', 'not_owner', 'another user cannot turn its link off');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select public.create_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', null, 'anon cannot call create_share_link');
select throws_ok($$ select public.get_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', null, 'anon cannot call get_share_link');

-- ── Maya, the owner ─────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is(public.get_share_link('00000000-0000-0000-0000-0000000000c1'), null,
  'a category has no link until it is shared');

insert into toks select 1, public.create_share_link('00000000-0000-0000-0000-0000000000c1');
select matches((select tok from toks where n = 1), '^[A-Za-z0-9_-]{43}$',
  'the token is 32 random bytes as 43 URL-safe characters');
select is(public.get_share_link('00000000-0000-0000-0000-0000000000c1'), (select tok from toks where n = 1),
  'the owner can copy the same link again');
select is(public.get_share_link('00000000-0000-0000-0000-0000000000c2'), null,
  'sharing one category does not share the others');

insert into toks select 3, public.create_share_link('00000000-0000-0000-0000-0000000000c2');
select is((select count(*)::int from public.workspace_share_links where revoked_at is null), 2,
  'each category can have its own link at the same time');
select throws_ok(
  $$ insert into public.workspace_share_links(workspace_id, category_id, token_hash)
     values ((select maya_ws from fx), '00000000-0000-0000-0000-0000000000c1', '\x00') $$,
  '42501', null, 'links cannot be created directly, only through the function');

-- Replace Home's link.
insert into toks select 2, public.create_share_link('00000000-0000-0000-0000-0000000000c1');
select isnt((select tok from toks where n = 2), (select tok from toks where n = 1),
  'a replacement link has a new token');
select is(public.get_share_link('00000000-0000-0000-0000-0000000000c1'), (select tok from toks where n = 2),
  'copying gives the new link');
select is(public.get_share_link('00000000-0000-0000-0000-0000000000c2'), (select tok from toks where n = 3),
  'replacing one category''s link leaves the others alone');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.workspace_share_links), 0,
  'another user cannot see link details');

-- Turn Home's sharing off, twice.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.revoke_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  'the owner can turn a category''s sharing off');
select is(public.get_share_link('00000000-0000-0000-0000-0000000000c1'), null,
  'with sharing off there is no link to copy');
select lives_ok($$ select public.revoke_share_link('00000000-0000-0000-0000-0000000000c1') $$,
  'turning it off again is harmless');

-- ── What is stored ──────────────────────────────────────────────────────────
reset role;
select is((select revoked_at is not null from public.workspace_share_links
           where token_hash = extensions.digest((select tok from toks where n = 1), 'sha256')),
  true, 'lookups use the token''s SHA-256 hash; the replaced link is revoked');
select is((select count(*)::int from public.workspace_share_links
           where category_id = '00000000-0000-0000-0000-0000000000c2' and revoked_at is null), 1,
  'Work is still shared');
select results_eq(
  $$ select action, entity_title from public.workspace_activity
     where entity_type = 'share_link' order by id $$,
  $$ values ('link_enabled', 'Home'), ('link_enabled', 'Work'), ('link_regenerated', 'Home'), ('link_revoked', 'Home') $$,
  'each change is logged once with the category''s name (the second "off" is not)');

delete from public.categories where id = '00000000-0000-0000-0000-0000000000c2';
select is((select count(*)::int from public.workspace_share_links
           where category_id = '00000000-0000-0000-0000-0000000000c2'), 0,
  'deleting a category deletes its links');

select * from finish();
rollback;
