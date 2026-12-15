/** Quiet skeleton for the dashboard while documents load. */
function Bar({ className }: { className: string }) {
  return <div className={`rounded bg-line/70 ${className}`} />;
}

function SectionSkeleton({ rows }: { rows: number }) {
  return (
    <div>
      <Bar className="h-4 w-32" />
      <Bar className="mt-2 h-3 w-56" />
      <div className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <div className="size-9 shrink-0 rounded-md bg-line/60" />
            <div className="min-w-0 flex-1">
              <Bar className={`h-4 ${i % 2 ? "w-2/5" : "w-1/2"}`} />
              <Bar className="mt-2 h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DocumentsLoading() {
  return (
    <div
      className="mx-auto w-full max-w-4xl animate-pulse px-4 py-8 motion-reduce:animate-none sm:px-8 sm:py-12"
      role="status"
      aria-label="Loading documents"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Bar className="h-7 w-36" />
          <Bar className="mt-2 h-4 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-24 rounded-md bg-line/60" />
          <div className="h-9 w-36 rounded-md bg-line/60" />
        </div>
      </div>
      <div className="mt-10 space-y-10">
        <SectionSkeleton rows={3} />
        <SectionSkeleton rows={2} />
      </div>
    </div>
  );
}
