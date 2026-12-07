"use client";

import { useSyncExternalStore } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type SupabaseUser = {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
};

type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
} | null;

let current: SupabaseUser | null | undefined = undefined;
let started = false;
const listeners = new Set<() => void>();

function publish(user: SupabaseUser | null | undefined) {
  current = user;
  listeners.forEach((listener) => listener());
}

function toUser(authUser: AuthUser): SupabaseUser | null {
  if (!authUser) return null;

  return {
    id: authUser.id,
    email: authUser.email ?? null,
    name:
      (authUser.user_metadata?.full_name as string | undefined) ??
      (authUser.user_metadata?.name as string | undefined) ??
      (authUser.email ? authUser.email.split("@")[0] : null),
    avatarUrl: (authUser.user_metadata?.avatar_url as string | undefined) ?? null,
  };
}

/**
 * The signed-in user for client components. One session read per tab, shared
 * by every caller: the sidebar, the search dialog and the empty state all ask
 * for it, and each used to hit the auth endpoint on its own.
 */
function start() {
  if (started) return;
  started = true;

  const supabase = createSupabaseBrowserClient();

  void supabase.auth
    .getUser()
    .then((result: { data: { user: AuthUser } }) =>
      publish(toUser(result.data.user)),
    );

  supabase.auth.onAuthStateChange(
    (event: string, session: { user: AuthUser } | null) => {
      // The initial session is covered by the read above.
      if (event === "INITIAL_SESSION") return;
      publish(toUser(session?.user ?? null));
    },
  );
}

export function useSupabaseUser() {
  const user = useSyncExternalStore(
    (onChange) => {
      start();
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    () => current,
    () => undefined,
  );

  return { user };
}
