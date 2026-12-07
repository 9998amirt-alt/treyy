"use client";

import { db } from "@/lib/db/client";
import { useSharedQuery } from "@/hooks/useSharedQuery";

/** One read of the user's settings, shared by font, focus mode and menus. */
export function useUserSettings(enabled = true) {
  return useSharedQuery(
    enabled ? "user-settings" : "user-settings:off",
    () => (enabled ? db.userSettings.getUserSettings() : Promise.resolve(null)),
  );
}
