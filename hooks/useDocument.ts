"use client";

import { db } from "@/lib/db/client";
import { Document, Id } from "@/lib/db/types";
import { useSharedQuery } from "@/hooks/useSharedQuery";

/**
 * One shared read per document id, however many components render it.
 *
 * `initialDocument` is the row the page already read on the server. Passing it
 * seeds the store, so the editor paints from the server answer and no
 * client-side round trip happens on the first render.
 */
export function useDocument(
  documentId: Id<"documents">,
  initialDocument?: Document,
) {
  return useSharedQuery(
    `document:${documentId}`,
    () => db.documents.getById({ documentId }),
    ["all"],
    initialDocument,
  );
}
