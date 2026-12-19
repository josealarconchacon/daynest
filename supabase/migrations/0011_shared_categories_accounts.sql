-- 0011_shared_categories_accounts.sql  (Phase 5 rework, part 2)
-- Joining a shared category needs an account (no guests), and joiners use the whole app
-- inside the owner's workspace, where they only see the categories shared with them.

-- ── 1. Accounts only: join_category takes no name; it uses the profile's ────
drop function public.join_category(text, text);

-- Profiles allow 50 characters, so the joined name does too.
alter table public.category_members drop constraint category_members_display_name_check;
alter table public.category_members
  add constraint category_members_display_name_check check (char_length(btrim(display_name)) between 1 and 50);

-- Joins the link's category with the caller's account and returns the category id.
create or replace function public.join_category(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  l record;
  cname text;
  uid uuid := auth.uid();
  dname text;
  prev_link uuid;
  was_member boolean;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'account_required' using errcode = '42501';
  end if;

  select * into l from public.workspace_share_links
  where token_hash = extensions.digest(p_token, 'sha256') and revoked_at is null;
  if not found then raise exception 'link_invalid' using errcode = 'P0002'; end if;

  -- The owner opening their own link: nothing to do.
  if public.is_workspace_owner(l.workspace_id) then return l.category_id; end if;

  select coalesce(nullif(btrim(display_name), ''), 'Someone') into dname
  from public.profiles where id = uid;
  dname := coalesce(dname, 'Someone');

  select share_link_id into prev_link from public.category_members
  where category_id = l.category_id and user_id = uid;
  was_member := found;

  -- Joining again (e.g. with a replaced link) moves the membership to this link.
  insert into public.category_members(category_id, workspace_id, user_id, kind, display_name, share_link_id)
  values (l.category_id, l.workspace_id, uid, 'registered', dname, l.id)
  on conflict (category_id, user_id) do update
    set share_link_id = excluded.share_link_id, display_name = excluded.display_name, last_seen_at = now();

  -- Logged when someone gains access (first join, or back through a new link).
  if not was_member or prev_link is distinct from l.id then
    select name into cname from public.categories where id = l.category_id;
    insert into public.workspace_activity
      (workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title, metadata)
    values (l.workspace_id, uid, dname, 'member_joined', 'member', uid, dname,
            jsonb_build_object('category_id', l.category_id, 'category', cname));
  end if;
  return l.category_id;
end $$;

revoke execute on function public.join_category(text) from public, anon;
grant execute on function public.join_category(text) to authenticated;

-- ── 2. Joiners can see the owner's workspace (its name), while a link works ──
create or replace function public.has_shared_access(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.category_members cm
    join public.workspace_share_links l on l.id = cm.share_link_id
    where cm.workspace_id = ws
      and cm.user_id = (select auth.uid())
      and l.revoked_at is null
  );
$$;
revoke execute on function public.has_shared_access(uuid) from public, anon;
grant execute on function public.has_shared_access(uuid) to authenticated;

create policy ws_select_shared on public.workspaces for select to authenticated
  using (public.has_shared_access(id));
