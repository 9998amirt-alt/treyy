"use client";

import { createContext, useContext } from "react";

import type { SupabaseUser } from "@/lib/supabase/user";

const SessionUserContext = createContext<{ user: SupabaseUser | null } | null>(
  null,
);

/**
 * Hands the server-resolved session to client components. Without this the
 * browser had to pull the whole Supabase client (~260 kB) just to ask who is
 * signed in, on every route.
 */
export const SessionUserProvider = ({
  user,
  children,
}: {
  user: SupabaseUser | null;
  children: React.ReactNode;
}) => (
  <SessionUserContext.Provider value={{ user }}>
    {children}
  </SessionUserContext.Provider>
);

export const useSessionUser = () => useContext(SessionUserContext);
