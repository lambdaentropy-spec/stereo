import { describe, expect, it, vi } from "vitest";

import {
  persistAssistantMessage,
  persistUserMessage,
  type MessageStore,
} from "@/lib/messages";

type CreateManyArgs = {
  data: Array<{
    id: string;
    conversationId: string;
    role: string;
    content: string;
  }>;
  skipDuplicates?: boolean;
};

type UpsertArgs = {
  where: { id: string };
  create: {
    id: string;
    conversationId: string;
    role: string;
    content: string;
    provider: string;
    model: string;
    tokenCount: number | null;
    comparisonGroupId: string | null;
  };
  update: { content: string; tokenCount: number | null };
};

type UpdateArgs = { where: { id: string }; data: { updatedAt: Date } };

/**
 * A stand-in for the Prisma client that records calls. The write helpers only
 * touch these three members, so there is no database in these tests.
 */
function fakeStore() {
  const createMany = vi.fn(async (args: CreateManyArgs) => ({
    count: args.data.length,
  }));
  const upsert = vi.fn((args: UpsertArgs) => ({ op: "upsert", args }));
  const update = vi.fn((args: UpdateArgs) => ({ op: "update", args }));
  const $transaction = vi.fn(async (ops: unknown[]) => ops);

  const store = {
    message: { createMany, upsert },
    conversation: { update },
    $transaction,
  } as unknown as MessageStore;

  return { store, createMany, upsert, update, $transaction };
}

describe("persistUserMessage", () => {
  it("writes the prompt with an insert that tolerates a duplicate id", async () => {
    const { store, createMany } = fakeStore();

    await persistUserMessage(store, {
      id: "msg-1",
      conversationId: "conv-1",
      content: "What is a race condition?",
    });

    const args = createMany.mock.calls[0][0];
    expect(args.data).toEqual([
      {
        id: "msg-1",
        conversationId: "conv-1",
        role: "user",
        content: "What is a race condition?",
      },
    ]);
    // This is the whole point: skipDuplicates makes it INSERT ... ON CONFLICT
    // DO NOTHING, which is atomic. An upsert reads before it writes, so the two
    // requests of a comparison both insert and the loser dies on the primary
    // key, costing that column its answer.
    expect(args.skipDuplicates).toBe(true);
  });

  it("never uses upsert for the prompt", async () => {
    const { store, upsert } = fakeStore();
    await persistUserMessage(store, {
      id: "msg-1",
      conversationId: "conv-1",
      content: "hello",
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("is safe when both halves of a comparison write the same prompt at once", async () => {
    const { store, createMany } = fakeStore();
    const message = { id: "shared", conversationId: "conv-1", content: "hi" };

    await Promise.all([
      persistUserMessage(store, message),
      persistUserMessage(store, message),
    ]);

    // Both requests attempt the write; the database collapses them to one row.
    expect(createMany).toHaveBeenCalledTimes(2);
    for (const [args] of createMany.mock.calls) {
      expect(args.skipDuplicates).toBe(true);
    }
  });
});

describe("persistAssistantMessage", () => {
  const answer = {
    id: "a-1",
    conversationId: "conv-1",
    content: "Two threads touching shared state.",
    providerId: "groq",
    modelId: "llama-3.3-70b-versatile",
    tokenCount: 29,
    comparisonGroupId: "group-1",
  };

  it("stores attribution, token count and comparison group", async () => {
    const { store, upsert, update, $transaction } = fakeStore();

    await expect(persistAssistantMessage(store, answer)).resolves.toBe(true);

    expect(upsert.mock.calls[0][0]).toMatchObject({
      where: { id: "a-1" },
      create: {
        role: "assistant",
        provider: "groq",
        model: "llama-3.3-70b-versatile",
        tokenCount: 29,
        comparisonGroupId: "group-1",
      },
    });
    // The answer and the sidebar's ordering move together.
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "conv-1" } });
    expect($transaction).toHaveBeenCalledOnce();
  });

  it("writes nothing when the provider produced no text", async () => {
    const { store, upsert, $transaction } = fakeStore();

    await expect(
      persistAssistantMessage(store, { ...answer, content: "" }),
    ).resolves.toBe(false);

    // A blank assistant row would show as an empty reply after a reload.
    expect(upsert).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });

  it("keeps the row when a provider reports no usage", async () => {
    const { store, upsert } = fakeStore();

    await expect(
      persistAssistantMessage(store, { ...answer, tokenCount: null }),
    ).resolves.toBe(true);
    expect(upsert.mock.calls[0][0].create.tokenCount).toBeNull();
  });

  it("replaces the previous answer when regenerating the same id", async () => {
    const { store, upsert } = fakeStore();
    await persistAssistantMessage(store, { ...answer, content: "second try" });
    expect(upsert.mock.calls[0][0].update).toEqual({
      content: "second try",
      tokenCount: 29,
    });
  });
});
