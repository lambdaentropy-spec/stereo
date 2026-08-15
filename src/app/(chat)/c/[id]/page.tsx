import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { auth } from "@/auth";
import { Chat } from "@/components/chat/chat";
import { ChatSkeleton } from "@/components/chat/chat-skeleton";
import { findModel } from "@/lib/ai/providers";
import { toUIMessages } from "@/lib/ai/types";
import { conversationBelongsTo, getConversation } from "@/lib/conversations";
import { listSystemPrompts } from "@/lib/prompts";

type SearchParams = Promise<{ m?: string; c?: string }>;

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");

  // Existence is settled before anything is flushed, so notFound() can still
  // set the status. A `loading.tsx` boundary here would stream the shell first
  // and pin the response to 200. The skeleton below is a Suspense fallback
  // for exactly that reason.
  const owned = await conversationBelongsTo(id, userId);
  if (!owned) notFound();

  return (
    <Suspense key={id} fallback={<ChatSkeleton />}>
      <ConversationView id={id} userId={userId} searchParams={searchParams} />
    </Suspense>
  );
}

async function ConversationView({
  id,
  userId,
  searchParams,
}: {
  id: string;
  userId: string;
  searchParams: SearchParams;
}) {
  const [conversation, prompts, { m, c }] = await Promise.all([
    getConversation(id, userId),
    listSystemPrompts(userId),
    searchParams,
  ]);
  // Only reachable if the conversation was deleted between the two queries.
  if (!conversation) notFound();

  const [providerId = "", modelId = ""] = (m ?? "").split("/");
  const [compareProviderId = "", compareModelId = ""] = (c ?? "").split("/");

  return (
    <Chat
      conversationId={conversation.id}
      initialMessages={toUIMessages(conversation.messages)}
      // A trailing user message means the answer was never produced: either
      // this is the prompt that created the conversation, or a send failed.
      autoRespond={conversation.messages.at(-1)?.role === "user"}
      initialModel={findModel(providerId, modelId)}
      initialCompareModel={findModel(compareProviderId, compareModelId)}
      prompts={prompts.map(({ id: promptId, name }) => ({ id: promptId, name }))}
      systemPromptId={conversation.systemPromptId}
    />
  );
}
