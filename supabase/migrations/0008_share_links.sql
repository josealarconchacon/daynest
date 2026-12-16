-- The owner turns the share link on, copies it again later, replaces it, or turns it off.
-- The token is 32 random bytes (D4). Lookups use only its SHA-256 hash; the readable token
-- is kept encrypted in Vault so the owner can copy the link again.
-- The "access_revoked" broadcast from the guide is added with realtime in Phase 6.

-- Turns sharing on, or replaces the link (the old one stops working at once). Returns the token.
create or replace function public.create_share_link(p_workspace_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare tok text; link_id uuid := gen_random_uuid(); sec_id uuid; replaced boolean;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'not_owner' using errcode = '42501';
  end if;

  -- Revoke the current link, if any. Members who joined through it lose access (D2).
  update public.workspace_share_links set revoked_at = now()
  where workspace_id = p_workspace_id and revoked_at is null;
  replaced := found;

  -- base64url without padding: safe in a URL.
  tok := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  sec_id := vault.create_secret(tok, 'share_link_' || link_id::text);
  insert into public.workspace_share_links(id, workspace_id, token_hash, token_secret_id, created_by)
  values (link_id, p_workspace_id, extensions.digest(tok, 'sha256'), sec_id, auth.uid());

  insert into public.workspace_activity(workspace_id, actor_id, actor_name, action, entity_type, entity_id)
  values (p_workspace_id, auth.uid(), public.member_display_name(p_workspace_id, auth.uid()),
          case when replaced then 'link_regenerated' else 'link_enabled' end, 'share_link', link_id);
  return tok;
end $$;

-- The active link's token, for "Copy link". Null when sharing is off.
create or replace function public.get_share_link(p_workspace_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare tok text;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  select s.decrypted_secret into tok
  from public.workspace_share_links l
  join vault.decrypted_secrets s on s.id = l.token_secret_id
  where l.workspace_id = p_workspace_id and l.revoked_at is null;
  return tok;
end $$;

-- Turns sharing off. Doing it again when already off changes and logs nothing.
create or replace function public.revoke_share_link(p_workspace_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  update public.workspace_share_links set revoked_at = now()
  where workspace_id = p_workspace_id and revoked_at is null;
  if not found then return; end if;

  insert into public.workspace_activity(workspace_id, actor_id, actor_name, action, entity_type)
  values (p_workspace_id, auth.uid(), public.member_display_name(p_workspace_id, auth.uid()),
          'link_revoked', 'share_link');
end $$;

-- Signed-in users only; each function checks ownership itself.
revoke execute on function public.create_share_link(uuid), public.get_share_link(uuid),
  public.revoke_share_link(uuid) from public, anon;
grant execute on function public.create_share_link(uuid), public.get_share_link(uuid),
  public.revoke_share_link(uuid) to authenticated;
