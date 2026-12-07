"use client";

import { useEffect, useState } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type SupabaseUser = {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
};

/**
 * The signed-in user for client components. Replaces Clerk's `useUser`:
 * `user` is undefined while the first call is in flight.
 */
export function useSupabaseUser() {
  const [user, setUser] = useState<SupabaseUser | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let alive = true;

    const read = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!alive) return;

      setUser(
        authUser
          ? {
              id: authUser.id,
              email: authUser.email ?? null,
              name:
                (authUser.user_metadata?.full_name as string | undefined) ??
                (authUser.user_metadata?.name as string | undefined) ??
                (authUser.email ? authUser.email.split("@")[0] : null),
              avatarUrl:
                (authUser.user_metadata?.avatar_url as string | undefined) ??
                null,
            }
          : null,
      );
    };

    void read();

    const { data: subscription } = supabase.auth.onAuthStateChange(() => {
      void read();
    });

    return () => {
      alive = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  return { user };
}
