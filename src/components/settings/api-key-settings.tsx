"use client";

import { Check, Trash2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PROVIDER_IDS, PROVIDER_LABELS } from "@/lib/ai/providers";
import {
  getApiKeysServerSnapshot,
  getApiKeysSnapshot,
  maskKey,
  subscribeApiKeys,
  writeApiKeys,
  type ApiKeys,
} from "@/lib/api-keys";

const CONSOLE_URLS: Record<string, string> = {
  groq: "https://console.groq.com/keys",
  google: "https://aistudio.google.com/apikey",
  mistral: "https://console.mistral.ai/",
};

export function ApiKeySettings() {
  // Storage is an external store, so it's read through the hook built for one.
  // An effect would render empty and then correct itself.
  const stored = useSyncExternalStore(
    subscribeApiKeys,
    getApiKeysSnapshot,
    getApiKeysServerSnapshot,
  );
  const [drafts, setDrafts] = useState<ApiKeys>({});
  const [savedFlash, setSavedFlash] = useState<string | null>(null);

  function persist(next: ApiKeys) {
    // Writing notifies subscribers, so the rendered list updates itself.
    writeApiKeys(next);
  }

  return (
    <div className="space-y-5">
      <p className="rounded border border-border bg-card px-4 py-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
        Keys are kept in this browser only. They are sent with a request, used
        for that one call, and never written to the database or the logs.
        Clearing site data removes them.
      </p>

      {PROVIDER_IDS.map((providerId) => {
        const existing = stored[providerId];
        const draft = drafts[providerId] ?? "";

        return (
          <div key={providerId} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor={`key-${providerId}`}>
                {PROVIDER_LABELS[providerId]}
              </Label>
              <a
                href={CONSOLE_URLS[providerId]}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-primary underline decoration-rail underline-offset-2 hover:decoration-primary"
              >
                get a key
              </a>
            </div>

            {existing ? (
              <div className="flex items-center gap-2">
                <p className="flex-1 truncate rounded border border-border bg-card px-3 py-2 font-mono text-xs text-muted-foreground">
                  {maskKey(existing)}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${PROVIDER_LABELS[providerId]} key`}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => persist({ ...stored, [providerId]: "" })}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Remove
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Input
                  id={`key-${providerId}`}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste a key to override the demo credentials"
                  value={draft}
                  onChange={(event) =>
                    setDrafts({ ...drafts, [providerId]: event.target.value })
                  }
                  className="flex-1 font-mono text-xs"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={draft.trim().length === 0}
                  onClick={() => {
                    persist({ ...stored, [providerId]: draft });
                    setDrafts({ ...drafts, [providerId]: "" });
                    setSavedFlash(providerId);
                    window.setTimeout(() => setSavedFlash(null), 2000);
                  }}
                >
                  Save
                </Button>
              </div>
            )}

            {savedFlash === providerId ? (
              <p
                role="status"
                className="flex items-center gap-1 font-mono text-[11px] text-primary"
              >
                <Check className="size-3" aria-hidden />
                Saved in this browser
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
