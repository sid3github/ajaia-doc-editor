import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { canEdit, canManage, resolveRole } from "@/lib/access";
import type {
  DocContent,
  DocDetail,
  DocSummary,
  Role,
  ShareEntry,
  ShareRole,
  UserSummary,
} from "@/lib/types";
import { EMPTY_DOC } from "@/lib/types";
import { AppError } from "./errors";

/**
 * Data layer. Every function takes the acting user's id and checks access
 * itself, so no caller can skip the permission check.
 * "Not found" and "no access" return the same message on purpose, so a user
 * can't probe which document ids exist.
 */

const { documents, documentShares, users } = schema;
const NOT_FOUND = "This document doesn't exist or you don't have access to it.";

type Access = { role: Role; ownerId: string };

async function getAccess(documentId: string, userId: string): Promise<Access | null> {
  const [row] = await db
    .select({ ownerId: documents.ownerId, shareRole: documentShares.role })
    .from(documents)
    .leftJoin(
      documentShares,
      and(eq(documentShares.documentId, documents.id), eq(documentShares.userId, userId)),
    )
    .where(eq(documents.id, documentId))
    .limit(1);
  if (!row) return null;
  const role = resolveRole(row.ownerId, userId, row.shareRole);
  return role ? { role, ownerId: row.ownerId } : null;
}

async function requireRole(
  documentId: string,
  userId: string,
  check: (role: Role) => boolean,
  deniedMessage: string,
): Promise<Access> {
  const access = await getAccess(documentId, userId);
  if (!access) throw new AppError(NOT_FOUND);
  if (!check(access.role)) throw new AppError(deniedMessage);
  return access;
}

/** Owned and shared documents for the dashboard, newest first. */
export async function listDocuments(
  user: UserSummary,
): Promise<{ owned: DocSummary[]; shared: DocSummary[] }> {
  const ownedRows = await db
    .select({ id: documents.id, title: documents.title, updatedAt: documents.updatedAt })
    .from(documents)
    .where(eq(documents.ownerId, user.id))
    .orderBy(desc(documents.updatedAt));

  const sharedRows = await db
    .select({
      id: documents.id,
      title: documents.title,
      updatedAt: documents.updatedAt,
      role: documentShares.role,
      ownerId: users.id,
      ownerEmail: users.email,
      ownerName: users.name,
    })
    .from(documentShares)
    .innerJoin(documents, eq(documents.id, documentShares.documentId))
    .innerJoin(users, eq(users.id, documents.ownerId))
    .where(eq(documentShares.userId, user.id))
    .orderBy(desc(documents.updatedAt));

  return {
    owned: ownedRows.map((r) => ({
      id: r.id,
      title: r.title,
      updatedAt: r.updatedAt.toISOString(),
      role: "owner" as const,
      owner: user,
    })),
    shared: sharedRows.map((r) => ({
      id: r.id,
      title: r.title,
      updatedAt: r.updatedAt.toISOString(),
      role: r.role,
      owner: { id: r.ownerId, email: r.ownerEmail, name: r.ownerName },
    })),
  };
}

/** A document with content, or null when missing or not accessible. */
export async function getDocument(documentId: string, userId: string): Promise<DocDetail | null> {
  const access = await getAccess(documentId, userId);
  if (!access) return null;
  const [row] = await db
    .select({
      id: documents.id,
      title: documents.title,
      content: documents.content,
      updatedAt: documents.updatedAt,
      ownerId: users.id,
      ownerEmail: users.email,
      ownerName: users.name,
    })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.ownerId))
    .where(eq(documents.id, documentId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    content: row.content as DocContent,
    updatedAt: row.updatedAt.toISOString(),
    role: access.role,
    owner: { id: row.ownerId, email: row.ownerEmail, name: row.ownerName },
  };
}

export async function createDocument(
  userId: string,
  input: { title?: string; content?: DocContent } = {},
): Promise<{ id: string }> {
  const [row] = await db
    .insert(documents)
    .values({
      ownerId: userId,
      title: input.title ?? "Untitled document",
      content: input.content ?? EMPTY_DOC,
    })
    .returning({ id: documents.id });
  return row;
}

export async function renameDocument(documentId: string, userId: string, title: string) {
  await requireRole(documentId, userId, canEdit, "You have view-only access to this document.");
  const [row] = await db
    .update(documents)
    .set({ title, updatedAt: new Date() })
    .where(eq(documents.id, documentId))
    .returning({ updatedAt: documents.updatedAt });
  return { updatedAt: row.updatedAt.toISOString() };
}

export async function saveContent(documentId: string, userId: string, content: DocContent) {
  await requireRole(documentId, userId, canEdit, "You have view-only access to this document.");
  const [row] = await db
    .update(documents)
    .set({ content, updatedAt: new Date() })
    .where(eq(documents.id, documentId))
    .returning({ updatedAt: documents.updatedAt });
  return { updatedAt: row.updatedAt.toISOString() };
}

export async function deleteDocument(documentId: string, userId: string) {
  await requireRole(documentId, userId, canManage, "Only the owner can delete this document.");
  await db.delete(documents).where(eq(documents.id, documentId));
}

/** People with access (excluding the owner). Visible to anyone with access. */
export async function listShares(documentId: string, userId: string): Promise<ShareEntry[]> {
  await requireRole(documentId, userId, () => true, NOT_FOUND);
  const rows = await db
    .select({
      role: documentShares.role,
      createdAt: documentShares.createdAt,
      id: users.id,
      email: users.email,
      name: users.name,
    })
    .from(documentShares)
    .innerJoin(users, eq(users.id, documentShares.userId))
    .where(eq(documentShares.documentId, documentId))
    .orderBy(documentShares.createdAt);
  return rows.map((r) => ({
    user: { id: r.id, email: r.email, name: r.name },
    role: r.role,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Grant (or change) access by email. Owner only. */
export async function shareDocument(
  documentId: string,
  userId: string,
  email: string,
  role: ShareRole,
): Promise<ShareEntry> {
  const access = await requireRole(
    documentId,
    userId,
    canManage,
    "Only the owner can share this document.",
  );
  const [target] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (!target) {
    throw new AppError(
      `No account found for ${email}. They need to sign in once before you can share with them.`,
    );
  }
  if (target.id === access.ownerId) throw new AppError("You already own this document.");

  const [row] = await db
    .insert(documentShares)
    .values({ documentId, userId: target.id, role })
    .onConflictDoUpdate({
      target: [documentShares.documentId, documentShares.userId],
      set: { role },
    })
    .returning({ role: documentShares.role, createdAt: documentShares.createdAt });
  return { user: target, role: row.role, createdAt: row.createdAt.toISOString() };
}

/** Remove someone's access. Owner only. */
export async function revokeShare(documentId: string, userId: string, targetUserId: string) {
  await requireRole(documentId, userId, canManage, "Only the owner can change access.");
  await db
    .delete(documentShares)
    .where(
      and(eq(documentShares.documentId, documentId), eq(documentShares.userId, targetUserId)),
    );
}
