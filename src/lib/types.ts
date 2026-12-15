/** Shared types: the contract between the data layer, server actions and UI. */

export type Role = "owner" | "editor" | "viewer";
export type ShareRole = Exclude<Role, "owner">;

/** TipTap / ProseMirror JSON. Kept loose on purpose; validated by `docContentSchema`. */
export type DocContent = {
  type: "doc";
  content?: Array<Record<string, unknown>>;
};

export type UserSummary = {
  id: string;
  email: string;
  name: string;
};

/** A row on the dashboard. */
export type DocSummary = {
  id: string;
  title: string;
  updatedAt: string; // ISO
  role: Role;
  owner: UserSummary;
};

/** A document opened in the editor. */
export type DocDetail = DocSummary & {
  content: DocContent;
};

export type ShareEntry = {
  user: UserSummary;
  role: ShareRole;
  createdAt: string; // ISO
};

/**
 * Every server action returns this instead of throwing, so the UI can show
 * a readable message. `error` is safe to display to the user.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export const EMPTY_DOC: DocContent = { type: "doc", content: [{ type: "paragraph" }] };

/**
 * TipTap's getJSON() can contain objects that aren't plain (e.g. node attrs).
 * React sends those to server actions as opaque references the server can't
 * read, so always pass a plain-JSON copy across the network boundary.
 */
export function toPlainDoc(doc: unknown): DocContent {
  return JSON.parse(JSON.stringify(doc)) as DocContent;
}
