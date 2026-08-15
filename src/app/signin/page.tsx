import { ArrowUpRight } from "lucide-react";
import { redirect } from "next/navigation";

import { auth, signIn } from "@/auth";
import { Button } from "@/components/ui/button";

const SOURCE_URL = "https://github.com/lambdaentropy-spec/stereo";

/**
 * Landing page, for anyone who is not signed in.
 *
 * Structured the way developer tool pages are: a plain statement of what the
 * thing is, then one wide view of the real product to confirm it, then the
 * details, then the stack. No slogan, and no claim the project does not earn.
 *
 * The hero view is the live compare layout rendered in HTML rather than a
 * screenshot. It stays sharp at any width, weighs nothing, cannot drift out of
 * date, and is real selectable text.
 */
export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect("/");

  return (
    <main id="main" className="flex flex-1 flex-col overflow-y-auto">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-3.5">
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-foreground">
            Stereo
          </span>
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Source
            <ArrowUpRight className="size-3" aria-hidden />
          </a>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl px-6">
        <section className="pt-14 pb-12 md:pt-20">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Portfolio project
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl leading-tight text-foreground md:text-4xl">
            Compare two AI models on the same prompt.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
            Stereo sends one prompt to two of Gemini, Groq and Mistral at the
            same time, then streams both answers side by side so the differences
            are easy to read.
          </p>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/" });
              }}
            >
              <Button type="submit" className="w-full sm:w-auto sm:px-6">
                Continue with GitHub
              </Button>
            </form>
            <p className="font-mono text-[11px] leading-relaxed text-muted-foreground/80">
              Free to use. All three providers run on their free tiers.
            </p>
          </div>
        </section>

        <ProductPreview />

        <section className="border-t border-border py-14">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            What it does
          </h2>
          <div className="mt-8 grid gap-px sm:grid-cols-2">
            <Feature
              title="Two answers, one prompt"
              body="Add a second model and both answers stream in parallel, each in its own column, with the provider and token count under every one."
            />
            <Feature
              title="Three providers, one interface"
              body="Gemini, Groq and Mistral behind a single streaming abstraction. Switch model mid conversation; each message records which one wrote it."
            />
            <Feature
              title="Reusable system prompts"
              body="Save instructions you use often and attach one to a conversation. Both models in a comparison receive the same instructions."
            />
            <Feature
              title="Your own API keys"
              body="Paste a provider key to use instead of the shared demo credentials. Keys stay in your browser and never reach the database or the logs."
            />
          </div>
        </section>

        <section className="border-t border-border py-14">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Why it exists
          </h2>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground">
            It is a portfolio project, built to work through the parts that are
            actually hard rather than the parts that look good in a screenshot:
            OAuth against a real provider, a Postgres schema that survives
            concurrent writers, token by token streaming, and three provider
            APIs that agree on almost nothing.
          </p>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            The comparison view is where most of that difficulty landed. Two
            answers arrive from two independent requests, finish at different
            times, and still have to reassemble into the same two columns after
            a refresh. The{" "}
            <a
              href={`${SOURCE_URL}#an-architecture-decision-im-proud-of`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline decoration-rail underline-offset-2 hover:decoration-primary"
            >
              README explains how
            </a>
            , including the concurrency bug I got wrong first.
          </p>
        </section>

        <section className="border-t border-border py-14">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Built with
          </h2>
          <ul className="mt-6 flex flex-wrap gap-2">
            {[
              "Next.js 16",
              "React 19",
              "TypeScript",
              "Tailwind CSS v4",
              "Vercel AI SDK",
              "Prisma 7",
              "PostgreSQL",
              "Auth.js v5",
              "Vitest",
            ].map((item) => (
              <li
                key={item}
                className="rounded border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex flex-col gap-2 border-t border-border py-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] text-muted-foreground">
            Deployed on Vercel. Postgres on Neon.
          </p>
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Read the source
            <ArrowUpRight className="size-3" aria-hidden />
          </a>
        </footer>
      </div>
    </main>
  );
}

/**
 * One wide view of the product, which is the only job the hero visual has: to
 * confirm the headline at a glance. Wrapped in a window frame so it reads as a
 * screenshot of an app rather than as page furniture, but built from the real
 * compare layout so it cannot go stale.
 *
 * The prompt is chosen so the two answers differ visibly: one commits, the
 * other opens by hedging and spends twice the tokens doing it. Marked up as a
 * figure with a caption so nobody mistakes it for live output.
 */
function ProductPreview() {
  return (
    <figure className="pb-14">
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex items-center gap-1.5 border-b border-border bg-surface-raised px-3.5 py-2.5">
          <span aria-hidden className="flex gap-1.5">
            <span className="size-2 rounded-full bg-muted-foreground/40" />
            <span className="size-2 rounded-full bg-muted-foreground/40" />
            <span className="size-2 rounded-full bg-muted-foreground/40" />
          </span>
          <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Compare
          </span>
        </div>

        <div className="px-5 py-6 sm:px-7">
          <div className="flex justify-end">
            <p className="max-w-[85%] rounded border border-border bg-surface-raised px-4 py-3 text-[15px] leading-7 text-foreground">
              UUID or auto increment integer for a primary key?
            </p>
          </div>

          {/* Stacks below md, exactly as the live compare view does. */}
          <div className="mt-7 grid gap-px md:grid-cols-2">
            <PreviewAnswer
              provider="Groq"
              model="Llama 3.3 70B"
              tokens={34}
              answer="UUID when rows are created by more than one writer, integer otherwise. Integers are smaller and index better; UUIDs remove the need to coordinate."
            />
            <PreviewAnswer
              provider="Google"
              model="Gemini 2.5 Flash"
              tokens={71}
              answer="It depends on your access patterns. Auto increment integers are compact and index efficiently, but they leak row counts and assume a single writer. UUIDs give up index locality in exchange for being generated anywhere."
            />
          </div>
        </div>
      </div>

      <figcaption className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/80">
        Example output from the compare view
      </figcaption>
    </figure>
  );
}

function PreviewAnswer({
  provider,
  model,
  tokens,
  answer,
}: {
  provider: string;
  model: string;
  tokens: number;
  answer: string;
}) {
  return (
    <div className="border-l-2 border-rail px-5 py-1">
      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        {provider}
        <span className="mx-1.5" aria-hidden>
          /
        </span>
        <span className="normal-case tracking-normal">{model}</span>
      </p>
      <p className="text-[15px] leading-7 text-foreground">{answer}</p>
      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
        {tokens} tok
      </p>
    </div>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="border-l-2 border-rail px-5 py-1">
      <h3 className="text-[15px] text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </div>
  );
}
