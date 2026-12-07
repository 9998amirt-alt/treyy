-- treyy / Zotion: close the profiles privilege-escalation hole.
--
-- 0002's guard read current_setting('request.jwt.claim.role'), but PostgREST
-- exposes the claims as a single JSON blob under 'request.jwt.claims', so the
-- guard compared against an empty string and never fired. A signed-in user
-- could PATCH their own row to role = 'admin'.
--
-- Two independent fixes: the trigger reads the claim correctly, and the
-- authenticated role loses the table-level UPDATE privilege, keeping only the
-- two columns a user is allowed to change.

create or replace function public.profiles_keep_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and coalesce(current_setting('request.jwt.claims', true)::json ->> 'role', '') <> 'service_role'
  then
    new.role := old.role;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Column-level update: role and id are not writable by a normal session.
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- is_admin() is a policy helper, not something every role should be able to call.
revoke all on function public.is_admin() from public;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;
