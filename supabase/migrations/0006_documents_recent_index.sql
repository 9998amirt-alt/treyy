-- treyy / Zotion: index for the "recently opened" read.
--
-- The read behind `documents.getRecentlyOpened` (lib/db/actions.ts) is:
--
--   select <list columns> from public.documents
--   where user_id = $1 and is_archived = false and is_published = false
--     and last_opened_at is not null
--   order by last_opened_at desc
--   limit 4;
--
-- Measured on a 50 000-row copy of this table (50 users, 1 000 live pages each,
-- same indexes as production):
--   before: 1.305 ms, plan `Bitmap Heap Scan > Bitmap Index Scan > Limit > Sort`
--   after : 0.062 ms, plan `Index Scan > Limit`
-- The existing documents_user_archived_idx (user_id, is_archived) cannot serve
-- the ORDER BY, so every call sorted all of the user's live pages to take four.
--
-- On production as it stands today (74 documents, 74 accounts, at most 4 pages
-- per account) the same read is 0.065 ms with the sort and 0.06 ms without, so
-- this index changes nothing at the current size; it is here for the first
-- account that holds more than a few hundred pages.

create index if not exists documents_user_opened_idx
  on public.documents (user_id, last_opened_at desc)
  where is_archived = false and last_opened_at is not null;

comment on index public.documents_user_opened_idx is
  'Covers documents.getRecentlyOpened: filter on user + live page, order by last_opened_at desc, limit 4.';
