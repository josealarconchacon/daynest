-- 0001_types.sql  (Phase 0 — §6.1)
-- Later phases add 0002_tables … 0006_rpc. RLS must be enabled in the same
-- migration that creates each table. NEVER seed categories or tasks (§11 rule 2).
create extension if not exists pgcrypto with schema extensions;

create type public.member_role   as enum ('owner', 'editor');
create type public.member_kind   as enum ('registered', 'guest');
create type public.task_priority as enum ('low', 'medium', 'high');
create type public.task_status   as enum ('pending', 'in_progress', 'completed');
