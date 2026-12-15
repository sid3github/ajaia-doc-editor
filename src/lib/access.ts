import type { Role, ShareRole } from "./types";

/**
 * The whole permission model in one pure function, so it is easy to test and read.
 * - The owner always has the "owner" role.
 * - Anyone with a share row has that row's role.
 * - Everyone else has no access (null).
 */
export function resolveRole(
  ownerId: string,
  userId: string,
  shareRole: ShareRole | null | undefined,
): Role | null {
  if (ownerId === userId) return "owner";
  if (shareRole === "editor" || shareRole === "viewer") return shareRole;
  return null;
}

/** Owners and editors can change content and the title. */
export function canEdit(role: Role | null): boolean {
  return role === "owner" || role === "editor";
}

/** Only the owner can share, change access, or delete. */
export function canManage(role: Role | null): boolean {
  return role === "owner";
}
