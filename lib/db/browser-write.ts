"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Title writes from the browser. The rename happens while the user is typing,
 * from a debounce timer, and a server action fired from a timer never reaches
 * the server in this app; the browser client writes the same row through the
 * same RLS policies the server client uses.
 */
export async function updateDocumentTitle(id: string, title: string) {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const { error } = await supabase
    .from("documents")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(error.message);
}

/** Same reason as the title: the row write happens after an upload, outside a
 * React event, where a server action never dispatches. */
export async function updateDocumentCoverImage(id: string, url: string) {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const { error } = await supabase
    .from("documents")
    .update({ cover_image: url, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(error.message);
}
