"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { requireUser } from "@/server/auth";
import { renameDocument, saveContent } from "@/server/documents";
import { AppError, toActionResult } from "@/server/errors";
import type { ActionResult, DocContent } from "@/lib/types";
import { isValidEditorDoc, lastRejectionReason } from "@/lib/import/schema-check";
import { docContentSchema, documentIdSchema, firstError, titleSchema } from "@/lib/validation";

/** Parses input or throws an AppError with a readable message. */
function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(firstError(result.error));
  return result.data;
}

/** Autosave target. The data layer rejects viewers and people without access. */
export async function saveContentAction(
  id: string,
  content: DocContent,
): Promise<ActionResult<{ updatedAt: string }>> {
  return toActionResult(async () => {
    const user = await requireUser();
    const documentId = parse(documentIdSchema, id);
    const doc = parse(docContentSchema, content);
    // Same check as import: only node/mark types the editor supports can be stored.
    if (!isValidEditorDoc(doc)) {
      console.warn("[saveContent] rejected document:", lastRejectionReason());
      throw new AppError("This document contains content the editor can't save.");
    }
    return saveContent(documentId, user.id, doc);
  });
}

export async function renameDocumentAction(
  id: string,
  title: string,
): Promise<ActionResult<{ updatedAt: string }>> {
  return toActionResult(async () => {
    const user = await requireUser();
    const documentId = parse(documentIdSchema, id);
    const cleanTitle = parse(titleSchema, title);
    const result = await renameDocument(documentId, user.id, cleanTitle);
    revalidatePath("/documents");
    revalidatePath(`/documents/${documentId}`);
    return result;
  });
}
