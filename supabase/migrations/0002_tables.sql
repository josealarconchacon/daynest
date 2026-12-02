-- 0002_tables.sql  (Phase 1 — §6.2)
-- §11 rule 3: RLS is enabled in the same migration that creates each table.
-- With RLS on and no policies yet, every table is deny-all until 0005 adds policies.
-- NEVER seed categories or tasks (§11 rule 2).

create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index workspaces_owner_idx on public.workspaces(owner_id);
alter table public.workspaces enable row level security;

create table public.profiles (               -- registered users only
  id                 uuid primary key references auth.users(id) on delete cascade,
  display_name       text not null check (char_length(btrim(display_name)) between 1 and 50),
  last_workspace_id  uuid references public.workspaces(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table public.workspace_share_links (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  token_hash       bytea not null unique,           -- sha256(token)
  token_secret_id  uuid,                            -- vault.secrets id (owner can re-copy)
  permission       text not null default 'editor' check (permission = 'editor'),
  created_by       uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  revoked_at       timestamptz
);
create unique index share_links_one_active_per_ws
  on public.workspace_share_links(workspace_id) where revoked_at is null;
alter table public.workspace_share_links enable row level security;

create table public.workspace_members (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          public.member_role not null default 'editor',
  kind          public.member_kind not null,
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 50),
  share_link_id uuid references public.workspace_share_links(id) on delete set null,
  joined_at     timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  unique (workspace_id, user_id),
  check (role = 'owner' or share_link_id is not null)
);
create index members_user_idx on public.workspace_members(user_id);
create index members_link_idx on public.workspace_members(share_link_id);
alter table public.workspace_members enable row level security;

create table public.guest_sessions (          -- one row per anonymous user
  user_id       uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 30),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
alter table public.guest_sessions enable row level security;

create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 40),
  description   text not null default '' check (char_length(description) <= 200),
  color         text not null default 'teal'
                check (color in ('slate','red','orange','amber','green','teal','blue','violet','pink')),
  icon          text check (icon in ('home','briefcase','heart','shopping-cart','book-open','dumbbell')),
  position      double precision not null,
  version       int not null default 1,
  created_by    uuid references auth.users(id) on delete set null,
  updated_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, workspace_id)
);
create unique index categories_name_unique on public.categories(workspace_id, lower(btrim(name)));
create index categories_ws_pos_idx on public.categories(workspace_id, position);
alter table public.categories enable row level security;

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  category_id   uuid,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text not null default '' check (char_length(description) <= 2000),
  due_date      date,
  due_time      time,
  priority      public.task_priority not null default 'medium',
  status        public.task_status not null default 'pending',
  completed_at  timestamptz,
  version       int not null default 1,
  created_by    uuid references auth.users(id) on delete set null,
  updated_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (due_time is null or due_date is not null),
  check ((status = 'completed') = (completed_at is not null)),
  -- category must belong to the same workspace; deleting it nulls only category_id (PG15+)
  foreign key (category_id, workspace_id)
    references public.categories(id, workspace_id) on delete set null (category_id)
);
create index tasks_ws_due_idx      on public.tasks(workspace_id, due_date);
create index tasks_ws_status_idx   on public.tasks(workspace_id, status);
create index tasks_ws_updated_idx  on public.tasks(workspace_id, updated_at desc);
create index tasks_category_idx    on public.tasks(category_id);
alter table public.tasks enable row level security;

create table public.workspace_activity (
  id            bigint generated always as identity primary key,
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  actor_id      uuid references auth.users(id) on delete set null,
  actor_name    text not null,
  action        text not null check (action in (
                  'task_created','task_edited','task_completed','task_reopened','task_deleted',
                  'category_created','category_renamed','category_edited','category_deleted',
                  'member_joined','link_enabled','link_regenerated','link_revoked','workspace_renamed')),
  entity_type   text not null check (entity_type in ('task','category','member','share_link','workspace')),
  entity_id     uuid,
  entity_title  text,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index activity_ws_created_idx on public.workspace_activity(workspace_id, created_at desc);
alter table public.workspace_activity enable row level security;
