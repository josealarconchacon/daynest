-- 0006_lock_trigger_functions.sql  (Phase 1 — Supabase security advisor lints 0028/0029)
-- Trigger functions are exposed under /rest/v1/rpc/* by default. Postgres refuses to run them
-- outside a trigger, but nothing should be able to call them directly. Revoking EXECUTE does
-- not stop the triggers: the privilege is only checked when a trigger is created.
-- (The guide's 0006_rpc.sql becomes 0007_rpc.sql in Phase 5.)
revoke execute on function
  public.handle_new_user(),
  public.set_row_meta(),
  public.touch_updated_at(),
  public.category_default_position(),
  public.log_activity(),
  public.broadcast_workspace_change()
from public, anon, authenticated;
