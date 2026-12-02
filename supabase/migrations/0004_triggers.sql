-- 0004_triggers.sql  (Phase 1 — §6.4)

-- New registered user → profile + private (empty) workspace + owner membership
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare ws_id uuid; dname text;
begin
  if new.is_anonymous then return new; end if;
  dname := coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1));
  insert into public.workspaces(name, owner_id)
    values (left(split_part(dname, ' ', 1), 45) || '''s workspace', new.id) returning id into ws_id;
  insert into public.profiles(id, display_name, last_workspace_id) values (new.id, left(dname, 50), ws_id);
  insert into public.workspace_members(workspace_id, user_id, role, kind, display_name)
    values (ws_id, new.id, 'owner', 'registered', left(dname, 50));
  -- NOTE: intentionally no categories and no tasks are created (§11 rule 2).
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Audit fields, version bump, completion timestamp, immutable workspace_id
create or replace function public.set_row_meta()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.updated_by := auth.uid();
    new.created_at := now(); new.updated_at := now(); new.version := 1;
  else
    if new.workspace_id <> old.workspace_id then raise exception 'workspace_id is immutable'; end if;
    new.created_by := old.created_by; new.created_at := old.created_at;
    new.updated_by := auth.uid(); new.updated_at := now(); new.version := old.version + 1;
  end if;
  if tg_table_name = 'tasks' then
    if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed') then new.completed_at := now();
    elsif new.status <> 'completed' then new.completed_at := null;
    elsif tg_op = 'UPDATE' then new.completed_at := old.completed_at; end if;
    if new.due_date is null then new.due_time := null; end if;
  end if;
  return new;
end $$;
create trigger tasks_meta before insert or update on public.tasks
  for each row execute function public.set_row_meta();
create trigger categories_meta before insert or update on public.categories
  for each row execute function public.set_row_meta();

-- updated_at for workspaces and profiles
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger workspaces_touch before update on public.workspaces
  for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Category position default: append to end
create or replace function public.category_default_position()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.position is null then
    select coalesce(max(position), 0) + 1024 into new.position from public.categories where workspace_id = new.workspace_id;
  end if;
  return new;
end $$;
create trigger categories_position before insert on public.categories
  for each row execute function public.category_default_position();

-- Activity log (server-written, cannot be forged by clients)
create or replace function public.log_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; act text; etitle text; meta jsonb := '{}'::jsonb;
begin
  if coalesce(current_setting('daynest.bulk', true), '') = 'on' then return null; end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if tg_op = 'DELETE' and not exists (select 1 from public.workspaces where id = r.workspace_id) then return null; end if;

  if tg_table_name = 'tasks' then
    etitle := r.title;
    act := case tg_op when 'INSERT' then 'task_created' when 'DELETE' then 'task_deleted'
      else case when new.status = 'completed' and old.status <> 'completed' then 'task_completed'
                when old.status = 'completed' and new.status <> 'completed' then 'task_reopened'
                else 'task_edited' end end;
  else -- categories
    etitle := r.name;
    act := case tg_op when 'INSERT' then 'category_created' when 'DELETE' then 'category_deleted'
      else case when new.name <> old.name then 'category_renamed' else 'category_edited' end end;
    if act = 'category_renamed' then meta := jsonb_build_object('from', old.name); end if;
    -- pure reorder (only position changed) is not logged (§12 D15)
    if tg_op = 'UPDATE' and new.name = old.name and new.color = old.color
       and new.icon is not distinct from old.icon and new.description = old.description then return null; end if;
  end if;

  insert into public.workspace_activity(workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title, metadata)
  values (r.workspace_id, auth.uid(), public.member_display_name(r.workspace_id, auth.uid()), act,
          case when tg_table_name = 'tasks' then 'task' else 'category' end, r.id, etitle, meta);
  return null;
end $$;
create trigger tasks_activity after insert or update or delete on public.tasks
  for each row execute function public.log_activity();
create trigger categories_activity after insert or update or delete on public.categories
  for each row execute function public.log_activity();

-- Realtime broadcast to private channel workspace:{id}
create or replace function public.broadcast_workspace_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.broadcast_changes(
    'workspace:' || coalesce(new.workspace_id, old.workspace_id)::text,
    tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end $$;
create trigger tasks_broadcast after insert or update or delete on public.tasks
  for each row execute function public.broadcast_workspace_change();
create trigger categories_broadcast after insert or update or delete on public.categories
  for each row execute function public.broadcast_workspace_change();
create trigger activity_broadcast after insert on public.workspace_activity
  for each row execute function public.broadcast_workspace_change();
