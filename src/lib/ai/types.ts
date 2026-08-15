import type { UIMessage } from "ai";

/**
 * Metadata the server attaches to a streamed message.
 *
 * `providerId`/`modelId` arrive on the stream's start event so the answer is
 * attributed while it is still arriving; `tokenCount` can only be known at the
 * end, so it lands on the finish event and merges into the same message.
 */
export type ChatMetadata = {
  conversationId?: string;
  providerId?: string;
  modelId?: string;
  tokenCount?: number;
  /** Set when this answer was one of two run against the same prompt. */
  comparisonGroupId?: string;
};

export type ChatUIMessage = UIMessage<ChatMetadata>;

type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider: string | null;
  model: string | null;
  tokenCount: number | null;
  comparisonGroupId: string | null;
};

/**
 * Rehydrate persisted rows into the shape `useChat` seeds from. Keeping the
 * database ids means a resend of the same message upserts instead of
 * duplicating.
 */
export function toUIMessages(rows: StoredMessage[]): ChatUIMessage[] {
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    parts: [{ type: "text" as const, text: row.content }],
    metadata: {
      providerId: row.provider ?? undefined,
      modelId: row.model ?? undefined,
      tokenCount: row.tokenCount ?? undefined,
      comparisonGroupId: row.comparisonGroupId ?? undefined,
    },
  }));
}

/** Concatenate the text parts of a UI message. */
export function messageText(message: {
  parts: UIMessage["parts"];
}): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}
