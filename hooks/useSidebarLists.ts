"use client";

import { db } from "@/lib/db/client";
import { useSharedQuery } from "@/hooks/useSharedQuery";

/**
 * The sidebar's three lists (notes, favorites, recently opened) come from one
 * server action, shared by every sidebar copy on screen.
 */
export function useSidebarLists() {
  return useSharedQuery(
    "sidebar-lists",
    () => db.documents.getSidebarLists(),
    ["all", "recent"],
  );
}
