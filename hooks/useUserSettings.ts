"use client";

import { UserSettings } from "@/lib/db/types";
import { useSidebarBootstrap } from "@/hooks/useSidebarLists";

/**
 * The user's settings, read as part of the sidebar payload. Font, focus mode
 * and the menus all ask for them, and each used to pay its own server action
 * and its own session lookup on every page load.
 */
export function useUserSettings(enabled = true): {
  data: UserSettings | undefined;
} {
  const { data } = useSidebarBootstrap();

  if (!enabled) return { data: undefined };

  return { data: data?.settings };
}
