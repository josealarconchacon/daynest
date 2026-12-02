-- 0005_rls.sql  (Phase 1 — §6.5)
-- RLS itself was enabled in 0002 alongside each table. This migration adds the policies.
-- Anonymous guests use the `authenticated` role (is_anonymous in the JWT), so access is
-- always scoped by membership. The `anon` role (no session) gets no policies at all.

-- workspaces: members read; NO direct insert/update/delete (trigger + owner RPCs only)
create policy ws_select on public.workspaces for select to authenticated
  using (public.is_workspace_member(id));

-- profiles: own row only
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- members: co-members can read the member list; writes only via RPC
create policy members_select on public.workspace_members for select to authenticated
  using (public.is_workspace_member(workspace_id));

-- share links: owner reads metadata; writes only via RPC
create policy links_select_owner on public.workspace_share_links for select to authenticated
  using (public.is_workspace_owner(workspace_id));

-- guest_sessions: own row
create policy guest_select_own on public.guest_sessions for select to authenticated using (user_id = (select auth.uid()));

-- categories: full CRUD for members
create policy cat_select on public.categories for select to authenticated using (public.is_workspace_member(workspace_id));
create policy cat_insert on public.categories for insert to authenticated with check (public.is_workspace_member(workspace_id));
create policy cat_update on public.categories for update to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy cat_delete on public.categories for delete to authenticated using (public.is_workspace_member(workspace_id));

-- tasks: full CRUD for members
create policy task_select on public.tasks for select to authenticated using (public.is_workspace_member(workspace_id));
create policy task_insert on public.tasks for insert to authenticated with check (public.is_workspace_member(workspace_id));
create policy task_update on public.tasks for update to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy task_delete on public.tasks for delete to authenticated using (public.is_workspace_member(workspace_id));

-- activity: members read; written by triggers/RPCs only
create policy act_select on public.workspace_activity for select to authenticated
  using (public.is_workspace_member(workspace_id));

-- Realtime authorization (private channels)
create policy rt_receive on realtime.messages for select to authenticated
  using (
    realtime.topic() like 'workspace:%'
    and public.is_workspace_member(split_part(realtime.topic(), ':', 2)::uuid)
  );
create policy rt_presence on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and realtime.topic() like 'workspace:%'
    and public.is_workspace_member(split_part(realtime.topic(), ':', 2)::uuid)
  );
