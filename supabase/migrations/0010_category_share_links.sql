-- 0010_category_share_links.sql  (Phase 5 rework)
-- A share link now opens ONE category, not the whole workspace.
-- People who join can see, add, edit, complete and delete that category's tasks, and
-- nothing else: not the category itself (rename/delete), other categories, or the workspace.
-- Each category has its own link; replacing or revoking one doesn't touch the others.

-- ── 1. Old workspace-wide links stop working, and their joiners lose access ──
update public.workspace_share_links set revoked_at = now() where revoked_at is null;
delete from public.workspace_members where role = 'editor';

-- ── 2. A link belongs to one category (of the same workspace) ────────────────
alter table public.workspace_share_links add column category_id uuid;
alter table public.workspace_share_links
  add constraint share_links_category_fkey foreign key (category_id, workspace_id)
    references public.categories(id, workspace_id) on delete cascade,
  -- Only old, revoked rows may have no category.
  add constraint share_links_active_needs_category check (revoked_at is not null or category_id is not null);
drop index public.share_links_one_active_per_ws;
create unique index share_links_one_active_per_category
  on public.workspace_share_links(category_id) where revoked_at is null;

-- ── 3. Who joined which category, through which link ────────────────────────
create table public.category_members (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null,
  workspace_id  uuid not null,
  user_id       uuid not null references auth.users(id) on delete cascade,
  kind          public.member_kind not null,
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 30),
  share_link_id uuid references public.workspace_share_links(id) on delete set null,
  joined_at     timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  unique (category_id, user_id),
  foreign key (category_id, workspace_id)
    references public.categories(id, workspace_id) on delete cascade
);
create index category_members_user_idx on public.category_members(user_id);
create index category_members_link_idx on public.category_members(share_link_id);
alter table public.category_members enable row level security;

-- True when the caller joined this category through a link that still works.
create or replace function public.has_category_access(cat uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.category_members cm
    join public.workspace_share_links l on l.id = cm.share_link_id
    where cm.category_id = cat
      and cm.user_id = (select auth.uid())
      and l.revoked_at is null
  );
$$;
revoke execute on function public.has_category_access(uuid) from public, anon;
grant execute on function public.has_category_access(uuid) to authenticated;

-- Activity names a category joiner by the name they joined with.
create or replace function public.member_display_name(ws uuid, uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select display_name from public.workspace_members where workspace_id = ws and user_id = uid),
    (select display_name from public.category_members where workspace_id = ws and user_id = uid
     order by last_seen_at desc limit 1),
    'Someone');
$$;

-- ── 4. Access rules for joiners (added to the members' rules: either one allows) ──
-- The shared category: read only.
create policy cat_select_shared on public.categories for select to authenticated
  using (public.has_category_access(id));
-- Its tasks: full CRUD, but a task can't be created outside it or moved out of it.
create policy task_select_shared on public.tasks for select to authenticated
  using (category_id is not null and public.has_category_access(category_id));
create policy task_insert_shared on public.tasks for insert to authenticated
  with check (category_id is not null and public.has_category_access(category_id));
create policy task_update_shared on public.tasks for update to authenticated
  using (category_id is not null and public.has_category_access(category_id))
  with check (category_id is not null and public.has_category_access(category_id));
create policy task_delete_shared on public.tasks for delete to authenticated
  using (category_id is not null and public.has_category_access(category_id));
-- Joiners see their own memberships; the owner sees everyone who joined their categories.
create policy catmem_select on public.category_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_workspace_owner(workspace_id));

-- ── 5. Link functions now take a category ────────────────────────────────────
drop function public.create_share_link(uuid);
drop function public.get_share_link(uuid);
drop function public.revoke_share_link(uuid);
drop function public.peek_share_link(text);
drop function public.join_workspace(text, text);

-- Turns sharing on for a category, or replaces its link. Returns the token.
-- Not found and not yours give the same error: it never reveals other workspaces.
create or replace function public.create_share_link(p_category_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare c record; tok text; link_id uuid := gen_random_uuid(); sec_id uuid; replaced boolean;
begin
  select id, workspace_id, name into c from public.categories where id = p_category_id;
  if not found or not public.is_workspace_owner(c.workspace_id) then
    raise exception 'not_owner' using errcode = '42501';
  end if;

  -- People who joined through the current link lose access.
  update public.workspace_share_links set revoked_at = now()
  where category_id = c.id and revoked_at is null;
  replaced := found;

  -- 32 random bytes as base64url without padding: safe in a URL.
  tok := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  sec_id := vault.create_secret(tok, 'share_link_' || link_id::text);
  insert into public.workspace_share_links(id, workspace_id, category_id, token_hash, token_secret_id, created_by)
  values (link_id, c.workspace_id, c.id, extensions.digest(tok, 'sha256'), sec_id, auth.uid());

  insert into public.workspace_activity(workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title)
  values (c.workspace_id, auth.uid(), public.member_display_name(c.workspace_id, auth.uid()),
          case when replaced then 'link_regenerated' else 'link_enabled' end, 'share_link', link_id, c.name);
  return tok;
end $$;

-- The category's active token, for "Copy link". Null when its sharing is off.
create or replace function public.get_share_link(p_category_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; tok text;
begin
  select workspace_id into ws from public.categories where id = p_category_id;
  if ws is null or not public.is_workspace_owner(ws) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  select s.decrypted_secret into tok
  from public.workspace_share_links l
  join vault.decrypted_secrets s on s.id = l.token_secret_id
  where l.category_id = p_category_id and l.revoked_at is null;
  return tok;
end $$;

-- Turns a category's sharing off. Doing it again when already off changes and logs nothing.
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
end $$;

-- What /join/:token shows before asking for a name: the category and who shared it.
-- No row for a revoked or unknown link. Works without a session.
create or replace function public.peek_share_link(p_token text)
returns table(category_name text, owner_name text)
language sql stable security definer set search_path = '' as $$
  select c.name, coalesce(p.display_name, 'Someone')
  from public.workspace_share_links l
  join public.categories c on c.id = l.category_id
  join public.workspaces w on w.id = l.workspace_id
  left join public.profiles p on p.id = w.owner_id
  where l.token_hash = extensions.digest(p_token, 'sha256') and l.revoked_at is null;
$$;

-- Joins the link's category and returns its id. Guests and registered users alike.
create or replace function public.join_category(p_token text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  l record;
  cname text;
  uid uuid := auth.uid();
  dname text := btrim(coalesce(p_display_name, ''));
  is_anon boolean := coalesce((auth.jwt()->>'is_anonymous')::boolean, false);
  mkind public.member_kind := (case when is_anon then 'guest' else 'registered' end)::public.member_kind;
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
  if public.is_workspace_owner(l.workspace_id) then return l.category_id; end if;

  select share_link_id into prev_link from public.category_members
  where category_id = l.category_id and user_id = uid;
  was_member := found;

  -- Joining again (e.g. with a replaced link) moves the membership to this link.
  insert into public.category_members(category_id, workspace_id, user_id, kind, display_name, share_link_id)
  values (l.category_id, l.workspace_id, uid, mkind, dname, l.id)
  on conflict (category_id, user_id) do update
    set share_link_id = excluded.share_link_id, display_name = excluded.display_name, last_seen_at = now();

  if is_anon then
    insert into public.guest_sessions(user_id, display_name) values (uid, dname)
    on conflict (user_id) do update set display_name = excluded.display_name, last_seen_at = now();
  end if;

  -- Logged when someone gains access (first join, or back through a new link).
  if not was_member or prev_link is distinct from l.id then
    select name into cname from public.categories where id = l.category_id;
    insert into public.workspace_activity
      (workspace_id, actor_id, actor_name, action, entity_type, entity_id, entity_title, metadata)
    values (l.workspace_id, uid, dname, 'member_joined', 'member', uid, dname,
            jsonb_build_object('kind', mkind, 'category_id', l.category_id, 'category', cname));
  end if;
  return l.category_id;
end $$;

-- Signed-in users only; each function checks the caller itself.
revoke execute on function public.create_share_link(uuid), public.get_share_link(uuid),
  public.revoke_share_link(uuid), public.join_category(text, text), public.peek_share_link(text)
  from public, anon;
grant execute on function public.create_share_link(uuid), public.get_share_link(uuid),
  public.revoke_share_link(uuid), public.join_category(text, text) to authenticated;
-- Peeking needs no session: /join shows the invitation first.
grant execute on function public.peek_share_link(text) to anon, authenticated;
