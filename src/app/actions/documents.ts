"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { createDocument, deleteDocument } from "@/server/documents";
import { AppError, toActionResult } from "@/server/errors";
import type { ActionResult } from "@/lib/types";
import { documentIdSchema, firstError } from "@/lib/validation";

/** Creates an empty "Untitled document" owned by the current user. */
export async function createDocumentAction(): Promise<ActionResult<{ id: string }>> {
  return toActionResult(async () => {
    const user = await requireUser();
    const { id } = await createDocument(user.id, { title: "Untitled document" });
    revalidatePath("/documents");
    return { id };
  });
}

/** Deletes a document. Owner only; the data layer enforces it. */
export async function deleteDocumentAction(id: string): Promise<ActionResult> {
  return toActionResult(async () => {
    const user = await requireUser();
    const parsed = documentIdSchema.safeParse(id);
    if (!parsed.success) throw new AppError(firstError(parsed.error));
    await deleteDocument(parsed.data, user.id);
    revalidatePath("/documents");
    return undefined;
  });
}
