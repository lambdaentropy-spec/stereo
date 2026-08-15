import { prisma } from "@/lib/prisma";

export function listSystemPrompts(userId: string) {
  return prisma.systemPrompt.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, body: true, updatedAt: true },
  });
}

/**
 * The instructions to send for a conversation, or null for none.
 *
 * Scoped to the owner so a conversation id from elsewhere can't pull back
 * another account's prompt text.
 */
export async function systemPromptForConversation(
  conversationId: string,
  userId: string,
): Promise<string | null> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { systemPrompt: { select: { body: true } } },
  });
  const body = conversation?.systemPrompt?.body?.trim();
  return body ? body : null;
}
