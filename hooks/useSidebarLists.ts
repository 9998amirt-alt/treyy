"use client";

import { useEffect } from "react";

import { db } from "@/lib/db/client";
import { Document } from "@/lib/db/types";
import { onDbChange } from "@/lib/db/events";
import { updateSharedQueryData, useSharedQuery } from "@/hooks/useSharedQuery";

export type SidebarLists = {
  notes: Document[];
  favorites: Document[];
  recent: Document[];
};

const KEY = "sidebar-lists";

/**
 * The sidebar's three lists (notes, favorites, recently opened) come from one
 * server action, shared by every sidebar copy on screen. Opening a page only
 * reorders "recently opened", so that case is patched from the row the
 * mutation returned instead of triggering another read.
 */
export function useSidebarLists() {
  const result = useSharedQuery(KEY, () => db.documents.getSidebarLists(), [
    "all",
  ]);

  useEffect(
    () =>
      onDbChange((scope, detail) => {
        if (scope !== "recent" || !detail) return;

        const document = detail as Document;

        updateSharedQueryData<SidebarLists>(KEY, (data) => {
          if (!data) return data;
          if (document.isPublished) return data;

          return {
            ...data,
            recent: [
              document,
              ...data.recent.filter((item) => item._id !== document._id),
            ].slice(0, 4),
          };
        });
      }),
    [],
  );

  return result;
}
