import type { ReactNode } from "react";
import type { DocSummary } from "@/lib/types";
import { DocumentRow } from "./DocumentRow";

/**
 * A titled list of documents ("My documents" / "Shared with me"),
 * with its own empty state.
 */
export function DocumentSection({
  id,
  title,
  description,
  icon,
  docs,
  empty,
}: {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
  docs: DocSummary[];
  empty: { title: string; body: string };
}) {
  const headingId = `${id}-heading`;
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id={headingId} className="flex items-center gap-2 text-base font-semibold text-ink">
            <span className="text-ink-faint">{icon}</span>
            {title}
            {docs.length > 0 && (
              <span className="rounded-full bg-surface px-2 py-px text-xs font-medium text-ink-muted ring-1 ring-line">
                <span className="sr-only">(</span>
                {docs.length}
                <span className="sr-only"> {docs.length === 1 ? "document" : "documents"})</span>
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-sm text-ink-faint">{description}</p>
        </div>
      </div>

      {docs.length > 0 ? (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {docs.map((doc) => (
            <DocumentRow key={doc.id} doc={doc} />
          ))}
        </ul>
      ) : (
        <div className="rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
          <p className="text-sm font-medium text-ink">{empty.title}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">{empty.body}</p>
        </div>
      )}
    </section>
  );
}
