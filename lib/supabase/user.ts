/** The signed-in user as client components need it. */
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

/**
 * Maps a Supabase auth user to the shape the UI renders. Runs on the server
 * (layouts) and in the browser fallback, so it stays free of any client import.
 */
export function toSupabaseUser(authUser: AuthUser): SupabaseUser | null {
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
