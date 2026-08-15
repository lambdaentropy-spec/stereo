"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export default function ChatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[chat] render failed", error);
  }, [error]);

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
      <div className="max-w-md">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-destructive">
          Something broke
        </p>
        <h1 className="mt-3 text-xl text-foreground">
          This page didn&rsquo;t load.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your conversations are saved, so nothing was lost. Try again, and if
          it keeps happening, reload the page.
        </p>
        {error.digest ? (
          <p className="mt-4 font-mono text-[11px] text-muted-foreground">
            ref {error.digest}
          </p>
        ) : null}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-6"
          onClick={reset}
        >
          Try again
        </Button>
      </div>
    </div>
  );
}
