"use server";

import { requireUser } from "@/lib/db/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const BUCKET = "documents";

const MAX_BYTES = 10 * 1024 * 1024;
const SIGNED_URL_SECONDS = 60 * 60 * 24 * 365;

const ALLOWED_PREFIXES = [
  "image/",
  "video/",
  "audio/",
  "application/pdf",
  "text/plain",
];

function safeFileName(name: string) {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.slice(-80) || "file";
}

/** Object path from a Supabase Storage URL (signed or public), or null. */
function pathFromStorageUrl(url: string): string | null {
  const marker = /\/storage\/v1\/object\/(?:sign|public)\/documents\/(.+)$/.exec(url);
  if (!marker) return null;
  const withoutQuery = marker[1].split("?")[0];
  try {
    return decodeURIComponent(withoutQuery);
  } catch {
    return withoutQuery;
  }
}

function absoluteUrl(signedUrl: string) {
  if (signedUrl.startsWith("http")) return signedUrl;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}${signedUrl.startsWith("/") ? "" : "/"}${signedUrl}`;
}

/**
 * Uploads one file under `<user_id>/` in the private `documents` bucket and
 * returns a year-long signed URL, which is what gets stored in the page JSON.
 */
export async function uploadDocumentFile(
  formData: FormData,
): Promise<{ url: string; path: string }> {
  const { userId } = await requireUser();

  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("No file provided");
  if (file.size === 0) throw new Error("The file is empty");
  if (file.size > MAX_BYTES) throw new Error("The file is larger than 10 MB");

  const type = file.type || "application/octet-stream";
  if (!ALLOWED_PREFIXES.some((prefix) => type.startsWith(prefix))) {
    throw new Error(`Unsupported file type: ${type}`);
  }

  const path = `${userId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: type, upsert: false });

  if (error) throw new Error(error.message);

  const { data, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);

  if (signError || !data) {
    throw new Error(signError?.message ?? "Could not sign the uploaded file");
  }

  return { url: absoluteUrl(data.signedUrl), path };
}

/** Deletes one object. Only paths inside the caller's own folder are touched. */
export async function deleteDocumentFile(url: string): Promise<boolean> {
  const { userId } = await requireUser();

  const path = pathFromStorageUrl(url);
  if (!path || !path.startsWith(`${userId}/`)) return false;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.storage.from(BUCKET).remove([path]);

  if (error) throw new Error(error.message);
  return true;
}

/**
 * Sets a document's cover in one server round trip: upload, sign, write the
 * row, and drop the previous object. Doing it as a single action keeps the
 * dialog from chaining one server action on top of another, which is where the
 * cover flow used to stall with the dialog still open.
 */
export async function setDocumentCover(
  formData: FormData,
): Promise<{ url: string }> {
  const { supabase, userId } = await requireUser();

  const documentId = formData.get("documentId");
  if (typeof documentId !== "string" || !documentId) {
    throw new Error("No document provided");
  }

  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("No file provided");
  if (file.size === 0) throw new Error("The file is empty");
  if (file.size > MAX_BYTES) throw new Error("The file is larger than 10 MB");

  const type = file.type || "application/octet-stream";
  if (!ALLOWED_PREFIXES.some((prefix) => type.startsWith(prefix))) {
    throw new Error(`Unsupported file type: ${type}`);
  }

  const path = `${userId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: type, upsert: false });

  if (error) throw new Error(error.message);

  const { data, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);

  if (signError || !data) {
    throw new Error(signError?.message ?? "Could not sign the uploaded file");
  }

  const url = absoluteUrl(data.signedUrl);

  const { data: row, error: updateError } = await supabase
    .from("documents")
    .update({ cover_image: url, updated_at: new Date().toISOString() })
    .eq("id", documentId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (updateError) throw new Error(updateError.message);
  if (!row) throw new Error("Document not found");

  // Replace, don't leak: the old cover object goes once the new one is in.
  const previousUrl = formData.get("previousUrl");
  if (typeof previousUrl === "string" && previousUrl.startsWith("http")) {
    const previousPath = pathFromStorageUrl(previousUrl);
    if (previousPath && previousPath.startsWith(`${userId}/`)) {
      await supabase.storage.from(BUCKET).remove([previousPath]);
    }
  }

  return { url };
}
