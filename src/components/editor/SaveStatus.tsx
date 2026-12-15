"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { SaveState } from "./useAutosave";

const TICK_MS = 15_000;

function subscribeClock(onChange: () => void) {
  const id = setInterval(onChange, TICK_MS);
  return () => clearInterval(id);
}

/**
 * Current time, bucketed so the snapshot is stable between renders.
 * Null during SSR and hydration so server and client markup match.
 */
function useNow(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / TICK_MS) * TICK_MS,
    () => null,
  );
}

function formatSaved(iso: string, now: number): string {
  const date = new Date(iso);
  const diff = now - date.getTime();
  if (diff < 45_000) return "Saved just now";
  if (diff < 60 * 60_000) return `Saved ${Math.max(1, Math.round(diff / 60_000))} min ago`;
  const sameDay = date.toDateString() === new Date(now).toDateString();
  if (sameDay) {
    return `Saved at ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  }
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return `Saved ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  })}`;
}

/** "Saving…", "Saved 2 min ago", "Unsaved changes" or "Couldn't save · Retry". */
export function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const now = useNow();

  let content: ReactNode;
  if (state.saving) {
    content = (
      <>
        <Dot className="bg-ink-faint motion-safe:animate-pulse" />
        Saving…
      </>
    );
  } else if (state.error) {
    content = (
      <>
        <Dot className="bg-danger" />
        <span role="alert" className="text-danger">
          Couldn&apos;t save
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="rounded font-medium text-accent underline-offset-2 hover:underline"
        >
          Retry
        </button>
      </>
    );
  } else if (state.dirty) {
    content = (
      <>
        <Dot className="bg-warning" />
        Unsaved changes
      </>
    );
  } else {
    const absolute = new Date(state.lastSavedAt);
    content = (
      <>
        <Dot className="bg-success" />
        <span title={now === null ? undefined : `Last saved ${absolute.toLocaleString()}`}>
          {now === null ? "Saved" : formatSaved(state.lastSavedAt, now)}
        </span>
      </>
    );
  }

  // Not a live region: autosave changes this every few seconds. Errors use role="alert".
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-faint">
      {content}
    </span>
  );
}

function Dot({ className }: { className: string }) {
  return <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${className}`} />;
}
