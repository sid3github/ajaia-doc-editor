"use client";

import { useState } from "react";
import { revokeShareAction, shareDocumentAction } from "@/app/actions/sharing";
import { Button } from "@/components/ui/Button";
import type { ShareEntry, ShareRole } from "@/lib/types";
import { Avatar } from "./Avatar";
import { RoleSelect } from "./RoleSelect";

const NETWORK_ERROR = "Couldn't reach the server. Try again.";

/** One person with access. Owners can change the role or remove them. */
export function ShareRow({
  entry,
  documentId,
  canManage,
  onChanged,
  onRemoved,
}: {
  entry: ShareEntry;
  documentId: string;
  canManage: boolean;
  onChanged: (entry: ShareEntry) => void;
  onRemoved: (userId: string) => void;
}) {
  const [pending, setPending] = useState<"role" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { user, role } = entry;

  async function changeRole(next: ShareRole) {
    if (next === role || pending) return;
    setPending("role");
    setError(null);
    try {
      const res = await shareDocumentAction(documentId, user.email, next);
      if (res.ok) onChanged(res.data);
      else setError(res.error);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(null);
    }
  }

  async function removeAccess() {
    if (pending) return;
    setPending("remove");
    setError(null);
    try {
      const res = await revokeShareAction(documentId, user.id);
      if (res.ok) {
        onRemoved(user.id); // unmounts this row
        return;
      }
      setError(res.error);
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(null);
  }

  return (
    <li className="py-2.5" aria-busy={pending ? true : undefined}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
          <Avatar name={user.name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
        </div>

        {canManage ? (
          <div className="ml-11 flex items-center gap-2 sm:ml-0">
            <RoleSelect
              value={role}
              onChange={changeRole}
              disabled={pending !== null}
              aria-label={`Access for ${user.name}`}
              className="h-8"
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={removeAccess}
              disabled={pending !== null}
              aria-label={`Remove ${user.name}`}
              className="hover:text-danger"
            >
              {pending === "remove" ? "Removing…" : "Remove"}
            </Button>
          </div>
        ) : (
          <span className="text-sm text-ink-muted">{role === "editor" ? "Can edit" : "Can view"}</span>
        )}
      </div>

      {pending === "role" && (
        <p role="status" className="mt-1.5 ml-11 text-xs text-ink-faint">
          Saving…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1.5 ml-11 text-xs text-danger">
          {error}
        </p>
      )}
    </li>
  );
}
