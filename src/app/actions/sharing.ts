"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { listShares, revokeShare, shareDocument } from "@/server/documents";
import { AppError, toActionResult } from "@/server/errors";
import type { ActionResult, ShareEntry, ShareRole } from "@/lib/types";
import { documentIdSchema, emailSchema, firstError, shareRoleSchema } from "@/lib/validation";
import { z } from "zod";

const userIdSchema = z.string().trim().min(1, "Invalid user id.");

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(firstError(result.error));
  return result.data;
}

/** Everyone the document is shared with (the owner is not included). Any role may read it. */
export async function listSharesAction(documentId: string): Promise<ActionResult<ShareEntry[]>> {
  return toActionResult(async () => {
    const user = await requireUser();
    const id = parse(documentIdSchema, documentId);
    return listShares(id, user.id);
  });
}

/** Share with an existing account by email, or change their role. Owner only. */
export async function shareDocumentAction(
  documentId: string,
  email: string,
  role: ShareRole,
): Promise<ActionResult<ShareEntry>> {
  return toActionResult(async () => {
    const user = await requireUser();
    const id = parse(documentIdSchema, documentId);
    const cleanEmail = parse(emailSchema, email);
    const cleanRole = parse(shareRoleSchema, role);
    const entry = await shareDocument(id, user.id, cleanEmail, cleanRole);
    revalidatePath("/documents");
    return entry;
  });
}

/** Remove someone's access. Owner only. */
export async function revokeShareAction(
  documentId: string,
  userId: string,
): Promise<ActionResult> {
  return toActionResult(async () => {
    const user = await requireUser();
    const id = parse(documentIdSchema, documentId);
    const targetId = parse(userIdSchema, userId);
    await revokeShare(id, user.id, targetId);
    revalidatePath("/documents");
    return undefined;
  });
}
