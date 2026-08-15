import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-10">
      <div className="max-w-sm">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          404
        </p>
        <h1 className="mt-3 text-xl text-foreground">
          Nothing at this address.
        </h1>
        <Button asChild variant="secondary" size="sm" className="mt-6">
          <Link href="/">Back to chat</Link>
        </Button>
      </div>
    </main>
  );
}
