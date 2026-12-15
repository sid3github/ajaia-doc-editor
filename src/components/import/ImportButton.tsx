"use client";

import { useId, useRef, useState, useTransition, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { importDocumentAction } from "@/app/actions/import";
import { Button } from "@/components/ui/Button";
import { fileToDoc, ImportError } from "@/lib/import";
import { UPLOAD_ACCEPT } from "@/lib/validation";

function UploadIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

/**
 * "Import file": pick (or drop) a .txt, .md or .docx file. It is converted in
 * the browser, saved as a new document, and opened. Stays "Importing…" until
 * the editor loads.
 */
export function ImportButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const captionId = useId();
  const errorId = useId();

  function importFile(file: File) {
    setError(null);
    startTransition(async () => {
      try {
        const { title, content } = await fileToDoc(file);
        const result = await importDocumentAction({ title, content });
        if (result.ok) {
          router.push(`/documents/${result.data.id}`);
        } else {
          setError(result.error);
        }
      } catch (err) {
        setError(
          err instanceof ImportError ? err.message : "Couldn't import this file. Please try again.",
        );
      }
    });
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so choosing the same file again still fires a change event.
    event.target.value = "";
    if (file) importFile(file);
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    if (pending || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (pending) return;
    const file = event.dataTransfer.files[0];
    if (file) importFile(file);
  }

  return (
    <div
      className="flex flex-col items-end gap-1.5"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={UPLOAD_ACCEPT}
        onChange={onChange}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />
      <Button
        variant="secondary"
        onClick={() => inputRef.current?.click()}
        disabled={pending}
        aria-describedby={error ? `${captionId} ${errorId}` : captionId}
        className={dragging ? "ring-2 ring-accent ring-offset-2 ring-offset-canvas" : ""}
      >
        <UploadIcon />
        {pending ? "Importing…" : dragging ? "Drop to import" : "Import file"}
      </Button>
      <p id={captionId} className="text-xs text-ink-faint">
        Supports .txt, .md, .docx · up to 2 MB
      </p>
      {error && (
        <div
          id={errorId}
          role="alert"
          className="flex max-w-72 items-start gap-2 rounded-md bg-danger-soft px-2.5 py-1.5 text-xs text-danger"
        >
          <p className="min-w-0 flex-1">{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss import error"
            className="-mr-1 rounded px-1 leading-none hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-danger"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
