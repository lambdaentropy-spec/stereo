import { PROVIDER_IDS, type ProviderId } from "@/lib/ai/providers";

/**
 * Reader-supplied provider keys.
 *
 * These live in the browser and nowhere else. A key is read out of storage when
 * a request is sent, travels in that request body, is used for that one call,
 * and is never written to the database or the logs. Clearing browser storage
 * removes it. There is no server-side copy to fall back on, which is the whole
 * point: a database dump of this app exposes nobody's provider credentials.
 */

const STORAGE_KEY = "stereo:api-keys";

export type ApiKeys = Partial<Record<ProviderId, string>>;

function isProviderId(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

function parse(raw: string | null): ApiKeys {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};

    const keys: ApiKeys = {};
    for (const [provider, value] of Object.entries(parsed)) {
      if (isProviderId(provider) && typeof value === "string" && value.trim()) {
        keys[provider] = value.trim();
      }
    }
    return keys;
  } catch {
    // Corrupt storage must not break sending a message.
    return {};
  }
}

// --- external store -------------------------------------------------------
// Read through useSyncExternalStore rather than an effect, so there is no
// render-then-correct pass. The snapshot has to be referentially stable while
// the underlying string is unchanged, or the hook re-renders forever.

const EMPTY: ApiKeys = Object.freeze({});

let cachedRaw: string | null = null;
let cachedKeys: ApiKeys = EMPTY;

const listeners = new Set<() => void>();

function readRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getApiKeysSnapshot(): ApiKeys {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedKeys = parse(raw);
  }
  return cachedKeys;
}

/** Server render has no storage, so it starts from nothing. */
export function getApiKeysServerSnapshot(): ApiKeys {
  return EMPTY;
}

export function subscribeApiKeys(onChange: () => void): () => void {
  listeners.add(onChange);
  // Covers the same key being changed in another tab.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function readApiKeys(): ApiKeys {
  return getApiKeysSnapshot();
}

export function writeApiKeys(keys: ApiKeys): void {
  if (typeof window === "undefined") return;
  const cleaned: ApiKeys = {};
  for (const provider of PROVIDER_IDS) {
    const value = keys[provider]?.trim();
    if (value) cleaned[provider] = value;
  }
  try {
    if (Object.keys(cleaned).length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
  } catch {
    // Private-mode storage quotas. Nothing useful to do here, and not worth
    // interrupting the reader over.
  }
  for (const listener of listeners) listener();
}

/** The key for one provider, if the reader has supplied one. */
export function apiKeyFor(providerId: ProviderId): string | undefined {
  return getApiKeysSnapshot()[providerId];
}

/** Show enough to recognise a key without revealing it. */
export function maskKey(key: string): string {
  if (key.length <= 8) return "•".repeat(key.length);
  return `${key.slice(0, 4)}${"•".repeat(6)}${key.slice(-4)}`;
}
