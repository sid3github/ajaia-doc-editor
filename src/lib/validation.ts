import { z } from "zod";

export const TITLE_MAX = 200;
/** Max size of a saved document's JSON, in bytes (about 1 MB). */
export const CONTENT_MAX_BYTES = 1_000_000;
/** Max size of an uploaded file. */
export const UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const UPLOAD_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const UPLOAD_ACCEPT = ".txt,.md,.markdown,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const documentIdSchema = z.uuid({ message: "Invalid document id." });

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title can't be empty.")
  .max(TITLE_MAX, `Title must be ${TITLE_MAX} characters or fewer.`);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email address." }));

export const shareRoleSchema = z.enum(["editor", "viewer"]);

/** Shape check for TipTap JSON plus a size cap. Node-level validity is enforced by the editor schema. */
export const docContentSchema = z
  .object({
    type: z.literal("doc"),
    content: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .refine((v) => JSON.stringify(v).length <= CONTENT_MAX_BYTES, {
    message: "Document is too large to save (limit about 1 MB).",
  });

/** First error message of a failed parse, for user display. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input.";
}
