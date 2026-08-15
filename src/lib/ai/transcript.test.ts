import { describe, expect, it } from "vitest";

import { MODELS } from "@/lib/ai/providers";
import { buildTranscript } from "@/lib/ai/transcript";
import type { ChatMetadata, ChatUIMessage } from "@/lib/ai/types";

const GROQ = MODELS.find((m) => m.providerId === "groq")!;
const MISTRAL = MODELS.find((m) => m.providerId === "mistral")!;

function user(id: string, text = "prompt"): ChatUIMessage {
  return { id, role: "user", parts: [{ type: "text", text }] };
}

function answer(
  id: string,
  metadata: ChatMetadata,
  text = "answer",
): ChatUIMessage {
  return { id, role: "assistant", parts: [{ type: "text", text }], metadata };
}

const groqAnswer = (id: string, group?: string) =>
  answer(id, {
    providerId: GROQ.providerId,
    modelId: GROQ.modelId,
    comparisonGroupId: group,
  });

const mistralAnswer = (id: string, group?: string) =>
  answer(id, {
    providerId: MISTRAL.providerId,
    modelId: MISTRAL.modelId,
    comparisonGroupId: group,
  });

describe("buildTranscript", () => {
  it("renders an ordinary turn as a user message and one answer", () => {
    const items = buildTranscript([user("u1"), groqAnswer("a1")]);
    expect(items.map((i) => i.kind)).toEqual(["user", "single"]);
  });

  it("pairs two answers sharing a comparison group into columns", () => {
    const items = buildTranscript([
      user("u1"),
      groqAnswer("a1", "g1"),
      mistralAnswer("a2", "g1"),
    ]);

    expect(items.map((i) => i.kind)).toEqual(["user", "compare"]);
    const compare = items[1];
    if (compare.kind !== "compare") throw new Error("expected a compare item");
    expect(compare.columns).toHaveLength(2);
    expect(compare.columns.map((c) => c.message?.id)).toEqual(["a1", "a2"]);
  });

  it("orders columns by the registry, not by which answer was stored first", () => {
    // The two answers are written by two independent requests, so arrival
    // order is a race. Columns must not swap places between the live view and
    // a reload.
    const arrivedReversed = buildTranscript([
      user("u1"),
      mistralAnswer("a2", "g1"),
      groqAnswer("a1", "g1"),
    ]);
    const compare = arrivedReversed[1];
    if (compare.kind !== "compare") throw new Error("expected a compare item");

    const groqIndex = MODELS.indexOf(GROQ);
    const mistralIndex = MODELS.indexOf(MISTRAL);
    const expected = groqIndex < mistralIndex ? ["a1", "a2"] : ["a2", "a1"];
    expect(compare.columns.map((c) => c.message?.id)).toEqual(expected);
  });

  it("picks up an answer still streaming on the second connection", () => {
    // The compare half streams outside the primary transcript until it is
    // reloaded from the database.
    const items = buildTranscript(
      [user("u1"), groqAnswer("a1", "g1")],
      [mistralAnswer("a2", "g1")],
    );
    const compare = items[1];
    if (compare.kind !== "compare") throw new Error("expected a compare item");
    expect(compare.columns.map((c) => c.message?.id).sort()).toEqual([
      "a1",
      "a2",
    ]);
  });

  it("does not duplicate an answer present in both lists", () => {
    const shared = mistralAnswer("a2", "g1");
    const items = buildTranscript(
      [user("u1"), groqAnswer("a1", "g1"), shared],
      [shared],
    );
    const compare = items[1];
    if (compare.kind !== "compare") throw new Error("expected a compare item");
    expect(compare.columns).toHaveLength(2);
  });

  it("draws both columns before either model has answered", () => {
    const items = buildTranscript([user("u1")], [], {
      comparisonGroupId: "g1",
      models: [GROQ, MISTRAL],
    });

    expect(items.map((i) => i.kind)).toEqual(["user", "compare"]);
    const compare = items[1];
    if (compare.kind !== "compare") throw new Error("expected a compare item");
    // Placeholders, so the layout does not jump when the first token lands.
    expect(compare.columns.map((c) => c.message)).toEqual([null, null]);
    expect(compare.columns).toHaveLength(2);
  });

  it("holds the empty column open while only one model has replied", () => {
    const items = buildTranscript([user("u1"), groqAnswer("a1", "g1")], [], {
      comparisonGroupId: "g1",
      models: [GROQ, MISTRAL],
    });
    const compare = items[1];
    if (compare.kind !== "compare") throw new Error("expected a compare item");
    expect(compare.columns.filter((c) => c.message === null)).toHaveLength(1);
    expect(compare.columns).toHaveLength(2);
  });

  it("keeps earlier turns intact across a compare turn", () => {
    const items = buildTranscript([
      user("u1"),
      groqAnswer("a1"),
      user("u2"),
      groqAnswer("a2", "g1"),
      mistralAnswer("a3", "g1"),
      user("u3"),
      groqAnswer("a4"),
    ]);
    expect(items.map((i) => i.kind)).toEqual([
      "user",
      "single",
      "user",
      "compare",
      "user",
      "single",
    ]);
  });

  it("gives every item a distinct key", () => {
    const items = buildTranscript([
      user("u1"),
      groqAnswer("a1", "g1"),
      mistralAnswer("a2", "g1"),
      user("u2"),
      groqAnswer("a3"),
    ]);
    const keys = items.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
