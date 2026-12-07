"use client";

import { useEffect } from "react";

import { db } from "@/lib/db/client";
import { Document, UserSettings } from "@/lib/db/types";
import { onDbChange } from "@/lib/db/events";
import { updateSharedQueryData, useSharedQuery } from "@/hooks/useSharedQuery";

export type SidebarLists = {
  notes: Document[];
  favorites: Document[];
  recent: Document[];
};

/** Everything one page load needs from the sidebar read, settings included. */
export type SidebarBootstrap = SidebarLists & { settings: UserSettings };

const KEY = "sidebar-bootstrap";

/**
 * One server action for the sidebar and the settings row, shared by every
 * caller. `sidebar_payload` bounds the note and favourite lists, so a large
 * account no longer ships every page to render the sidebar, and it reads the
 * four most recent pages through documents_user_opened_idx.
 */
export function useSidebarBootstrap() {
  return useSharedQuery<SidebarBootstrap>(KEY, () =>
    db.documents.getSidebarBootstrap(),
  );
}

/**
 * The sidebar's three lists. Opening a page only reorders "recently opened",
 * so that case is patched from the row the mutation returned instead of
 * triggering another read.
 */
export function useSidebarLists() {
  const result = useSidebarBootstrap();

  useEffect(
    () =>
      onDbChange((scope, detail) => {
        if (scope !== "recent" || !detail) return;

        const document = detail as Document;

        updateSharedQueryData<SidebarBootstrap>(KEY, (data) => {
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

  return { data: result.data };
}
