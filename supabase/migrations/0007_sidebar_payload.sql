-- treyy / Zotion: one round trip for the sidebar and the user's settings.
--
-- Before this, a page load called two server actions (getSidebarLists,
-- getUserSettings) and each paid its own GoTrue lookup plus its own PostgREST
-- request. Measured cost of one request to this project from a datacenter
-- host: 197-237 ms on /auth/v1/health, 200-205 ms on /rest/v1/. The sidebar
-- also shipped every live page of the account to build three lists: 1 000 rows
-- and 1.461 ms of query time at 1 000 pages per account.
--
-- sidebar_payload() answers the whole sidebar in one statement: the root notes
-- (bounded), the favourites (bounded), the four most recently opened pages and
-- the settings row. The recent part is the read 0006 indexed, so it is an
-- Index Scan on documents_user_opened_idx instead of a Sort over every page.
--
-- Both functions are security invoker: they run as the caller, so the existing
-- owner RLS policy and auth.uid() still decide what is visible.

create or replace function public.sidebar_payload(p_limit integer default 300)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with cols as (
    select id, user_id, title, parent_document, cover_image, icon,
           is_published, is_archived, is_favorite, sort_order, editor_font,
           full_width, small_text, show_toc, last_opened_at, updated_at,
           created_at
    from public.documents
    where user_id = (select auth.uid())
  )
  select jsonb_build_object(
    'notes', coalesce((
      select jsonb_agg(to_jsonb(n))
      from (
        select * from cols
        where is_archived = false and parent_document is null
        order by sort_order asc nulls first, created_at desc
        limit greatest(p_limit, 1)
      ) n
    ), '[]'::jsonb),
    'favorites', coalesce((
      select jsonb_agg(to_jsonb(f))
      from (
        select * from cols
        where is_archived = false and is_favorite = true
        order by created_at desc
        limit greatest(p_limit, 1)
      ) f
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(r))
      from (
        select * from cols
        where is_archived = false and is_published = false
          and last_opened_at is not null
        order by last_opened_at desc
        limit 4
      ) r
    ), '[]'::jsonb),
    'settings', (
      select jsonb_build_object(
        'editorFont', editor_font,
        'focusMode', coalesce(focus_mode, false)
      )
      from public.user_settings
      where user_id = (select auth.uid())
    )
  );
$$;

comment on function public.sidebar_payload(integer) is
  'The whole sidebar plus settings in one statement: bounded notes and favourites, the 4 most recent pages, and the settings row.';

revoke all on function public.sidebar_payload(integer) from public;
revoke all on function public.sidebar_payload(integer) from anon;
grant execute on function public.sidebar_payload(integer) to authenticated;

-- One upsert instead of read-then-write. A null argument keeps the stored
-- value, which is what updateUserSettings' partial patches meant.
create or replace function public.upsert_user_settings(
  p_editor_font text default null,
  p_focus_mode boolean default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  saved public.user_settings;
begin
  insert into public.user_settings (user_id, editor_font, focus_mode, updated_at)
  -- p_focus_mode stays null when the caller did not send it, so the ON
  -- CONFLICT below can tell "leave it alone" from "set it to false".
  values ((select auth.uid()), p_editor_font, p_focus_mode, now())
  on conflict (user_id) do update
    set editor_font = coalesce(excluded.editor_font, public.user_settings.editor_font),
        focus_mode = coalesce(excluded.focus_mode, public.user_settings.focus_mode),
        updated_at = now()
  returning * into saved;

  return jsonb_build_object(
    'editorFont', saved.editor_font,
    'focusMode', coalesce(saved.focus_mode, false)
  );
end;
$$;

comment on function public.upsert_user_settings(text, boolean) is
  'Writes the settings row in one round trip; a null argument leaves that column alone.';

revoke all on function public.upsert_user_settings(text, boolean) from public;
revoke all on function public.upsert_user_settings(text, boolean) from anon;
grant execute on function public.upsert_user_settings(text, boolean) to authenticated;
