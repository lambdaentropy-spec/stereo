import type { ProviderOptions } from "@ai-sdk/provider-utils";
import { createGoogleGenerativeAI, google } from "@ai-sdk/google";
import { createGroq, groq } from "@ai-sdk/groq";
import { createMistral, mistral } from "@ai-sdk/mistral";
import type { LanguageModel } from "ai";

/**
 * The registry is the single place that knows which models exist and how to
 * build a LanguageModel for one. Everything else, including the chat route,
 * the model picker and compare mode, routes through `resolveModel`, so adding
 * a provider means adding an entry here and nothing else.
 */

export const PROVIDER_IDS = ["groq", "google", "mistral"] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export type ModelSpec = {
  providerId: ProviderId;
  /** The id the provider's API expects. */
  modelId: string;
  /** Short human label for the picker. */
  label: string;
};

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  groq: "Groq",
  google: "Google",
  mistral: "Mistral",
};

// One model per provider, all on free tiers so the live demo costs nothing.
export const MODELS: readonly ModelSpec[] = [
  {
    providerId: "groq",
    modelId: "llama-3.3-70b-versatile",
    label: "Llama 3.3 70B",
  },
  {
    providerId: "google",
    modelId: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
  },
  {
    providerId: "mistral",
    modelId: "mistral-small-latest",
    label: "Mistral Small",
  },
] as const;

export const DEFAULT_MODEL: ModelSpec = MODELS[0];

/**
 * Per-model provider settings.
 *
 * Gemini 2.5 Flash reasons before answering and bills those hidden tokens as
 * output, so a one-word reply reported ~40 tokens against Groq's and Mistral's
 * 2 or 3. Side by side that reads as a real difference in verbosity, which it
 * isn't. Comparison is the point of this app, so thinking is switched off to
 * make the counts mean the same thing across columns.
 */
const PROVIDER_OPTIONS: Partial<Record<ProviderId, ProviderOptions>> = {
  google: {
    google: { thinkingConfig: { thinkingBudget: 0, includeThoughts: false } },
  },
};

export function modelProviderOptions(
  providerId: string,
): ProviderOptions | undefined {
  return isProviderId(providerId) ? PROVIDER_OPTIONS[providerId] : undefined;
}

/**
 * Model factories.
 *
 * With no key, the shared server credentials are used. With one, a throwaway
 * provider instance is built for that single request, so the caller's key is
 * never assigned to the module-level client, so it cannot leak into anyone
 * else's request.
 */
const FACTORIES: Record<
  ProviderId,
  (modelId: string, apiKey?: string) => LanguageModel
> = {
  groq: (modelId, apiKey) =>
    apiKey ? createGroq({ apiKey })(modelId) : groq(modelId),
  google: (modelId, apiKey) =>
    apiKey ? createGoogleGenerativeAI({ apiKey })(modelId) : google(modelId),
  mistral: (modelId, apiKey) =>
    apiKey ? createMistral({ apiKey })(modelId) : mistral(modelId),
};

export class UnknownModelError extends Error {
  constructor(providerId: string, modelId: string) {
    super(`Unknown model: ${providerId}/${modelId}`);
    this.name = "UnknownModelError";
  }
}

export function isProviderId(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

export function findModel(
  providerId: string,
  modelId: string,
): ModelSpec | undefined {
  return MODELS.find(
    (m) => m.providerId === providerId && m.modelId === modelId,
  );
}

/** Human label for a provider, tolerating ids read back from old rows. */
export function providerLabel(providerId: string): string {
  return isProviderId(providerId) ? PROVIDER_LABELS[providerId] : providerId;
}

/** Human label for a model, falling back to the raw id for unknown models. */
export function modelLabel(providerId: string, modelId: string): string {
  return findModel(providerId, modelId)?.label ?? modelId;
}

/**
 * Map a provider/model pair to a LanguageModel.
 *
 * Only pairs present in MODELS resolve. An unrecognised pair throws rather
 * than being passed through to a provider, so a bad client payload can't make
 * us call an arbitrary model.
 *
 * `apiKey` is the reader's own key, supplied per request. It is used for this
 * call and nothing else: never stored, never logged.
 */
export function resolveModel(
  providerId: string,
  modelId: string,
  apiKey?: string,
): LanguageModel {
  if (!isProviderId(providerId) || !findModel(providerId, modelId)) {
    throw new UnknownModelError(providerId, modelId);
  }
  const trimmed = apiKey?.trim();
  return FACTORIES[providerId](modelId, trimmed || undefined);
}
