import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { NewConversationComposer } from "@/components/chat/new-conversation-composer";
import { listSystemPrompts } from "@/lib/prompts";

export default async function NewChatPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");

  const prompts = await listSystemPrompts(userId);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-10 pt-16 md:pt-10">
      <div className="w-full max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          New conversation
        </p>
        <h1 className="mt-3 text-2xl leading-snug text-foreground">
          Ask something.
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Your conversation starts here and is saved to the sidebar.
        </p>

        <div className="mt-8">
          <NewConversationComposer
            prompts={prompts.map(({ id, name }) => ({ id, name }))}
          />
        </div>
      </div>
    </div>
  );
}
