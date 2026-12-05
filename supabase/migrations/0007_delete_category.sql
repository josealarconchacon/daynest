-- 0007_delete_category.sql  (Phase 2c — §6.6, §8.3.9)
-- Deleting a category touches the category AND its tasks, so it runs as one function call:
-- one transaction (all or nothing), one membership check, one activity entry.
-- (The sharing RPCs from the guide's 0006_rpc.sql land later, in Phase 5.)

create or replace function public.delete_category(p_category_id uuid, p_mode text)
returns int language plpgsql security definer set search_path = '' as $$
declare c record; n int;
begin
  select * into c from public.categories where id = p_category_id;
  -- Same error whether it doesn't exist or isn't yours: never reveal other workspaces' data.
  if not found or not public.is_workspace_member(c.workspace_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_mode not in ('unassign', 'delete_tasks') then
    raise exception 'invalid_mode' using errcode = '22023';
  end if;

  select count(*) into n from public.tasks where category_id = c.id;

  -- Suppress per-row activity for the bulk task changes; one summary entry is written below.
  -- `true` = transaction-local, so the flag can never leak into another request.
  perform set_config('daynest.bulk', 'on', true);
  if p_mode = 'delete_tasks' then
    delete from public.tasks where category_id = c.id;
  else
    update public.tasks set category_id = null where category_id = c.id;
  end if;
  delete from public.categories where id = c.id;
  perform set_config('daynest.bulk', 'off', true);

  insert into public.workspace_activity
    (workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title, metadata)
  values
    (c.workspace_id, auth.uid(), public.member_display_name(c.workspace_id, auth.uid()),
     'category_deleted', 'category', c.id, c.name,
     jsonb_build_object('mode', p_mode, 'task_count', n));
  return n;
end $$;

-- Signed-in users (registered or guest) only; the function checks membership itself.
revoke execute on function public.delete_category(uuid, text) from public, anon;
grant execute on function public.delete_category(uuid, text) to authenticated;
