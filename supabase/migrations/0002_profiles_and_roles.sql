-- treyy / Zotion: profiles, roles and the admin hook.
--
-- The admin dashboard does not exist yet. This migration only makes room for
-- it: every account gets a profile row with a role, and admin access is a
-- helper the dashboard's policies can call later. No member gets any extra
-- right, and nothing here reads another user's documents.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per account. role is member by default; admin is set server-side only.';

alter table public.profiles enable row level security;

-- A signed-in user may read and update their own profile. They may not insert
-- (the trigger below does it) and may not delete it (the auth user owns it).
drop policy if exists profiles_owner_read on public.profiles;
create policy profiles_owner_read on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists profiles_owner_update on public.profiles;
create policy profiles_owner_update on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Role escalation guard: a user may not change their own role. Only a
-- service-role call (the admin dashboard's server side) can.
create or replace function public.profiles_keep_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and current_setting('request.jwt.claim.role', true) <> 'service_role' then
    new.role := old.role;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_keep_role on public.profiles;
create trigger profiles_keep_role
  before update on public.profiles
  for each row execute function public.profiles_keep_role();

-- is_admin(): true only for a signed-in profile whose role is admin. Security
-- definer so a policy on another table can call it without recursing into
-- profiles' own RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- New auth user -> profile row. display_name comes from the sign-up metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for accounts created before this migration.
insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Where an admin policy goes later (deliberately not created now):
--
--   create policy documents_admin_read on public.documents
--     for select to authenticated using (public.is_admin());
--
-- Documents stay owner-only until that policy exists, so today an admin reads
-- nothing beyond their own pages plus published ones.
-- ---------------------------------------------------------------------------
