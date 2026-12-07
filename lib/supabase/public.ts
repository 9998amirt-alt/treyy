import { createClient } from "@supabase/supabase-js";

/**
 * Anonymous Supabase client for pages a stranger is allowed to read.
 *
 * It never touches the request cookies, so a public route always answers as a
 * signed-out visitor. That is the whole point: a document that is not
 * published, or is in the trash, must be invisible here even when the person
 * loading the page happens to be its owner. Reading through the cookie-bound
 * client instead let the owner see their own unpublished page at the public
 * URL, which is what made "unpublish" look like it did nothing.
 */
export function createSupabasePublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
