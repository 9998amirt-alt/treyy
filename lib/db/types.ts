export type Id<_Table extends string = string> = string;

/** Convex-style alias: `Doc<"documents">` keeps working. */
export type Doc<_Table extends string = "documents"> = Document;

/**
 * A document row, shaped like the Convex document it replaces so the existing
 * components keep reading the same field names.
 */
export type Document = {
  _id: string;
  _creationTime: number;
  userId: string;
  title: string;
  parentDocument: string | null;
  content: string | null;
  coverImage: string | null;
  icon: string | null;
  isPublished: boolean;
  isArchived: boolean;
  isFavorite: boolean;
  order: number | null;
  editorFont: string | null;
  fullWidth: boolean | null;
  smallText: boolean | null;
  showToc: boolean | null;
  lastOpenedAt: number | null;
  updatedAt: number | null;
};

export type UserSettings = {
  editorFont?: string | null;
  focusMode?: boolean | null;
};

export type DocumentRow = {
  id: string;
  user_id: string;
  title: string;
  parent_document: string | null;
  /** Absent on list projections, which skip the page body. */
  content?: string | null;
  cover_image: string | null;
  icon: string | null;
  is_published: boolean;
  is_archived: boolean;
  is_favorite: boolean;
  sort_order: number | null;
  editor_font: string | null;
  full_width: boolean | null;
  small_text: boolean | null;
  show_toc: boolean | null;
  last_opened_at: string | null;
  updated_at: string | null;
  created_at: string;
};

export const DOCUMENT_COLUMNS =
  "id, user_id, title, parent_document, content, cover_image, icon, is_published, is_archived, is_favorite, sort_order, editor_font, full_width, small_text, show_toc, last_opened_at, updated_at, created_at";

/**
 * The projection a published page is read with. Owner-only fields (owner id,
 * favourite flag, parent link, open history) never reach a reader's browser.
 */
export function toPublicDocument(document: Document): Document {
  return {
    ...document,
    userId: "",
    parentDocument: null,
    isFavorite: false,
    lastOpenedAt: null,
  };
}

export function toDocument(row: DocumentRow): Document {
  return {
    _id: row.id,
    _creationTime: new Date(row.created_at).getTime(),
    userId: row.user_id,
    title: row.title,
    parentDocument: row.parent_document,
    content: row.content ?? null,
    coverImage: row.cover_image,
    icon: row.icon,
    isPublished: row.is_published,
    isArchived: row.is_archived,
    isFavorite: row.is_favorite,
    order: row.sort_order,
    editorFont: row.editor_font,
    fullWidth: row.full_width,
    smallText: row.small_text,
    showToc: row.show_toc,
    lastOpenedAt: row.last_opened_at
      ? new Date(row.last_opened_at).getTime()
      : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : null,
  };
}
