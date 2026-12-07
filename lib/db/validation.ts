import { z } from "zod";

/**
 * Every server action validates its arguments here before touching the
 * database. Server actions are public HTTP endpoints: the types in the
 * signature disappear at runtime, so the checks have to exist here.
 */

const uuid = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "not a valid id",
  );

const title = z
  .string()
  .trim()
  .min(1, "title cannot be empty")
  .max(300, "title is longer than 300 characters");

// BlockNote stores the whole page as JSON text; 1 MB is the ceiling we accept.
const content = z.string().max(1_000_000, "page is larger than 1 MB");

const coverImage = z.string().max(2048, "cover is too long");
const icon = z.string().max(32, "icon is too long");
const font = z.string().max(64, "font name is too long");

export const idArgs = z.object({ id: uuid });

export const getByIdArgs = z.object({ documentId: uuid });

export const sidebarArgs = z.object({
  parentDocument: uuid.nullish(),
});

export const createArgs = z.object({
  title,
  parentDocument: uuid.nullish(),
});

export const updateArgs = z.object({
  id: uuid,
  title: title.optional(),
  content: content.optional(),
  coverImage: coverImage.optional(),
  icon: icon.optional(),
  isPublished: z.boolean().optional(),
  editorFont: font.optional(),
  fullWidth: z.boolean().optional(),
  smallText: z.boolean().optional(),
  showToc: z.boolean().optional(),
});

export const reorderArgs = z.object({
  id: uuid,
  parentDocument: uuid.nullish(),
  newOrder: z.number().int().min(0).max(10_000),
});

export const userSettingsArgs = z.object({
  editorFont: font.nullish(),
  focusMode: z.boolean().nullish(),
});

/** Parses or throws a short, client-safe error naming the bad field. */
export function parseArgs<Schema extends z.ZodTypeAny>(
  schema: Schema,
  value: unknown,
): z.output<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? issue.path.join(".") : "input";
    throw new Error(`Invalid ${where}: ${issue?.message ?? "bad value"}`);
  }
  return result.data;
}
