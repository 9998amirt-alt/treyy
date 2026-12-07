# Convex -> Supabase mapping

Every Convex function starts with `ctx.auth.getUserIdentity()` and throws
`Not authenticated` without it. In Supabase that becomes two layers:

1. RLS on `public.documents` / `public.user_settings` scopes every row to
   `auth.uid()` (owner policy), plus a read-only policy for published,
   non-archived documents.
2. Every data function below still resolves the user server-side
   (`supabase.auth.getUser()`) and throws `Not authenticated` when there is no
   session, so the error shape the UI already handles is unchanged.

Ownership errors keep the same wording the components catch today:
`Not authenticated`, `Document not found`, `Unauthorized` / `Not authorized`.

Files:

- `lib/db/documents.ts` - the 18 document functions
- `lib/db/user-settings.ts` - the 2 settings functions
- `lib/supabase/server.ts`, `lib/supabase/client.ts`, `lib/supabase/admin.ts`

| # | Convex | Kind | Supabase equivalent | Behaviour kept |
|---|--------|------|---------------------|----------------|
| 1 | `documents.getSidebar({parentDocument})` | query | `getSidebar(parentDocument)` - select where `user_id = auth.uid() and parent_document is not distinct from $1 and is_archived = false`, ordered by `sort_order` nulls first, then `created_at desc` | null `sort_order` sorts before any number, exactly as Convex did |
| 2 | `documents.create({title, parentDocument})` | mutation | `createDocument(title, parentDocument)` - insert with `full_width = true`, `show_toc = true`, `is_archived = false`, `is_published = false` | new doc lands at the end (null order) |
| 3 | `documents.archive({id})` | mutation | `archiveDocument(id)` - own check, then set `is_archived = true` on the doc and recursively on every child | same recursion, same "Document not found" / "Not authorized" |
| 4 | `documents.restore({id})` | mutation | `restoreDocument(id)` - unarchive the doc and every child; if its parent is still archived, set `parent_document = null` | same reparent rule |
| 5 | `documents.remove({id})` | mutation | `removeDocument(id)` - own check, then delete that row only | children are never deleted (`parent_document` is `on delete set null`, not cascade) |
| 6 | `documents.removeAll()` | mutation | `removeAllDocuments()` - delete every archived row for the user | same |
| 7 | `documents.getTrash()` | query | `getTrash()` - archived rows for the user, newest first | same |
| 8 | `documents.getSearch()` | query | `searchDocuments()` - all non-archived rows for the user | the search box filters client-side today, so the same row set comes back |
| 9 | `documents.getById({documentId})` | query | `getDocumentById(id)` - returns the row if `is_published and not is_archived` even with no session; otherwise requires the owner | the published-preview branch is enforced twice: this function and the `documents_published_read` RLS policy |
| 10 | `documents.update({id, ...fields})` | mutation | `updateDocument(id, patch)` - own check, update only the supplied fields plus `updated_at = now()` | same allowed field list |
| 11 | `documents.removeIcon({id})` | mutation | `removeIcon(id)` - `icon = null`, `updated_at = now()` | same |
| 12 | `documents.removeCoverImage({id})` | mutation | `removeCoverImage(id)` - `cover_image = null`, `updated_at = now()` | same |
| 13 | `documents.reorder({id, parentDocument, newOrder})` | mutation | `reorderDocument(id, parentDocument, newOrder)` - read the non-archived siblings, sort the same way, move the item to `newOrder`, write `sort_order = index` for each | same algorithm |
| 14 | `documents.toggleFavorite({id})` | mutation | `toggleFavorite(id)` - flip `is_favorite` | same |
| 15 | `documents.getFavorites()` | query | `getFavorites()` - `is_favorite and not is_archived` | same |
| 16 | `documents.duplicate({id})` | mutation | `duplicateDocument(id)` - insert a copy titled `<title> (Copy)`, same parent, same content/cover/icon/editor prefs, `is_archived = false`, `is_favorite = false`, `is_published = false` | copies the one doc only, as Convex did |
| 17 | `documents.markOpened({id})` | mutation | `markOpened(id)` - `last_opened_at = now()` | same |
| 18 | `documents.getRecentlyOpened()` | query | `getRecentlyOpened()` - `not is_archived and not is_published and last_opened_at is not null`, newest first, limit 4 | same |
| 19 | `userSettings.getUserSettings()` | query | `getUserSettings()` - the user's row, or the defaults `{editor_font: null, focus_mode: false}` when none exists | Convex returned null; the hook already falls back, so defaults are returned instead of null |
| 20 | `userSettings.updateUserSettings({editorFont, focusMode})` | mutation | `updateUserSettings(patch)` - upsert on `user_id` | same |

## Auth

| Clerk today | Supabase |
|---|---|
| `ClerkProvider` in `app/layout.tsx` | `@supabase/ssr` browser client; no provider needed |
| `clerkMiddleware` in `proxy.ts` | Supabase session refresh in `proxy.ts`, same public route matcher |
| `useUser()` / `UserButton` | `supabase.auth.getUser()` server-side, sign-out server action |
| `SignInButton` / `SignUpButton` modals | `/sign-in` and `/sign-up` pages with email + password |
| `useConvexAuth()` in the main layout | server-side session check, redirect to `/` when absent |
| `convex/auth.config.js` JWT issuer | gone |
| `ConvexProviderWithClerk` | gone |

EdgeStore: `app/api/edgestore/[...edgestore]/route.ts` swaps `auth()` from
`@clerk/nextjs/server` for the Supabase server client's `getUser()`; the
upload/delete buckets and the client provider stay as they are.

## Deliberate differences

- `user_settings` has a primary key on `user_id`; Convex had an index. Reads
  return defaults instead of null.
- `documents.sort_order` replaces `documents.order` (reserved word).
- Deleting a parent sets children's `parent_document` to null instead of
  leaving a dangling Convex id.
- Convex gave every query live re-render. Supabase does not, so pages are
  server-rendered and mutations are server actions followed by
  `revalidatePath`, which is the same visible behaviour for a single user.
