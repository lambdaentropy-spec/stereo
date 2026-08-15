"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CompareControl } from "@/components/chat/compare-control";
import { Composer } from "@/components/chat/composer";
import { MessageList } from "@/components/chat/message-list";
import { ModelPicker } from "@/components/chat/model-picker";
import {
  SystemPromptPicker,
  type PromptOption,
} from "@/components/chat/system-prompt-picker";
import { Button } from "@/components/ui/button";
import { setConversationSystemPrompt } from "@/app/actions";
import { DEFAULT_MODEL, findModel, type ModelSpec } from "@/lib/ai/providers";
import { apiKeyFor } from "@/lib/api-keys";
import { buildTranscript, type PendingCompare } from "@/lib/ai/transcript";
import type { ChatUIMessage } from "@/lib/ai/types";

type ChatProps = {
  conversationId: string;
  initialMessages: ChatUIMessage[];
  /**
   * The conversation ends on a user message with no answer: the prompt that
   * created it, or a send that failed. Request the completion on mount.
   */
  autoRespond: boolean;
  /** Models chosen on the new-chat screen, carried across the redirect. */
  initialModel?: ModelSpec;
  initialCompareModel?: ModelSpec;
  /** The reader's saved instruction presets, and which one this chat uses. */
  prompts: PromptOption[];
  systemPromptId: string | null;
};

/**
 * Pick up where the conversation left off: the model that answered last, so
 * switching provider sticks without being stored on the conversation.
 */
function lastUsedModel(messages: ChatUIMessage[]): ModelSpec | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const { role, metadata } = messages[i];
    if (role !== "assistant" || !metadata?.providerId || !metadata.modelId) {
      continue;
    }
    return findModel(metadata.providerId, metadata.modelId);
  }
  return undefined;
}

export function Chat({
  conversationId,
  initialMessages,
  autoRespond,
  initialModel,
  initialCompareModel,
  prompts,
  systemPromptId,
}: ChatProps) {
  const router = useRouter();
  const [activePromptId, setActivePromptId] = useState(systemPromptId);

  const [model, setModel] = useState<ModelSpec>(
    () => initialModel ?? lastUsedModel(initialMessages) ?? DEFAULT_MODEL,
  );
  const [compareModel, setCompareModel] = useState<ModelSpec | null>(
    initialCompareModel ?? null,
  );
  // A compare turn that has not produced both answers yet, so its columns can
  // be drawn before either model responds. It is never cleared: once both
  // answers exist, describing the same group changes nothing, and keeping it
  // holds the column order steady.
  const [pendingCompare, setPendingCompare] = useState<PendingCompare | null>(
    () =>
      autoRespond && initialCompareModel
        ? {
            // Deterministic rather than random: this value is decided during
            // render, and a fresh uuid on the client would not match the one
            // the server rendered with.
            comparisonGroupId: `${conversationId}::${initialMessages.length}`,
            models: [initialModel ?? DEFAULT_MODEL, initialCompareModel],
          }
        : null,
  );

  // The transport is built once per conversation. Nothing that changes, such as
  // the model or the comparison group, can be baked into it. Those travel per
  // request and are merged in from the send options.
  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatUIMessage>({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages, body }) => ({
          body: { messages, conversationId, ...body },
        }),
      }),
    [conversationId],
  );

  // The server renders the sidebar, so it doesn't know this conversation just
  // got a reply. But router.refresh() refetches the whole route, meaning every
  // message in this conversation, so doing it per turn gets more expensive the
  // longer the conversation is. The entry is already correct after the first
  // answer; only its position in the "recently updated" order can drift, and
  // that settles on the next navigation.
  const refreshedRef = useRef(
    initialMessages.some((message) => message.role === "assistant"),
  );
  const refreshSidebarOnce = useCallback(() => {
    if (refreshedRef.current) return;
    refreshedRef.current = true;
    router.refresh();
  }, [router]);

  const primary = useChat<ChatUIMessage>({
    id: conversationId,
    messages: initialMessages,
    transport,
    // Coalesce token updates. Without this every delta is its own React state
    // update, so a fast provider re-renders the transcript ~100 times a second
    // and the main thread never gets to paint.
    throttle: 50,
    onFinish: refreshSidebarOnce,
  });

  // The second answer streams on its own connection. It keeps no transcript of
  // its own: every request carries the full message list explicitly, so this
  // instance exists purely to own one in-flight response.
  const secondary = useChat<ChatUIMessage>({
    id: `${conversationId}::compare`,
    messages: [],
    transport,
    throttle: 50,
  });

  const bodyFor = useCallback(
    (spec: ModelSpec, comparisonGroupId?: string) => {
      // Read at send time, straight from browser storage. It is never held in
      // component state and never leaves this request.
      const apiKey = apiKeyFor(spec.providerId);
      return {
        providerId: spec.providerId,
        modelId: spec.modelId,
        ...(apiKey ? { apiKey } : {}),
        ...(comparisonGroupId ? { comparisonGroupId } : {}),
      };
    },
    [],
  );

  const send = useCallback(
    (text: string) => {
      if (!compareModel) {
        void primary.sendMessage({ text }, { body: bodyFor(model) });
        return;
      }

      // Both halves send the same user message id, so the server upserts one
      // user row, and the same group id, which is what pairs the answers.
      const comparisonGroupId = crypto.randomUUID();
      const userMessage = {
        id: crypto.randomUUID(),
        role: "user" as const,
        parts: [{ type: "text" as const, text }],
      };
      const history = [...primary.messages, userMessage];

      setPendingCompare({
        comparisonGroupId,
        models: [model, compareModel],
      });

      void primary.sendMessage(userMessage, {
        body: bodyFor(model, comparisonGroupId),
      });
      void secondary.sendMessage(userMessage, {
        // The secondary keeps no history, so the context is passed explicitly.
        body: { ...bodyFor(compareModel, comparisonGroupId), messages: history },
      });
    },
    [bodyFor, compareModel, model, primary, secondary],
  );

  const autoRespondFired = useRef(false);
  useEffect(() => {
    if (!autoRespond || autoRespondFired.current) return;
    autoRespondFired.current = true;

    const comparisonGroupId = pendingCompare?.comparisonGroupId;
    if (!compareModel || !comparisonGroupId) {
      void primary.regenerate({ body: bodyFor(model) });
      return;
    }

    const lastUserMessage = initialMessages.at(-1);
    void primary.regenerate({ body: bodyFor(model, comparisonGroupId) });
    if (lastUserMessage) {
      void secondary.sendMessage(lastUserMessage, {
        body: {
          ...bodyFor(compareModel, comparisonGroupId),
          messages: initialMessages,
        },
      });
    }
    // Runs once on mount; the chat helpers are stable for a given conversation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRespond]);

  const primaryBusy =
    primary.status === "submitted" || primary.status === "streaming";
  const secondaryBusy =
    secondary.status === "submitted" || secondary.status === "streaming";
  const busy = primaryBusy || secondaryBusy;

  const items = useMemo(
    () => buildTranscript(primary.messages, secondary.messages, pendingCompare),
    [primary.messages, secondary.messages, pendingCompare],
  );

  const error = primary.error ?? secondary.error;

  function retry() {
    primary.clearError();
    secondary.clearError();
    void primary.regenerate({ body: bodyFor(model) });
  }

  function stopAll() {
    primary.stop();
    secondary.stop();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/*
        Announce the state of the request, not the tokens. A live region over
        the streaming text itself would read the answer out word by word as it
        arrives, which is unusable.
      */}
      <p aria-live="polite" className="sr-only">
        {busy
          ? `Generating with ${model.label}${compareModel ? ` and ${compareModel.label}` : ""}`
          : ""}
      </p>

      <MessageList items={items} streaming={busy} />

      <div className="shrink-0">
        <div
          className={[
            "mx-auto w-full px-6 pb-4 pt-7 transition-[max-width] duration-300 motion-reduce:transition-none",
            compareModel ? "max-w-5xl" : "max-w-3xl",
          ].join(" ")}
        >
          {error ? <ErrorNotice message={error.message} onRetry={retry} /> : null}
          <Composer
            autoFocus
            busy={busy}
            onStop={stopAll}
            onSubmit={send}
            leading={
              <>
                <ModelPicker value={model} onChange={setModel} disabled={busy} />
                <CompareControl
                  primary={model}
                  compare={compareModel}
                  onChange={setCompareModel}
                  disabled={busy}
                />
                <SystemPromptPicker
                  prompts={prompts}
                  value={activePromptId}
                  disabled={busy}
                  onChange={(next) => {
                    setActivePromptId(next);
                    // Stored on the conversation, so the next send picks it up
                    // server-side, and so do both halves of a comparison.
                    void setConversationSystemPrompt(conversationId, next);
                  }}
                />
              </>
            }
          />
        </div>
      </div>
    </div>
  );
}

function ErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="mb-3 flex items-center justify-between gap-4 rounded border border-destructive/40 bg-destructive/10 px-4 py-3"
    >
      <p className="text-sm text-foreground">{message}</p>
      <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
