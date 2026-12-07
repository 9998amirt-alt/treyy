import {
  DOCUMENT_COLUMNS,
  Document,
  DocumentRow,
  toDocument,
  toPublicDocument,
} from "@/lib/db/types";
import { getByIdArgs } from "@/lib/db/validation";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Server-side reads used by the pages themselves.
 *
 * These exist so a route can decide between rendering and `notFound()` before
 * anything reaches the browser. A client-side check can only draw a "Not
 * found" box after a 200 response, which is not the same thing: the URL keeps
 * looking live to every cache, crawler and bookmark.
 */

function isId(value: string) {
  return getByIdArgs.safeParse({ documentId: value }).success;
}

/**
 * The document a stranger may read: published and not in the trash.
 *
 * Reads through the anonymous client on purpose, so the answer is identical
 * for a visitor and for the owner. RLS already hides unpublished rows from
 * that client; the explicit flag check keeps the rule readable and covers the
 * case where a policy is ever loosened.
 */
export async function readPublicDocument(
  documentId: string,
): Promise<Document | null> {
  if (!isId(documentId)) return null;

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", documentId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as DocumentRow;
  if (!row.is_published || row.is_archived) return null;

  return toPublicDocument(toDocument(row));
}

/**
 * The document an editor page may open: the caller's own row, archived or not
 * (the trash links into the editor), but nothing else. RLS answers an empty
 * read for a row the caller does not own, so a deleted page and someone
 * else's page both come back null and both turn into a 404.
 */
export async function readOwnedDocument(
  documentId: string,
): Promise<{ document: Document; userId: string } | null> {
  if (!isId(documentId)) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", documentId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as DocumentRow;
  if (row.user_id !== user.id) return null;

  return { document: toDocument(row), userId: user.id };
}
