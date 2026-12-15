"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { createDocument } from "@/server/documents";
import { AppError, toActionResult } from "@/server/errors";
import { isValidEditorDoc, lastRejectionReason } from "@/lib/import/schema-check";
import type { ActionResult, DocContent } from "@/lib/types";
import { CONTENT_MAX_BYTES, docContentSchema, firstError, titleSchema } from "@/lib/validation";

/**
 * Saves a file that was converted in the browser (see `@/lib/import`) as a new
 * document owned by the current user. The browser is not trusted: the title,
 * the JSON shape, its size and its node types are all checked again here.
 */
export async function importDocumentAction(input: {
  title: string;
  content: DocContent;
}): Promise<ActionResult<{ id: string }>> {
  return toActionResult(async () => {
    const user = await requireUser();

    const title = titleSchema.safeParse(input?.title);
    if (!title.success) throw new AppError(firstError(title.error));

    const content = docContentSchema.safeParse(input?.content);
    if (!content.success) {
      const tooLarge = JSON.stringify(input?.content ?? null).length > CONTENT_MAX_BYTES;
      throw new AppError(
        tooLarge ? firstError(content.error) : "This file couldn't be converted into a document.",
      );
    }
    if (!isValidEditorDoc(content.data)) {
      console.warn("[import] rejected document:", lastRejectionReason());
      throw new AppError("This file couldn't be converted into a document.");
    }

    const { id } = await createDocument(user.id, { title: title.data, content: content.data });
    revalidatePath("/documents");
    return { id };
  });
}
