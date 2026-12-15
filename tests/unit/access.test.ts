import { describe, expect, it } from "vitest";
import { canEdit, canManage, resolveRole } from "@/lib/access";
import type { Role } from "@/lib/types";

const OWNER = "user_owner";
const OTHER = "user_other";

describe("resolveRole", () => {
  it("gives the owner the owner role", () => {
    expect(resolveRole(OWNER, OWNER, null)).toBe("owner");
  });

  it("keeps the owner as owner even if a share row also exists for them", () => {
    // A stray share row must never downgrade the owner.
    expect(resolveRole(OWNER, OWNER, "viewer")).toBe("owner");
    expect(resolveRole(OWNER, OWNER, "editor")).toBe("owner");
  });

  it("gives a shared user the role from their share row", () => {
    expect(resolveRole(OWNER, OTHER, "editor")).toBe("editor");
    expect(resolveRole(OWNER, OTHER, "viewer")).toBe("viewer");
  });

  it("gives a stranger no access", () => {
    expect(resolveRole(OWNER, OTHER, null)).toBeNull();
    expect(resolveRole(OWNER, OTHER, undefined)).toBeNull();
  });

  it("ignores an unexpected share role value instead of granting access", () => {
    // e.g. a bad value coming back from the database
    expect(resolveRole(OWNER, OTHER, "owner" as never)).toBeNull();
  });
});

describe("permission matrix", () => {
  const cases: Array<{ role: Role | null; edit: boolean; manage: boolean }> = [
    { role: "owner", edit: true, manage: true },
    { role: "editor", edit: true, manage: false },
    { role: "viewer", edit: false, manage: false },
    { role: null, edit: false, manage: false },
  ];

  it.each(cases)("$role: canEdit=$edit, canManage=$manage", ({ role, edit, manage }) => {
    expect(canEdit(role)).toBe(edit);
    expect(canManage(role)).toBe(manage);
  });

  it("a viewer cannot edit", () => {
    expect(canEdit(resolveRole(OWNER, OTHER, "viewer"))).toBe(false);
  });

  it("an editor can edit but cannot share, change access or delete", () => {
    const role = resolveRole(OWNER, OTHER, "editor");
    expect(canEdit(role)).toBe(true);
    expect(canManage(role)).toBe(false);
  });

  it("a stranger can neither edit nor manage", () => {
    const role = resolveRole(OWNER, OTHER, null);
    expect(canEdit(role)).toBe(false);
    expect(canManage(role)).toBe(false);
  });
});
