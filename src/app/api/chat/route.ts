import { convertToModelMessages, generateId, streamText } from "ai";

import { auth } from "@/auth";
import {
  DEFAULT_MODEL,
  UnknownModelError,
  modelProviderOptions,
  providerLabel,
  resolveModel,
} from "@/lib/ai/providers";
import { messageText, type ChatUIMessage } from "@/lib/ai/types";
import { conversationBelongsTo } from "@/lib/conversations";
import {
  persistAssistantMessage,
  persistUserMessage,
} from "@/lib/messages";
import { prisma } from "@/lib/prisma";
import { systemPromptForConversation } from "@/lib/prompts";

// Groq is fast, but a long answer on a cold serverless instance can still run
// past the default limit.
export const maxDuration = 30;

type ChatRequestBody = {
  messages: ChatUIMessage[];
  conversationId?: string;
  providerId?: string;
  modelId?: string;
  /**
   * Present when this request is one half of a side-by-side run. Both halves
   * send the same value, which is what groups the two answers on reload.
   */
  comparisonGroupId?: string;
  /**
   * The reader's own provider key, held in their browser and sent per request.
   * Used for this call only, never persisted and never logged.
   */
  apiKey?: string;
};

export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return new Response("Malformed request body", { status: 400 });
  }

  const { conversationId } = body;
  if (!conversationId) {
    return new Response("Missing conversationId", { status: 400 });
  }

  const messages = body.messages ?? [];
  const lastMessage = messages.at(-1);
  if (!lastMessage || lastMessage.role !== "user") {
    return new Response("Expected the last message to be from the user", {
      status: 400,
    });
  }

  const providerId = body.providerId ?? DEFAULT_MODEL.providerId;
  const modelId = body.modelId ?? DEFAULT_MODEL.modelId;
  const comparisonGroupId = body.comparisonGroupId ?? null;

  let model;
  try {
    model = resolveModel(providerId, modelId, body.apiKey);
  } catch (error) {
    if (error instanceof UnknownModelError) {
      return new Response(error.message, { status: 400 });
    }
    throw error;
  }

  // Ownership is checked on every send: the conversation id is client-supplied,
  // so this is the only thing stopping one user writing into another's thread.
  const owned = await conversationBelongsTo(conversationId, userId);
  if (!owned) {
    return new Response("Conversation not found", { status: 404 });
  }

  await persistUserMessage(prisma, {
    id: lastMessage.id,
    conversationId,
    content: messageText(lastMessage),
  });

  // Read server-side from the conversation rather than trusted from the client,
  // and shared by both halves of a comparison so the columns are measuring the
  // same thing.
  const system = await systemPromptForConversation(conversationId, userId);

  const result = streamText({
    model,
    system: system ?? undefined,
    messages: await convertToModelMessages(messages),
    providerOptions: modelProviderOptions(providerId),
  });

  return result.toUIMessageStreamResponse<ChatUIMessage>({
    originalMessages: messages,
    // Required, not optional. Without it the SDK only carries an id through
    // when the last original message is an assistant message (the regenerate
    // case); for a normal turn the response message id is the empty string,
    // and since Message.id is the primary key every assistant reply would
    // overwrite the previous one.
    generateMessageId: generateId,
    messageMetadata: ({ part }) => {
      // Attribution is known up front; the token count only at the end. Both
      // merge into the same message on the client.
      if (part.type === "start") {
        return {
          conversationId,
          providerId,
          modelId,
          comparisonGroupId: comparisonGroupId ?? undefined,
        };
      }
      if (part.type === "finish") {
        return { tokenCount: part.totalUsage.outputTokens };
      }
      return undefined;
    },
    onError: (error) => {
      // Only the message. Provider errors can carry request detail, and a
      // reader-supplied key travels through this request, so it must never reach
      // a log line.
      const detail = error instanceof Error ? error.message : "unknown error";
      console.error(`[chat] ${providerId}/${modelId} stream failed: ${detail}`);
      // Plain and non-apologetic; the user's next move is in the sentence.
      return `${providerLabel(providerId)} didn't respond. Try again or switch model.`;
    },
    onEnd: async ({ responseMessage, isAborted }) => {
      // Usage is best-effort: a provider that omits it must not cost us the
      // persisted message.
      let outputTokens: number | null = null;
      try {
        outputTokens = (await result.usage).outputTokens ?? null;
      } catch {
        outputTokens = null;
      }

      const stored = await persistAssistantMessage(prisma, {
        id: responseMessage.id,
        conversationId,
        content: messageText(responseMessage),
        providerId,
        modelId,
        tokenCount: outputTokens,
        comparisonGroupId,
      });

      if (isAborted && stored) {
        console.info("[chat] stream aborted; partial answer persisted");
      }
    },
  });
}
