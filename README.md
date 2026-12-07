# treyy

A Notion-style notes app: nested pages, a BlockNote editor, favourites, trash,
cover images, file uploads and publish-to-web previews. The UI is branded
"Zotion" on screen.

## Stack

- Next.js 16 (App Router) and React 19
- Supabase: Postgres with row-level security, email/password auth, a private
  storage bucket
- BlockNote editor, dnd-kit, Tailwind CSS v4, shadcn/ui

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`
   and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from the Supabase project settings.
3. Apply the migrations in `supabase/migrations/` in order: `0001_treyy_schema`,
   `0002_profiles_and_roles`, `0003_grants`, `0004_storage`,
   `0005_profiles_privilege_fix`.
4. `npm run dev`

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | dev server |
| `npm run build` | production build, typecheck included |
| `npm run start` | serve the production build |
| `npm run lint` | eslint |

## Layout

- `app/` routes: `/` landing, `/sign-in`, `/sign-up`, `/documents`,
  `/documents/[documentId]`, `/preview/[documentId]` (a published page, open to
  visitors), `/auth/callback` (email confirmation)
- `app/(main)/_components/` sidebar, navbar, document lists, trash
- `components/` editor, cover, toolbar, modals, shadcn/ui primitives
- `lib/db/` server actions (`actions.ts`), the client surface (`client.ts`),
  validation and types
- `lib/supabase/` browser and server Supabase clients
- `proxy.ts` refreshes the session on every request and sends signed-out
  visitors to `/sign-in`
- `supabase/migrations/` schema, RLS policies, grants, storage bucket
- `scripts/rls-test.py` two-user isolation checks against a live project
