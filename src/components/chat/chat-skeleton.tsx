/**
 * Shown while a conversation's messages load. Deliberately not a spinner: the
 * shape of a transcript is known, so the wait reads as the page arriving rather
 * than as nothing happening.
 */
export function ChatSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-busy="true">
      <div className="flex-1 overflow-hidden">
        <div className="mx-auto w-full max-w-3xl px-6 pb-10 pt-16 md:pt-10">
          <p className="sr-only" role="status">
            Loading conversation
          </p>
          <div className="space-y-8 motion-safe:animate-pulse">
            <div className="flex justify-end">
              <div className="h-11 w-2/5 rounded border border-border bg-surface-raised" />
            </div>
            <div className="space-y-2 border-l-2 border-rail pl-5">
              <div className="h-4 w-full rounded-sm bg-surface-raised" />
              <div className="h-4 w-11/12 rounded-sm bg-surface-raised" />
              <div className="h-4 w-3/5 rounded-sm bg-surface-raised" />
            </div>
            <div className="flex justify-end">
              <div className="h-11 w-1/3 rounded border border-border bg-surface-raised" />
            </div>
            <div className="space-y-2 border-l-2 border-rail pl-5">
              <div className="h-4 w-10/12 rounded-sm bg-surface-raised" />
              <div className="h-4 w-2/5 rounded-sm bg-surface-raised" />
            </div>
          </div>
        </div>
      </div>
      <div className="shrink-0">
        <div className="mx-auto w-full max-w-3xl px-6 py-4">
          <div className="h-[92px] rounded border border-border bg-surface-raised" />
        </div>
      </div>
    </div>
  );
}
