"use client";

import { useId, useRef, useState } from "react";
import { renameDocumentAction } from "@/app/actions/editor";
import { TITLE_MAX, firstError, titleSchema } from "@/lib/validation";

const NETWORK_ERROR = "Couldn't reach the server. Check your connection.";
const titleClass = "text-base font-semibold tracking-[-0.01em] text-ink sm:text-[17px]";

/**
 * The document title as an inline input that reads like plain text.
 * Saves on blur or Enter, Escape reverts. Viewers get plain text.
 */
export function TitleField({
  documentId,
  initialTitle,
  editable,
  onCommitted,
}: {
  documentId: string;
  initialTitle: string;
  editable: boolean;
  /** Called after Enter/Escape so focus can move on (e.g. into the document). */
  onCommitted?: () => void;
}) {
  const [value, setValue] = useState(initialTitle);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Event handlers read these, so they must not lag a render behind (Enter, then blur).
  const savedRef = useRef(initialTitle);
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const skipBlurRef = useRef(false);
  const errorId = useId();

  if (!editable) {
    return (
      <h1 className={`${titleClass} truncate px-1.5`} title={initialTitle}>
        {initialTitle}
      </h1>
    );
  }

  async function commit(raw: string): Promise<boolean> {
    if (inFlightRef.current) await inFlightRef.current;
    const parsed = titleSchema.safeParse(raw);
    if (!parsed.success) {
      setError(firstError(parsed.error));
      return false;
    }
    const next = parsed.data;
    setValue(next);
    if (next === savedRef.current) {
      setError(null);
      return true;
    }
    setPending(true);
    setError(null);
    const request = (async () => {
      try {
        const result = await renameDocumentAction(documentId, next);
        if (!result.ok) {
          setError(result.error);
          return false;
        }
        savedRef.current = next;
        return true;
      } catch {
        setError(NETWORK_ERROR);
        return false;
      } finally {
        setPending(false);
        inFlightRef.current = null;
      }
    })();
    inFlightRef.current = request;
    return request;
  }

  function revert() {
    setValue(savedRef.current);
    setError(null);
  }

  const tooLong = value.trim().length > TITLE_MAX;
  const shownError = error ?? (tooLong ? `Title must be ${TITLE_MAX} characters or fewer.` : null);

  return (
    <div className="relative min-w-0">
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (error) setError(null);
        }}
        onFocus={() => {
          skipBlurRef.current = false;
        }}
        onBlur={(e) => {
          if (skipBlurRef.current) {
            skipBlurRef.current = false;
            return;
          }
          void commit(e.currentTarget.value);
        }}
        onKeyDown={async (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (await commit(e.currentTarget.value)) onCommitted?.();
          } else if (e.key === "Escape") {
            e.preventDefault();
            revert();
            skipBlurRef.current = true;
            if (onCommitted) onCommitted();
            else e.currentTarget.blur();
          }
        }}
        aria-label="Document title"
        aria-invalid={shownError ? true : undefined}
        aria-describedby={shownError ? errorId : undefined}
        placeholder="Untitled document"
        spellCheck={false}
        autoComplete="off"
        className={`${titleClass} block h-8 w-full min-w-0 truncate rounded-md border bg-transparent px-1.5 outline-none transition-colors placeholder:text-ink-faint hover:border-line focus:border-line-strong focus:bg-surface ${
          shownError ? "border-danger/60 hover:border-danger/60 focus:border-danger" : "border-transparent"
        } ${pending ? "opacity-60" : ""}`}
      />
      {shownError && (
        <p
          id={errorId}
          role="alert"
          className="absolute left-1.5 top-full z-10 mt-1 max-w-[min(28rem,80vw)] rounded-md border border-danger/30 bg-danger-soft px-2 py-1 text-xs text-danger shadow-sm"
        >
          {shownError}
        </p>
      )}
    </div>
  );
}
