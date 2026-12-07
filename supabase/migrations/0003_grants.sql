-- treyy / Zotion: table privileges.
--
-- RLS decides which rows a request may touch, but it does not grant access to
-- the table itself. Without these grants the API answers 401 even when a
-- policy would allow the row.
--
-- Roles:
--   anon          signed-out visitors: read published documents only, through
--                 documents_published_read. No writes, no profiles.
--   authenticated signed-in users: their own rows only, through the owner
--                 policies. No access to auth.users or to other schemas.

grant usage on schema public to anon, authenticated;

-- documents
grant select on public.documents to anon;
grant select, insert, update, delete on public.documents to authenticated;

-- user_settings
grant select, insert, update, delete on public.user_settings to authenticated;

-- profiles: read and update own row (RLS enforces "own"); inserts come from
-- the sign-up trigger, which runs as the table owner.
grant select, update on public.profiles to authenticated;

-- Future tables in public should not be silently exposed; revoke the default
-- broad grants if they were created by the dashboard's "grant API access"
-- default.
revoke all on public.documents from anon;
grant select on public.documents to anon;
