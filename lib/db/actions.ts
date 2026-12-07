"use server";

import { requireUser } from "@/lib/db/session";
import {
  DOCUMENT_COLUMNS,
  Document,
  DocumentRow,
  UserSettings,
  toDocument,
} from "@/lib/db/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createArgs,
  getByIdArgs,
  idArgs,
  parseArgs,
  reorderArgs,
  sidebarArgs,
  updateArgs,
  userSettingsArgs,
} from "@/lib/db/validation";

/**
 * The projection list views read. `content` is the whole page body, which a
 * sidebar row never renders, so list queries leave it in the database.
 */
const LIST_COLUMNS =
  "id, user_id, title, parent_document, cover_image, icon, is_published, is_archived, is_favorite, sort_order, editor_font, full_width, small_text, show_toc, last_opened_at, updated_at, created_at";

/** Convex `documents.getSidebar`. */
export async function getSidebar(args: {
  parentDocument?: string | null;
}): Promise<Document[]> {
  args = parseArgs(sidebarArgs, args);
  const { supabase, userId } = await requireUser();
  const parentDocument = args?.parentDocument ?? null;

  let query = supabase
    .from("documents")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .eq("is_archived", false);

  query = parentDocument
    ? query.eq("parent_document", parentDocument)
    : query.is("parent_document", null);

  const { data, error } = await query
    .order("sort_order", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data as DocumentRow[]).map(toDocument);
}

/** Convex `documents.create`. */
export async function create(args: {
  title: string;
  parentDocument?: string | null;
}): Promise<string> {
  args = parseArgs(createArgs, args);
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .insert({
      title: args.title,
      parent_document: args.parentDocument ?? null,
      user_id: userId,
      full_width: true,
      show_toc: true,
      is_archived: false,
      is_published: false,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  return data.id as string;
}

/** Ids of every descendant of `documentId` for this user, `documentId` excluded. */
async function descendantIds(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  documentId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("documents")
    .select("id, parent_document")
    .eq("user_id", userId);

  if (error) throw new Error(error.message);

  const childrenOf = new Map<string, string[]>();
  for (const row of data as { id: string; parent_document: string | null }[]) {
    if (!row.parent_document) continue;
    const list = childrenOf.get(row.parent_document) ?? [];
    list.push(row.id);
    childrenOf.set(row.parent_document, list);
  }

  const collected: string[] = [];
  const walk = (id: string) => {
    for (const child of childrenOf.get(id) ?? []) {
      collected.push(child);
      walk(child);
    }
  };
  walk(documentId);

  return collected;
}

/** Convex `documents.archive`: archive the document and every child. */
export async function archive(args: { id: string }): Promise<Document> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data: existing, error: readError } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", args.id)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (!existing) throw new Error("Document not found");
  if ((existing as DocumentRow).user_id !== userId) throw new Error("Not authorized");

  const ids = [args.id, ...(await descendantIds(supabase, userId, args.id))];

  const { data, error } = await supabase
    .from("documents")
    .update({ is_archived: true })
    .in("id", ids)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS);

  if (error) throw new Error(error.message);

  const updated = (data as DocumentRow[]).find((row) => row.id === args.id);
  return toDocument(updated ?? (existing as DocumentRow));
}

/** Convex `documents.restore`: unarchive the document and every child. */
export async function restore(args: { id: string }): Promise<Document> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data: existing, error: readError } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", args.id)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (!existing) throw new Error("Document not found");
  if ((existing as DocumentRow).user_id !== userId) throw new Error("Not authorized");

  const ids = [args.id, ...(await descendantIds(supabase, userId, args.id))];

  const { error: childError } = await supabase
    .from("documents")
    .update({ is_archived: false })
    .in("id", ids)
    .eq("user_id", userId);

  if (childError) throw new Error(childError.message);

  // Same rule as Convex: a document whose parent is still in the trash comes
  // back to the top level instead of reappearing under a deleted parent.
  let parentDocument = (existing as DocumentRow).parent_document;
  if (parentDocument) {
    const { data: parent } = await supabase
      .from("documents")
      .select("is_archived")
      .eq("id", parentDocument)
      .maybeSingle();

    if (parent?.is_archived) parentDocument = null;
  }

  const { data, error } = await supabase
    .from("documents")
    .update({ is_archived: false, parent_document: parentDocument })
    .eq("id", args.id)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error) throw new Error(error.message);

  return toDocument(data as DocumentRow);
}

/** Convex `documents.remove`: delete the document and every descendant. */
export async function remove(args: { id: string }): Promise<boolean> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data: existing, error: readError } = await supabase
    .from("documents")
    .select("id, user_id")
    .eq("id", args.id)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (!existing) throw new Error("Document not found");
  if (existing.user_id !== userId) throw new Error("Not authorized");

  const ids = [args.id, ...(await descendantIds(supabase, userId, args.id))];

  const { error } = await supabase
    .from("documents")
    .delete()
    .in("id", ids)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);

  return true;
}

/** Convex `documents.removeAll`: empty the trash. */
export async function removeAll(): Promise<boolean> {
  const { supabase, userId } = await requireUser();

  const { error } = await supabase
    .from("documents")
    .delete()
    .eq("user_id", userId)
    .eq("is_archived", true);

  if (error) throw new Error(error.message);

  return true;
}

/** Convex `documents.getTrash`. */
export async function getTrash(): Promise<Document[]> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("user_id", userId)
    .eq("is_archived", true)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data as DocumentRow[]).map(toDocument);
}

/** Convex `documents.getSearch`. */
export async function getSearch(): Promise<Document[]> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data as DocumentRow[]).map(toDocument);
}

/**
 * The projection a published page is read with. Owner-only fields (owner id,
 * favourite flag, parent link, open history) never reach a reader's browser.
 */
function publicDocument(document: Document): Document {
  return {
    ...document,
    userId: "",
    parentDocument: null,
    isFavorite: false,
    lastOpenedAt: null,
  };
}

/**
 * Convex `documents.getById`: a published, non-archived document is readable
 * by anyone, including signed-out visitors. Everything else needs the owner.
 */
export async function getById(args: { documentId: string }): Promise<Document | null> {
  args = parseArgs(getByIdArgs, args);
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", args.documentId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  // A missing row and a row RLS will not show both come back as null here.
  if (!data) return null;

  const row = data as DocumentRow;
  const document = toDocument(row);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && row.user_id === user.id) return document;

  if (row.is_published && !row.is_archived) {
    return publicDocument(document);
  }

  if (!user) throw new Error("Not authenticated");
  throw new Error("Not authorized");
}

type DocumentPatch = {
  title?: string;
  content?: string;
  coverImage?: string;
  icon?: string;
  isPublished?: boolean;
  editorFont?: string;
  fullWidth?: boolean;
  smallText?: boolean;
  showToc?: boolean;
};

function toRowPatch(patch: DocumentPatch) {
  const row: Record<string, unknown> = {};
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.content !== undefined) row.content = patch.content;
  if (patch.coverImage !== undefined) row.cover_image = patch.coverImage;
  if (patch.icon !== undefined) row.icon = patch.icon;
  if (patch.isPublished !== undefined) row.is_published = patch.isPublished;
  if (patch.editorFont !== undefined) row.editor_font = patch.editorFont;
  if (patch.fullWidth !== undefined) row.full_width = patch.fullWidth;
  if (patch.smallText !== undefined) row.small_text = patch.smallText;
  if (patch.showToc !== undefined) row.show_toc = patch.showToc;
  return row;
}

/** Convex `documents.update`. */
export async function update(
  args: { id: string } & DocumentPatch,
): Promise<Document> {
  args = parseArgs(updateArgs, args);
  const { supabase, userId } = await requireUser();
  const { id, ...patch } = args;

  const { data, error } = await supabase
    .from("documents")
    .update({ ...toRowPatch(patch), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Document not found");


  return toDocument(data as DocumentRow);
}

/** Convex `documents.removeIcon`. */
export async function removeIcon(args: { id: string }): Promise<Document> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .update({ icon: null, updated_at: new Date().toISOString() })
    .eq("id", args.id)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Document not found");


  return toDocument(data as DocumentRow);
}

/** Convex `documents.removeCoverImage`. */
export async function removeCoverImage(args: { id: string }): Promise<Document> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .update({ cover_image: null, updated_at: new Date().toISOString() })
    .eq("id", args.id)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Document not found");


  return toDocument(data as DocumentRow);
}

/** Convex `documents.reorder`. */
export async function reorder(args: {
  id: string;
  parentDocument?: string | null;
  newOrder: number;
}): Promise<boolean> {
  args = parseArgs(reorderArgs, args);
  const { supabase, userId } = await requireUser();
  const parentDocument = args.parentDocument ?? null;

  let query = supabase
    .from("documents")
    .select("id, sort_order, created_at")
    .eq("user_id", userId)
    .eq("is_archived", false);

  query = parentDocument
    ? query.eq("parent_document", parentDocument)
    : query.is("parent_document", null);

  const { data, error } = await query;

  if (error) throw new Error(error.message);

  const siblings = (data as { id: string; sort_order: number | null; created_at: string }[])
    .slice()
    .sort((a, b) => {
      if (a.sort_order === null && b.sort_order === null) return 0;
      if (a.sort_order === null) return -1;
      if (b.sort_order === null) return 1;
      return a.sort_order - b.sort_order;
    });

  const from = siblings.findIndex((sibling) => sibling.id === args.id);
  if (from === -1) return false;

  const [moved] = siblings.splice(from, 1);
  siblings.splice(args.newOrder, 0, moved);

  await Promise.all(
    siblings.map((sibling, index) =>
      supabase
        .from("documents")
        .update({ sort_order: index })
        .eq("id", sibling.id)
        .eq("user_id", userId),
    ),
  );


  return true;
}

/** Convex `documents.toggleFavorite`. */
export async function toggleFavorite(args: { id: string }): Promise<Document> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data: existing, error: readError } = await supabase
    .from("documents")
    .select("is_favorite")
    .eq("id", args.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (!existing) throw new Error("Document not found");

  const { data, error } = await supabase
    .from("documents")
    .update({ is_favorite: !existing.is_favorite })
    .eq("id", args.id)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error) throw new Error(error.message);

  return toDocument(data as DocumentRow);
}

/** Convex `documents.getFavorites`. */
export async function getFavorites(): Promise<Document[]> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .eq("is_favorite", true)
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data as DocumentRow[]).map(toDocument);
}

/** Convex `documents.duplicate`. */
export async function duplicate(args: { id: string }): Promise<string> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data: existing, error: readError } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", args.id)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (!existing) throw new Error("Document not found");
  if ((existing as DocumentRow).user_id !== userId) throw new Error("Unauthorized");

  const source = existing as DocumentRow;

  const { data, error } = await supabase
    .from("documents")
    .insert({
      user_id: userId,
      title: `${source.title} (Copy)`,
      parent_document: source.parent_document,
      content: source.content,
      cover_image: source.cover_image,
      icon: source.icon,
      editor_font: source.editor_font,
      full_width: source.full_width,
      small_text: source.small_text,
      show_toc: source.show_toc,
      is_archived: false,
      is_favorite: false,
      is_published: false,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  return data.id as string;
}

/** Convex `documents.markOpened`. */
export async function markOpened(args: { id: string }): Promise<Document> {
  args = parseArgs(idArgs, args);
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .update({ last_opened_at: new Date().toISOString() })
    .eq("id", args.id)
    .eq("user_id", userId)
    .select(DOCUMENT_COLUMNS)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Document not found");

  return toDocument(data as DocumentRow);
}

/** Convex `documents.getRecentlyOpened`. */
export async function getRecentlyOpened(): Promise<Document[]> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .eq("is_archived", false)
    .eq("is_published", false)
    .not("last_opened_at", "is", null)
    .order("last_opened_at", { ascending: false })
    .limit(4);

  if (error) throw new Error(error.message);

  return (data as DocumentRow[]).map(toDocument);
}

/** Convex `userSettings.getUserSettings`. */
export async function getUserSettings(): Promise<UserSettings> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("user_settings")
    .select("editor_font, focus_mode")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);

  return {
    editorFont: data?.editor_font ?? null,
    focusMode: data?.focus_mode ?? false,
  };
}

/** Convex `userSettings.updateUserSettings`. */
export async function updateUserSettings(
  args: UserSettings,
): Promise<UserSettings> {
  args = parseArgs(userSettingsArgs, args);
  const { supabase } = await requireUser();

  // One round trip: the RPC merges the patch into the stored row, where the
  // old read-then-upsert paid a second action and a second session lookup.
  const { data, error } = await supabase.rpc("upsert_user_settings", {
    p_editor_font: args.editorFont ?? null,
    p_focus_mode: args.focusMode ?? null,
  });

  if (error) throw new Error(error.message);

  const saved = (data ?? {}) as {
    editorFont?: string | null;
    focusMode?: boolean | null;
  };

  return {
    editorFont: saved.editorFont ?? null,
    focusMode: saved.focusMode ?? false,
  };
}

/**
 * The sidebar and the user's settings in one server action and one statement.
 * `sidebar_payload` answers the bounded note list, the favourites, the four
 * most recently opened pages (through documents_user_opened_idx) and the
 * settings row, so a page load pays one session lookup instead of two and no
 * longer ships every live page to build three lists.
 */
export async function getSidebarBootstrap(): Promise<{
  notes: Document[];
  favorites: Document[];
  recent: Document[];
  settings: UserSettings;
}> {
  const { supabase } = await requireUser();

  const { data, error } = await supabase.rpc("sidebar_payload", {
    p_limit: 300,
  });

  if (error) throw new Error(error.message);

  const payload = (data ?? {}) as {
    notes?: DocumentRow[];
    favorites?: DocumentRow[];
    recent?: DocumentRow[];
    settings?: { editorFont?: string | null; focusMode?: boolean | null } | null;
  };

  return {
    notes: (payload.notes ?? []).map(toDocument),
    favorites: (payload.favorites ?? []).map(toDocument),
    recent: (payload.recent ?? []).map(toDocument),
    settings: {
      editorFont: payload.settings?.editorFont ?? null,
      focusMode: payload.settings?.focusMode ?? false,
    },
  };
}

/**
 * The whole sidebar in one round trip. `getSidebar`, `getFavorites` and
 * `getRecentlyOpened` each cost a session lookup and a query; the sidebar
 * shows all three at once, so they are derived from a single read instead.
 * Ordering matches the individual queries exactly.
 */
export async function getSidebarLists(): Promise<{
  notes: Document[];
  favorites: Document[];
  recent: Document[];
}> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("documents")
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .eq("is_archived", false);

  if (error) throw new Error(error.message);

  const documents = (data as DocumentRow[]).map(toDocument);

  const bySidebarOrder = (a: Document, b: Document) => {
    if (a.order === null && b.order === null) {
      return b._creationTime - a._creationTime;
    }
    if (a.order === null) return -1;
    if (b.order === null) return 1;
    if (a.order !== b.order) return a.order - b.order;
    return b._creationTime - a._creationTime;
  };

  const byCreatedDesc = (a: Document, b: Document) =>
    b._creationTime - a._creationTime;

  return {
    notes: documents
      .filter((document) => document.parentDocument === null)
      .sort(bySidebarOrder),
    favorites: documents
      .filter((document) => document.isFavorite)
      .sort(byCreatedDesc),
    recent: documents
      .filter(
        (document) =>
          !document.isPublished && document.lastOpenedAt !== null,
      )
      .sort(
        (a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0),
      )
      .slice(0, 4),
  };
}
