-- 0009_join_workspace.sql  (Phase 5b — §6.6, §8.3.11)
-- Opening a share link: peek at it (before asking for a name), then join.

-- The workspace's name for an active link; no row for a revoked or unknown one.
-- Callable without a session: /join/:token shows "You're invited to {name}" first.
-- It reveals nothing else, and a token is 256 random bits, so it can't be guessed.
create or replace function public.peek_share_link(p_token text)
returns table(workspace_name text) language sql stable security definer set search_path = '' as $$
  select w.name
  from public.workspace_share_links l
  join public.workspaces w on w.id = l.workspace_id
  where l.token_hash = extensions.digest(p_token, 'sha256') and l.revoked_at is null;
$$;

-- Joins the link's workspace as an editor and returns its id.
-- Guests (anonymous users) and registered users both join this way (D1).
create or replace function public.join_workspace(p_token text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  l record;
  uid uuid := auth.uid();
  dname text := btrim(coalesce(p_display_name, ''));
  is_anon boolean := coalesce((auth.jwt()->>'is_anonymous')::boolean, false);
  prev_link uuid;
  was_member boolean;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if char_length(dname) not between 1 and 30 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;

  select * into l from public.workspace_share_links
  where token_hash = extensions.digest(p_token, 'sha256') and revoked_at is null;
  if not found then raise exception 'link_invalid' using errcode = 'P0002'; end if;

  -- The owner opening their own link: nothing to do.
  if exists (select 1 from public.workspaces where id = l.workspace_id and owner_id = uid) then
    return l.workspace_id;
  end if;

  select share_link_id into prev_link from public.workspace_members
  where workspace_id = l.workspace_id and user_id = uid;
  was_member := found;

  -- Joining again (e.g. with a replaced link) moves the membership to this link.
  insert into public.workspace_members(workspace_id, user_id, role, kind, display_name, share_link_id)
  values (l.workspace_id, uid, 'editor',
          (case when is_anon then 'guest' else 'registered' end)::public.member_kind, dname, l.id)
  on conflict (workspace_id, user_id) do update
    set share_link_id = excluded.share_link_id, display_name = excluded.display_name, last_seen_at = now();

  if is_anon then
    insert into public.guest_sessions(user_id, display_name) values (uid, dname)
    on conflict (user_id) do update set display_name = excluded.display_name, last_seen_at = now();
  end if;

  -- Logged when someone gains access: first join, or back in through a new link.
  -- Opening the same link again is not logged.
  if not was_member or prev_link is distinct from l.id then
    insert into public.workspace_activity
      (workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title, metadata)
    values (l.workspace_id, uid, dname, 'member_joined', 'member', uid, dname,
            jsonb_build_object('kind', case when is_anon then 'guest' else 'registered' end));
  end if;
  return l.workspace_id;
end $$;

revoke execute on function public.peek_share_link(text), public.join_workspace(text, text) from public;
grant execute on function public.peek_share_link(text) to anon, authenticated;
-- Joining needs a session: guests sign in anonymously first.
revoke execute on function public.join_workspace(text, text) from anon;
grant execute on function public.join_workspace(text, text) to authenticated;
