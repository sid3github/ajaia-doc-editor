/** Quiet skeleton in the shape of the editor: sub-header, toolbar, sheet. */
export default function Loading() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true">
      <span className="sr-only" role="status">
        Loading document…
      </span>

      <div className="border-b border-line bg-canvas">
        <div className="mx-auto flex max-w-[1080px] items-center gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
          <Bar className="h-8 w-9 sm:w-28" />
          <div className="min-w-0 flex-1 space-y-2 px-1.5 py-1">
            <Bar className="h-4 w-48 max-w-full" />
            <Bar className="h-3 w-28" />
          </div>
          <Bar className="h-8 w-20" />
        </div>
        <div className="px-3 pb-2.5 sm:px-6">
          <div className="mx-auto h-[42px] w-[340px] max-w-full rounded-lg border border-line bg-surface" />
        </div>
      </div>

      <main className="flex-1 px-3 pb-24 pt-5 sm:px-6 sm:pt-10">
        <div className="mx-auto min-h-[70vh] max-w-[760px] rounded-lg border border-line bg-surface px-5 py-8 sm:px-14 sm:py-14">
          <div className="space-y-4">
            <Bar className="h-7 w-2/3" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-[92%]" />
            <Bar className="h-4 w-4/5" />
            <div className="h-2" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-[86%]" />
          </div>
        </div>
      </main>
    </div>
  );
}

function Bar({ className }: { className: string }) {
  return <div className={`rounded bg-line/60 motion-safe:animate-pulse ${className}`} />;
}
