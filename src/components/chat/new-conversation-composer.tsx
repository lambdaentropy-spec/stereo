"use client";

import { useState, useTransition } from "react";

import { startConversation } from "@/app/actions";
import { CompareControl } from "@/components/chat/compare-control";
import { Composer } from "@/components/chat/composer";
import { ModelPicker } from "@/components/chat/model-picker";
import {
  SystemPromptPicker,
  type PromptOption,
} from "@/components/chat/system-prompt-picker";
import { DEFAULT_MODEL, type ModelSpec } from "@/lib/ai/providers";

/**
 * The first prompt creates the conversation server-side and navigates to it;
 * that page then requests the answer. Keeping creation in a server action means
 * the sidebar and the URL are correct before a single token arrives.
 */
export function NewConversationComposer({
  prompts,
}: {
  prompts: PromptOption[];
}) {
  const [pending, startTransition] = useTransition();
  const [model, setModel] = useState<ModelSpec>(DEFAULT_MODEL);
  const [compareModel, setCompareModel] = useState<ModelSpec | null>(null);
  const [systemPromptId, setSystemPromptId] = useState<string | null>(null);

  return (
    <Composer
      autoFocus
      busy={pending}
      placeholder="Ask anything…"
      leading={
        <>
          <ModelPicker value={model} onChange={setModel} disabled={pending} />
          <CompareControl
            primary={model}
            compare={compareModel}
            onChange={setCompareModel}
            disabled={pending}
          />
          <SystemPromptPicker
            prompts={prompts}
            value={systemPromptId}
            onChange={setSystemPromptId}
            disabled={pending}
          />
        </>
      }
      onSubmit={(text) => {
        const formData = new FormData();
        formData.set("prompt", text);
        formData.set("providerId", model.providerId);
        formData.set("modelId", model.modelId);
        if (compareModel) {
          formData.set("compareProviderId", compareModel.providerId);
          formData.set("compareModelId", compareModel.modelId);
        }
        if (systemPromptId) formData.set("systemPromptId", systemPromptId);
        startTransition(() => startConversation(formData));
      }}
    />
  );
}
