"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { listSharesAction, shareDocumentAction } from "@/app/actions/sharing";
import { Button } from "@/components/ui/Button";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import type { ShareEntry, ShareRole } from "@/lib/types";
import { emailSchema, firstError } from "@/lib/validation";
import { Avatar } from "./Avatar";
import { RoleSelect } from "./RoleSelect";
import { ShareRow } from "./ShareRow";

type ListState =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; shares: ShareEntry[] };

const ROLE_LABEL: Record<ShareRole, string> = { editor: "can edit", viewer: "can view" };

/**
 * Modal for managing (owner) or viewing (everyone else) who has access.
 * Native <dialog> + showModal(): focus stays inside, the page behind is inert,
 * Escape closes. Clicking the backdrop also closes. Mounted only while open,
 * so the list is fetched fresh every time.
 */
export function ShareDialog({
  documentId,
  canManage,
  onClose,
}: {
  documentId: string;
  canManage: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pressedOnBackdrop = useRef(false);
  const titleId = useId();
  const descId = useId();
  const emailId = useId();
  const emailMsgId = useId();
  const roleId = useId();

  const [list, setList] = useState<ListState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);

  // Open as a modal on mount and put focus where the user will act first.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    (canManage ? emailRef.current : closeRef.current)?.focus();
  }, [canManage]);

  // Load (or reload) the people with access.
  useEffect(() => {
    let cancelled = false;
    listSharesAction(documentId).then(
      (res) => {
        if (cancelled) return;
        setList(res.ok ? { status: "ready", shares: res.data } : { status: "error", error: res.error });
      },
      () => {
        if (!cancelled) {
          setList({ status: "error", error: "Couldn't reach the server. Check your connection." });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [documentId, reloadKey]);

  // Hide the success line after a few seconds.
  useEffect(() => {
    if (!addSuccess) return;
    const t = setTimeout(() => setAddSuccess(null), 4000);
    return () => clearTimeout(t);
  }, [addSuccess]);

  function close() {
    dialogRef.current?.close(); // fires "close" -> onClose
  }

  function retry() {
    setList({ status: "loading" });
    setReloadKey((k) => k + 1);
  }

  // Close on a click that both started and ended on the backdrop (the dialog
  // element itself, since its content fills it), not on a drag out of a field.
  function onMouseDown(e: MouseEvent<HTMLDialogElement>) {
    pressedOnBackdrop.current = e.target === e.currentTarget;
  }
  function onClick(e: MouseEvent<HTMLDialogElement>) {
    if (pressedOnBackdrop.current && e.target === e.currentTarget) close();
    pressedOnBackdrop.current = false;
  }

  function upsert(entry: ShareEntry) {
    setList((prev) => {
      if (prev.status !== "ready") return prev;
      const exists = prev.shares.some((s) => s.user.id === entry.user.id);
      return {
        status: "ready",
        shares: exists
          ? prev.shares.map((s) => (s.user.id === entry.user.id ? entry : s))
          : [...prev.shares, entry],
      };
    });
  }

  function remove(userId: string) {
    setList((prev) =>
      prev.status === "ready"
        ? { status: "ready", shares: prev.shares.filter((s) => s.user.id !== userId) }
        : prev,
    );
  }

  async function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (adding) return;
    setAddSuccess(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setAddError(firstError(parsed.error));
      emailRef.current?.focus();
      return;
    }
    setAdding(true);
    setAddError(null);
    try {
      const res = await shareDocumentAction(documentId, parsed.data, role);
      if (res.ok) {
        const existed =
          list.status === "ready" && list.shares.some((s) => s.user.id === res.data.user.id);
        if (list.status === "ready") upsert(res.data);
        else setReloadKey((k) => k + 1); // list failed earlier; fetch it now
        setEmail("");
        setAddSuccess(
          `${existed ? "Updated" : "Shared with"} ${res.data.user.name}${
            existed ? "'s access" : ""
          }: ${ROLE_LABEL[res.data.role]}.`,
        );
      } else {
        setAddError(res.error);
        emailRef.current?.focus();
      }
    } catch {
      setAddError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setAdding(false);
    }
  }

  function pickDemo(demoEmail: string) {
    setEmail(demoEmail);
    setAddError(null);
    setAddSuccess(null);
    emailRef.current?.focus();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={onClose}
      onMouseDown={onMouseDown}
      onClick={onClick}
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-lg border border-line bg-surface p-0 text-ink shadow-sm backdrop:bg-ink/30"
    >
      <div className="flex max-h-[calc(100dvh-3rem)] flex-col">
        <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-1 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold">
              {canManage ? "Share document" : "People with access"}
            </h2>
            <p id={descId} className="mt-0.5 text-sm text-ink-muted">
              {canManage
                ? "Invite people who have an account. Editors can change the text; viewers can only read."
                : "Only the owner can change who has access."}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mt-1 -mr-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>

        <div className="overflow-y-auto px-5 pt-4 pb-5 sm:px-6">
          {canManage && (
            <form onSubmit={onAdd} noValidate className="mb-6">
              <label htmlFor={emailId} className="mb-1.5 block text-sm font-medium">
                Add people
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={emailRef}
                  id={emailId}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (addError) setAddError(null);
                  }}
                  aria-invalid={addError ? true : undefined}
                  aria-describedby={emailMsgId}
                  className={`h-9 min-w-0 flex-1 rounded-md border bg-surface px-3 text-sm text-ink placeholder:text-ink-faint ${
                    addError ? "border-danger" : "border-line-strong"
                  }`}
                />
                <div className="flex gap-2">
                  <label htmlFor={roleId} className="sr-only">
                    Access level
                  </label>
                  <RoleSelect
                    id={roleId}
                    value={role}
                    onChange={setRole}
                    disabled={adding}
                    className="flex-1 sm:flex-none"
                  />
                  <Button type="submit" variant="primary" disabled={adding} className="min-w-20">
                    {adding ? "Sharing…" : "Share"}
                  </Button>
                </div>
              </div>

              <div id={emailMsgId} aria-live="polite">
                {addError && <p className="mt-2 text-sm text-danger">{addError}</p>}
                {addSuccess && <p className="mt-2 text-sm text-success">{addSuccess}</p>}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
                <span>Demo accounts:</span>
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => pickDemo(a.email)}
                    title={a.email}
                    aria-label={`Fill in ${a.name} (${a.email})`}
                    className="rounded-full border border-line bg-canvas px-2.5 py-1 text-xs text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                  >
                    {a.email}
                  </button>
                ))}
              </div>
            </form>
          )}

          <section aria-labelledby={canManage ? `${titleId}-people` : titleId}>
            {canManage && (
              <h3 id={`${titleId}-people`} className="mb-2 text-sm font-medium">
                People with access
              </h3>
            )}
            <PeopleList
              state={list}
              canManage={canManage}
              documentId={documentId}
              onRetry={retry}
              onChanged={upsert}
              onRemoved={remove}
            />
          </section>
        </div>

        <footer className="flex justify-end border-t border-line px-5 py-3 sm:px-6">
          <Button onClick={close}>Done</Button>
        </footer>
      </div>
    </dialog>
  );
}

function PeopleList({
  state,
  canManage,
  documentId,
  onRetry,
  onChanged,
  onRemoved,
}: {
  state: ListState;
  canManage: boolean;
  documentId: string;
  onRetry: () => void;
  onChanged: (entry: ShareEntry) => void;
  onRemoved: (userId: string) => void;
}) {
  if (state.status === "loading") {
    return (
      <div role="status" className="space-y-2 py-1" aria-label="Loading people with access">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3 py-1.5">
            <div className="size-8 animate-pulse rounded-full bg-canvas" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3 w-1/3 animate-pulse rounded bg-canvas" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-canvas" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-soft px-3 py-2.5">
        <p className="text-sm text-danger">{state.error}</p>
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-line">
      {canManage && (
        <li className="flex items-center gap-3 py-2.5">
          <Avatar name="You" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">You (owner)</p>
          </div>
        </li>
      )}
      {state.shares.map((entry) => (
        <ShareRow
          key={entry.user.id}
          entry={entry}
          documentId={documentId}
          canManage={canManage}
          onChanged={onChanged}
          onRemoved={onRemoved}
        />
      ))}
      {state.shares.length === 0 && (
        <li className="py-3 text-sm text-ink-muted">
          {canManage
            ? "Not shared with anyone yet. Add someone above."
            : "Only the owner has access."}
        </li>
      )}
    </ul>
  );
}
