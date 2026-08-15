import { describe, expect, it } from "vitest";

import {
  DEFAULT_MODEL,
  MODELS,
  PROVIDER_IDS,
  UnknownModelError,
  findModel,
  modelProviderOptions,
  providerLabel,
  resolveModel,
} from "@/lib/ai/providers";

describe("provider routing", () => {
  it("resolves every model in the registry", () => {
    for (const spec of MODELS) {
      expect(() => resolveModel(spec.providerId, spec.modelId)).not.toThrow();
    }
  });

  it("covers all three providers and nothing else", () => {
    expect([...PROVIDER_IDS].sort()).toEqual(["google", "groq", "mistral"]);
    expect(new Set(MODELS.map((m) => m.providerId)).size).toBe(3);
  });

  it("rejects a provider that is not registered", () => {
    // The provider/model pair is client-supplied. If an unlisted pair fell
    // through, a request could name any model it liked.
    expect(() => resolveModel("openai", "gpt-4")).toThrow(UnknownModelError);
  });

  it("rejects an unlisted model on a registered provider", () => {
    expect(() => resolveModel("groq", "llama-3.1-8b-instant")).toThrow(
      UnknownModelError,
    );
  });

  it("rejects a model paired with the wrong provider", () => {
    expect(() => resolveModel("mistral", DEFAULT_MODEL.modelId)).toThrow(
      UnknownModelError,
    );
  });

  it("finds registered pairs and only those", () => {
    expect(findModel(DEFAULT_MODEL.providerId, DEFAULT_MODEL.modelId)).toEqual(
      DEFAULT_MODEL,
    );
    expect(findModel("groq", "nope")).toBeUndefined();
  });

  it("falls back to the raw id when labelling an unknown provider", () => {
    // Rows written before a provider was removed must still render.
    expect(providerLabel("groq")).toBe("Groq");
    expect(providerLabel("retired-provider")).toBe("retired-provider");
  });

  it("still validates the pair when a reader supplies their own key", () => {
    // A key must not become a way around the registry.
    expect(() => resolveModel("openai", "gpt-4", "sk-whatever")).toThrow(
      UnknownModelError,
    );
    expect(() =>
      resolveModel(DEFAULT_MODEL.providerId, DEFAULT_MODEL.modelId, "sk-test"),
    ).not.toThrow();
  });

  it("treats a blank key as no key rather than an empty credential", () => {
    // An empty string would otherwise build a provider with no auth at all,
    // which fails confusingly instead of using the server credentials.
    for (const key of ["", "   "]) {
      expect(() =>
        resolveModel(DEFAULT_MODEL.providerId, DEFAULT_MODEL.modelId, key),
      ).not.toThrow();
    }
  });

  it("disables Gemini's thinking so token counts stay comparable", () => {
    // Reasoning tokens are billed as output. Left on, Gemini reports roughly
    // forty tokens where Groq and Mistral report two, which reads as a
    // difference in verbosity when the answers sit side by side.
    const options = modelProviderOptions("google");
    expect(options?.google?.thinkingConfig).toMatchObject({ thinkingBudget: 0 });
    expect(modelProviderOptions("groq")).toBeUndefined();
  });
});
