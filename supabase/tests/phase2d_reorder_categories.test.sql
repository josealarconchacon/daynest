-- Phase 2d (§8.1, §8.3.8, D15): reordering categories = updating `position`.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'maya@example.test', '{"display_name":"Maya Lopez"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'sam@example.test',  '{"display_name":"Sam Reed"}',   'authenticated', 'authenticated');

create temp table fx as select
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-00000000000a') as maya_ws;
grant select on fx to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.categories(id, workspace_id, name, position) values
  ('00000000-0000-0000-0000-0000000000c1', (select maya_ws from fx), 'Home', 1024),
  ('00000000-0000-0000-0000-0000000000c2', (select maya_ws from fx), 'Work', 2048),
  ('00000000-0000-0000-0000-0000000000c3', (select maya_ws from fx), 'Gym',  3072);

-- Move Gym between Home and Work (the midpoint), based on the version Maya loaded.
update public.categories set position = 1536
  where id = '00000000-0000-0000-0000-0000000000c3' and version = 1;
select results_eq(
  $$ select name from public.categories where workspace_id = (select maya_ws from fx) order by position $$,
  $$ values ('Home'), ('Gym'), ('Work') $$,
  'the new order persists');
select is((select version from public.categories where id = '00000000-0000-0000-0000-0000000000c3'),
  2, 'a move bumps the version like any other edit');

-- A move based on a stale version changes nothing.
update public.categories set position = 9999
  where id = '00000000-0000-0000-0000-0000000000c3' and version = 1;
select is((select position from public.categories where id = '00000000-0000-0000-0000-0000000000c3'),
  1536::double precision, 'a stale move is ignored');

reset role;
select is((select count(*)::int from public.workspace_activity
           where entity_id = '00000000-0000-0000-0000-0000000000c3' and action <> 'category_created'),
  0, 'pure reorders are not logged in activity (D15)');

-- Someone outside the workspace cannot reorder it.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
update public.categories set position = -1 where id = '00000000-0000-0000-0000-0000000000c1';
reset role;
select is((select position from public.categories where id = '00000000-0000-0000-0000-0000000000c1'),
  1024::double precision, 'a non-member cannot move categories');

select * from finish();
rollback;
