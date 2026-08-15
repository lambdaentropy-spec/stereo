import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function ConversationNotFound() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
      <div className="max-w-sm">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          404
        </p>
        <h1 className="mt-3 text-xl text-foreground">
          That conversation isn&rsquo;t here.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          It was deleted, or it belongs to another account.
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-6">
          <Link href="/">Start a new one</Link>
        </Button>
      </div>
    </div>
  );
}
