-- 0003_helpers.sql  (Phase 1 — §6.3)
create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.workspace_members m
    left join public.workspace_share_links l on l.id = m.share_link_id
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and (m.role = 'owner' or (l.id is not null and l.revoked_at is null))
  );
$$;

create or replace function public.is_workspace_owner(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = ws and w.owner_id = (select auth.uid()));
$$;

create or replace function public.member_display_name(ws uuid, uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select display_name from public.workspace_members where workspace_id = ws and user_id = uid), 'Someone');
$$;

-- Functions are executable by PUBLIC by default, and `anon` inherits PUBLIC, so revoking
-- from `anon` alone is not enough: revoke from PUBLIC too, then grant only what is needed.
revoke execute on function public.is_workspace_member(uuid), public.is_workspace_owner(uuid),
  public.member_display_name(uuid, uuid) from public, anon;
-- RLS policies (evaluated as the signed-in user) call these two.
grant execute on function public.is_workspace_member(uuid), public.is_workspace_owner(uuid) to authenticated;
-- member_display_name is only called from other SECURITY DEFINER functions (which run as the
-- owner), so clients get no direct access: it would otherwise reveal member names of any workspace.
revoke execute on function public.member_display_name(uuid, uuid) from authenticated;
