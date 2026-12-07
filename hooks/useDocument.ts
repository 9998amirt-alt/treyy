"use client";

import { db } from "@/lib/db/client";
import { Id } from "@/lib/db/types";
import { useSharedQuery } from "@/hooks/useSharedQuery";

/** One shared read per document id, however many components render it. */
export function useDocument(documentId: Id<"documents">) {
  return useSharedQuery(`document:${documentId}`, () =>
    db.documents.getById({ documentId }),
  );
}
