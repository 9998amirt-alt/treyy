"use client";

/**
 * Title and cover writes from the browser. They happen from a debounce timer or
 * after an upload, outside a React event, where a server action never reaches
 * the server; the browser client writes the same row through the same RLS
 * policies the server client uses.
 *
 * The client is imported on demand: these writes are rare compared with a page
 * view, and a static import put ~260 kB of Supabase JS into every route that
 * mentions a document.
 */
async function write(
  id: string,
  patch: Record<string, unknown>,
) {
  const { createBrowserClient } = await import("@supabase/ssr");

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const { error } = await supabase
    .from("documents")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(error.message);
}

export async function updateDocumentTitle(id: string, title: string) {
  await write(id, { title });
}

export async function updateDocumentCoverImage(id: string, url: string) {
  await write(id, { cover_image: url });
}
