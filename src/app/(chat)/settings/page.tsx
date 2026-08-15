import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { ApiKeySettings } from "@/components/settings/api-key-settings";
import { PromptLibrary } from "@/components/settings/prompt-library";
import { listSystemPrompts } from "@/lib/prompts";

export const metadata = { title: "Settings · Stereo" };

export default async function SettingsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");

  const prompts = await listSystemPrompts(userId);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6 pb-16 pt-16 md:pt-10">
        <header>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Settings
          </p>
          <h1 className="mt-3 text-2xl leading-snug text-foreground">
            Instructions and keys
          </h1>
        </header>

        <section className="mt-12">
          <h2 className="text-base text-foreground">System prompts</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Save instructions you reuse, then pick one per conversation. Both
            models in a comparison receive the same instructions, so the two
            answers stay measuring the same thing.
          </p>
          <div className="mt-6">
            <PromptLibrary
              prompts={prompts.map(({ id, name, body }) => ({
                id,
                name,
                body,
              }))}
            />
          </div>
        </section>

        <hr className="my-12 border-border" />

        <section>
          <h2 className="text-base text-foreground">Your own API keys</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Optional. Supply a key and this app will use it for that provider
            instead of the shared demo credentials. Useful if you hit a free
            tier limit.
          </p>
          <div className="mt-6">
            <ApiKeySettings />
          </div>
        </section>
      </div>
    </div>
  );
}
