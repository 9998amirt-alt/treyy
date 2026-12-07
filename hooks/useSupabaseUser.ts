"use client";

import { useEffect, useState } from "react";

import { useSessionUser } from "@/components/providers/user-provider";
import { toSupabaseUser, type SupabaseUser } from "@/lib/supabase/user";

export type { SupabaseUser };

/**
 * The signed-in user for client components.
 *
 * The session is resolved on the server and passed down by SessionUserProvider,
 * so this is a plain context read and no Supabase client reaches the browser.
 * Outside a provider it falls back to the browser client, imported lazily so
 * routes that do not need it never download it.
 */
export function useSupabaseUser() {
  const provided = useSessionUser();
  const [fallback, setFallback] = useState<SupabaseUser | null | undefined>(
    undefined,
  );

  useEffect(() => {
    if (provided) return;

    let active = true;

    void import("@/lib/supabase/client").then(
      ({ createSupabaseBrowserClient }) => {
        const supabase = createSupabaseBrowserClient();

        void supabase.auth
          .getUser()
          .then((result: { data: { user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> | null } | null } }) => {
            if (active) setFallback(toSupabaseUser(result.data.user));
          });

        supabase.auth.onAuthStateChange(
          (
            event: string,
            session: {
              user: {
                id: string;
                email?: string | null;
                user_metadata?: Record<string, unknown> | null;
              } | null;
            } | null,
          ) => {
            if (event === "INITIAL_SESSION" || !active) return;
            setFallback(toSupabaseUser(session?.user ?? null));
          },
        );
      },
    );

    return () => {
      active = false;
    };
  }, [provided]);

  return { user: provided ? provided.user : fallback };
}
