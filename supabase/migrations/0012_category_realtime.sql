-- 0012_category_realtime.sql  (Phase 6)
-- Live updates for people who joined a shared category.
-- workspace:{id} carries every change in a workspace, so only members may listen to it.
-- Each category now also has its own channel, category:{id}, that carries only its
-- category and its tasks. Joiners listen there; the owner may too (for presence).

-- ── 1. Which category channels a change goes to ──────────────────────────────
-- Same payload shape as realtime.broadcast_changes. A task moved between categories
-- shows up as DELETE on the old channel and INSERT on the new one, so each side
-- only ever sees rows that belong to it.
create or replace function public.category_change_messages(op text, tbl text, new_row jsonb, old_row jsonb)
returns table(topic text, event text, payload jsonb)
language sql immutable set search_path = '' as $$
  with ids as (
    select
      case tbl when 'tasks' then new_row->>'category_id' when 'categories' then new_row->>'id' end as new_cat,
      case tbl when 'tasks' then old_row->>'category_id' when 'categories' then old_row->>'id' end as old_cat
  )
  -- Insert, delete, or an update that stays in the same category.
  select 'category:' || coalesce(new_cat, old_cat), op,
         jsonb_build_object('operation', op, 'table', tbl, 'schema', 'public',
                            'record', new_row, 'old_record', old_row)
  from ids
  where coalesce(new_cat, old_cat) is not null
    and (op <> 'UPDATE' or new_cat is not distinct from old_cat)
  union all
  -- Moved out: it leaves the old category.
  select 'category:' || old_cat, 'DELETE',
         jsonb_build_object('operation', 'DELETE', 'table', tbl, 'schema', 'public',
                            'record', null, 'old_record', old_row)
  from ids
  where op = 'UPDATE' and old_cat is not null and new_cat is distinct from old_cat
  union all
  -- Moved in: it arrives in the new category.
  select 'category:' || new_cat, 'INSERT',
         jsonb_build_object('operation', 'INSERT', 'table', tbl, 'schema', 'public',
                            'record', new_row, 'old_record', null)
  from ids
  where op = 'UPDATE' and new_cat is not null and new_cat is distinct from old_cat;
$$;
revoke execute on function public.category_change_messages(text, text, jsonb, jsonb) from public, anon, authenticated;

-- The broadcast trigger: workspace channel as before, plus the category channels.
create or replace function public.broadcast_workspace_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  perform realtime.broadcast_changes(
    'workspace:' || coalesce(new.workspace_id, old.workspace_id)::text,
    tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  if tg_table_name in ('tasks', 'categories') then
    for m in select * from public.category_change_messages(tg_op, tg_table_name, to_jsonb(new), to_jsonb(old)) loop
      perform realtime.send(m.payload, m.event, m.topic, true);
    end loop;
  end if;
  return null;
end $$;
revoke execute on function public.broadcast_workspace_change() from public, anon, authenticated;

-- ── 2. Who may listen (and send presence) on a channel ───────────────────────
-- workspace:{id} → members. category:{id} → its joiners (while their link works)
-- and the members of its workspace. Anything else, or a malformed id → no.
create or replace function public.realtime_topic_allowed(p_topic text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  kind text := split_part(coalesce(p_topic, ''), ':', 1);
  raw  text := split_part(coalesce(p_topic, ''), ':', 2);
  target uuid;
begin
  if p_topic is distinct from kind || ':' || raw
     or raw !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  target := raw::uuid;
  if kind = 'workspace' then
    return public.is_workspace_member(target);
  elsif kind = 'category' then
    return public.has_category_access(target)
      or exists (select 1 from public.categories c
                 where c.id = target and public.is_workspace_member(c.workspace_id));
  end if;
  return false;
end $$;
revoke execute on function public.realtime_topic_allowed(text) from public, anon;
grant execute on function public.realtime_topic_allowed(text) to authenticated;

drop policy rt_receive on realtime.messages;
drop policy rt_presence on realtime.messages;
create policy rt_receive on realtime.messages for select to authenticated
  using (public.realtime_topic_allowed((select realtime.topic())));
create policy rt_presence on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and public.realtime_topic_allowed((select realtime.topic()))
  );

-- ── 3. Tell open pages when a link stops working ─────────────────────────────
-- Same as 0010, plus an access_revoked message on the category's channel.
create or replace function public.create_share_link(p_category_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare c record; tok text; link_id uuid := gen_random_uuid(); sec_id uuid; replaced boolean;
begin
  select id, workspace_id, name into c from public.categories where id = p_category_id;
  if not found or not public.is_workspace_owner(c.workspace_id) then
    raise exception 'not_owner' using errcode = '42501';
  end if;

  update public.workspace_share_links set revoked_at = now()
  where category_id = c.id and revoked_at is null;
  replaced := found;

  tok := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  sec_id := vault.create_secret(tok, 'share_link_' || link_id::text);
  insert into public.workspace_share_links(id, workspace_id, category_id, token_hash, token_secret_id, created_by)
  values (link_id, c.workspace_id, c.id, extensions.digest(tok, 'sha256'), sec_id, auth.uid());

  insert into public.workspace_activity(workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title)
  values (c.workspace_id, auth.uid(), public.member_display_name(c.workspace_id, auth.uid()),
          case when replaced then 'link_regenerated' else 'link_enabled' end, 'share_link', link_id, c.name);

  -- People on the old link lost access.
  if replaced then
    perform realtime.send(jsonb_build_object('category_id', c.id), 'access_revoked', 'category:' || c.id, true);
  end if;
  return tok;
end $$;

create or replace function public.revoke_share_link(p_category_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select id, workspace_id, name into c from public.categories where id = p_category_id;
  if not found or not public.is_workspace_owner(c.workspace_id) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  update public.workspace_share_links set revoked_at = now()
  where category_id = c.id and revoked_at is null;
  if not found then return; end if;

  insert into public.workspace_activity(workspace_id, actor_id, actor_name, action, entity_type, entity_title)
  values (c.workspace_id, auth.uid(), public.member_display_name(c.workspace_id, auth.uid()),
          'link_revoked', 'share_link', c.name);

  perform realtime.send(jsonb_build_object('category_id', c.id), 'access_revoked', 'category:' || c.id, true);
end $$;
