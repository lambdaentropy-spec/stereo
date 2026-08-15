import type { prisma } from "@/lib/prisma";

/**
 * The slice of the Prisma client these writes need. Narrowing it keeps the
 * functions testable without a database while still type-checking against the
 * real client at the call site.
 */
export type MessageStore = Pick<
  typeof prisma,
  "message" | "conversation" | "$transaction"
>;

/**
 * Record the user's prompt.
 *
 * The same message reaches this path more than once: `startConversation` has
 * already written the first prompt of a conversation, a retry replays the same
 * id, and in compare mode two requests carrying it arrive together.
 *
 * It must therefore be a single atomic statement. `upsert` reads before it
 * writes, so two concurrent calls both see no row, both insert, and the loser
 * fails on the primary key, which silently costs that side its answer.
 * `createMany` with `skipDuplicates` is INSERT ... ON CONFLICT DO NOTHING.
 */
export async function persistUserMessage(
  db: MessageStore,
  message: { id: string; conversationId: string; content: string },
): Promise<void> {
  await db.message.createMany({
    data: [
      {
        id: message.id,
        conversationId: message.conversationId,
        role: "user",
        content: message.content,
      },
    ],
    skipDuplicates: true,
  });
}

export type AssistantMessage = {
  id: string;
  conversationId: string;
  content: string;
  providerId: string;
  modelId: string;
  tokenCount: number | null;
  comparisonGroupId: string | null;
};

/**
 * Record an answer and bump the conversation so the sidebar orders by recent
 * activity.
 *
 * Returns false without writing when nothing was generated: an immediate
 * provider failure would otherwise leave a blank assistant turn that the reader
 * sees as an empty reply on reload.
 *
 * Unlike the prompt, this is an upsert: regenerating replays the same id and
 * should replace the previous answer rather than add a second one. Two answers
 * in a comparison always have distinct ids, so they cannot collide here.
 */
export async function persistAssistantMessage(
  db: MessageStore,
  message: AssistantMessage,
): Promise<boolean> {
  if (message.content.length === 0) return false;

  await db.$transaction([
    db.message.upsert({
      where: { id: message.id },
      create: {
        id: message.id,
        conversationId: message.conversationId,
        role: "assistant",
        content: message.content,
        provider: message.providerId,
        model: message.modelId,
        tokenCount: message.tokenCount,
        comparisonGroupId: message.comparisonGroupId,
      },
      update: { content: message.content, tokenCount: message.tokenCount },
    }),
    db.conversation.update({
      where: { id: message.conversationId },
      data: { updatedAt: new Date() },
    }),
  ]);

  return true;
}
