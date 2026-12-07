"use client";

import { useSessionUser } from "@/components/providers/user-provider";

import type { SupabaseUser } from "@/lib/supabase/user";

export type { SupabaseUser };

/**
 * The signed-in user for client components.
 *
 * The session is resolved on the server and handed down by SessionUserProvider,
 * so this is a plain context read: no Supabase client reaches the browser at
 * all. `undefined` means "not known yet", the same loading state as before.
 */
export function useSupabaseUser() {
  const provided = useSessionUser();

  return { user: provided ? provided.user : undefined };
}
