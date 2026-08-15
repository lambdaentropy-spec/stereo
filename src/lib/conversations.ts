import { prisma } from "@/lib/prisma";

export function listConversations(userId: string) {
  return prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, updatedAt: true },
  });
}

/**
 * Load a conversation and its messages, scoped to the owner. Returns null for
 * both "doesn't exist" and "belongs to someone else" so callers can't probe
 * for the existence of other users' conversations.
 */
export function getConversation(conversationId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
}

export function conversationBelongsTo(conversationId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true },
  });
}
