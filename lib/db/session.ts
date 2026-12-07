import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Resolves the signed-in user for a server action or server component.
 * Every data function goes through this, so no call ever trusts a user id
 * handed in by the client.
 */
export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  return { supabase, userId: user.id };
}
