import Link from "next/link";

/** Shown for invalid ids and for documents the user can't open (same message on purpose). */
export default function DocumentNotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-24">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold text-ink">Document not available</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          This document doesn&apos;t exist, or you don&apos;t have access to it. If someone shared
          it with you, ask them to check the email they used.
        </p>
        <Link
          href="/documents"
          className="mt-6 inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
        >
          Back to documents
        </Link>
      </div>
    </main>
  );
}
