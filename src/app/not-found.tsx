import Link from "next/link";
import { BrandMark } from "@/components/shell/AppHeader";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm text-center">
        <BrandMark className="mx-auto size-9" />
        <h1 className="mt-5 text-xl font-semibold tracking-tight text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          This page doesn&apos;t exist, or the document was deleted or isn&apos;t shared with you.
        </p>
        <Link
          href="/documents"
          className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-accent px-3.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
        >
          Back to documents
        </Link>
      </div>
    </main>
  );
}
