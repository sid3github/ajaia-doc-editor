"use client";

import { useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { deleteDocumentAction } from "@/app/actions/documents";
import { Button } from "@/components/ui/Button";
import type { DocSummary } from "@/lib/types";
import { DocumentIcon, TrashIcon } from "./icons";
import { RelativeTime } from "./RelativeTime";

function displayTitle(title: string): string {
  return title.trim() || "Untitled document";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

function RoleBadge({ role }: { role: DocSummary["role"] }) {
  if (role === "owner") return null;
  const canEdit = role === "editor";
  return (
    <span
      className={
        canEdit
          ? "shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent"
          : "shrink-0 rounded-full border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-ink-muted"
      }
    >
      {canEdit ? "Can edit" : "Can view"}
    </span>
  );
}

/**
 * One document in a dashboard list. The whole row opens the document
 * (a stretched link); owners also get a delete control whose inline
 * confirm step names the document.
 */
export function DocumentRow({ doc }: { doc: DocSummary }) {
  const isOwner = doc.role === "owner";
  const title = displayTitle(doc.title);
  const metaId = useId();
  const confirmId = useId();
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function closeConfirm() {
    setConfirming(false);
    triggerRef.current?.focus();
  }

  return (
    <li className="group relative">
      <div className="flex items-center gap-3 px-4 py-3 transition-colors group-hover:bg-canvas/70 sm:px-5">
        {isOwner ? (
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-ink-muted"
            aria-hidden="true"
          >
            <DocumentIcon />
          </span>
        ) : (
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
            aria-hidden="true"
          >
            {initials(doc.owner.name)}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <Link
            href={`/documents/${doc.id}`}
            aria-describedby={metaId}
            className="block truncate font-medium text-ink outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
          >
            {title}
          </Link>
          <p id={metaId} className="mt-0.5 truncate text-sm text-ink-faint">
            <RelativeTime iso={doc.updatedAt} />
            {!isOwner && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-ink-muted">Owned by {doc.owner.name}</span>
              </>
            )}
          </p>
        </div>

        <RoleBadge role={doc.role} />

        {isOwner && (
          <button
            ref={triggerRef}
            type="button"
            onClick={() => (confirming ? closeConfirm() : setConfirming(true))}
            aria-label={`Delete “${title}”`}
            aria-expanded={confirming}
            aria-controls={confirming ? confirmId : undefined}
            title="Delete"
            className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-danger-soft hover:text-danger ${
              confirming ? "bg-danger-soft text-danger" : "text-ink-faint"
            }`}
          >
            <TrashIcon />
          </button>
        )}
      </div>

      {isOwner && confirming && (
        <DeleteConfirm id={confirmId} docId={doc.id} title={title} onCancel={closeConfirm} />
      )}
    </li>
  );
}

/** Inline confirm strip under the row: "Delete “X”? This can't be undone." */
function DeleteConfirm({
  id,
  docId,
  title,
  onCancel,
}: {
  id: string;
  docId: string;
  title: string;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const promptId = useId();

  function confirmDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteDocumentAction(docId);
      // On success the action revalidates /documents and this row disappears.
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div
      id={id}
      role="group"
      aria-labelledby={promptId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !pending) {
          e.stopPropagation();
          onCancel();
        }
      }}
      className="relative z-10 flex flex-col gap-2 border-t border-line bg-danger-soft/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="min-w-0">
        <p id={promptId} className="text-sm text-ink">
          Delete <span className="font-medium break-words">“{title}”</span>? This can&apos;t be
          undone.
        </p>
        {error && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2">
        {/* Focus the safe choice first. */}
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={pending} autoFocus>
          Cancel
        </Button>
        <Button size="sm" variant="danger" onClick={confirmDelete} disabled={pending}>
          {pending ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </div>
  );
}
