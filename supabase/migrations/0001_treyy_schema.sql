-- treyy / Zotion: Postgres schema replacing the two Convex tables.
-- Owner-scoped exactly like the life project's profiles_owner pattern:
-- one row per user, RLS on, policy compares the row's owner column to auth.uid().

-- ---------------------------------------------------------------------------
-- documents: one row per note, subpages point at their parent row.
-- ---------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  parent_document uuid references public.documents (id) on delete set null,
  content text,
  cover_image text,
  icon text,
  is_published boolean not null default false,
  is_archived boolean not null default false,
  is_favorite boolean not null default false,
  sort_order double precision,
  editor_font text,
  full_width boolean default true,
  small_text boolean,
  show_toc boolean default true,
  last_opened_at timestamptz,
  updated_at timestamptz,
  created_at timestamptz not null default now()
);

comment on column public.documents.sort_order is 'Replaces Convex documents.order (reserved word in Postgres). Null sorts before any number, same as Convex.';
comment on column public.documents.parent_document is 'ON DELETE SET NULL keeps Convex behaviour: deleting a doc never deletes its children.';

create index if not exists documents_user_idx
  on public.documents (user_id);

create index if not exists documents_user_parent_idx
  on public.documents (user_id, parent_document);

create index if not exists documents_user_archived_idx
  on public.documents (user_id, is_archived);

create index if not exists documents_user_favorite_idx
  on public.documents (user_id, is_favorite)
  where is_favorite = true;

create index if not exists documents_published_idx
  on public.documents (id)
  where is_published = true and is_archived = false;

-- ---------------------------------------------------------------------------
-- user_settings: one row per user.
-- ---------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  editor_font text,
  focus_mode boolean,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.documents enable row level security;
alter table public.user_settings enable row level security;

-- Owner: full access to their own rows, and nothing else.
drop policy if exists documents_owner on public.documents;
create policy documents_owner on public.documents
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Published previews: anyone (including signed out) may read a published,
-- non-archived document. This is the SQL half of getById's public branch.
drop policy if exists documents_published_read on public.documents;
create policy documents_published_read on public.documents
  for select
  to anon, authenticated
  using (is_published = true and is_archived = false);

drop policy if exists user_settings_owner on public.user_settings;
create policy user_settings_owner on public.user_settings
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
