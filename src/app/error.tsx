"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const [retrying, startRetry] = useTransition();

  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div role="alert" className="w-full max-w-sm text-center">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Something went wrong</h1>
        <p className="mt-2 text-sm text-ink-muted">
          This page hit an unexpected problem. Try again, or head back to your documents.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="primary"
            disabled={retrying}
            onClick={() => startRetry(() => retry())}
          >
            {retrying ? "Trying again…" : "Try again"}
          </Button>
          <Link
            href="/documents"
            className="inline-flex h-9 items-center justify-center rounded-md border border-line-strong bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:bg-canvas"
          >
            Back to documents
          </Link>
        </div>
        {digest ? <p className="mt-6 font-mono text-xs text-ink-faint">Reference: {digest}</p> : null}
      </div>
    </main>
  );
}
