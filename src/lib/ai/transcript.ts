import { MODELS } from "@/lib/ai/providers";
import type { ChatUIMessage } from "@/lib/ai/types";

export type ModelRef = { providerId: string; modelId: string };

export type CompareColumn = {
  model: ModelRef;
  /** Null while this column's answer has not started arriving. */
  message: ChatUIMessage | null;
};

export type TranscriptItem =
  | { kind: "user"; key: string; message: ChatUIMessage }
  | { kind: "single"; key: string; message: ChatUIMessage }
  | { kind: "compare"; key: string; columns: CompareColumn[] };

/**
 * A compare turn that is currently streaming. The two answers arrive on
 * separate connections and may not exist yet, so the models are named up front
 * and the columns are rendered before either has produced a token.
 */
export type PendingCompare = {
  comparisonGroupId: string;
  models: [ModelRef, ModelRef];
};

/**
 * Column order follows the model registry, not arrival order.
 *
 * The two answers are persisted by two independent requests, so which one hits
 * the database first is a race. Ordering by the registry means the columns sit
 * in the same places while streaming and after a reload.
 */
function registryIndex(model: ModelRef): number {
  const index = MODELS.findIndex(
    (m) => m.providerId === model.providerId && m.modelId === model.modelId,
  );
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function sortColumns(columns: CompareColumn[]): CompareColumn[] {
  return [...columns].sort((a, b) => registryIndex(a.model) - registryIndex(b.model));
}

function modelOf(message: ChatUIMessage): ModelRef {
  return {
    providerId: message.metadata?.providerId ?? "",
    modelId: message.metadata?.modelId ?? "",
  };
}

function sameModel(a: ModelRef, b: ModelRef) {
  return a.providerId === b.providerId && a.modelId === b.modelId;
}

/**
 * Fold a flat message list into render items, pairing the two answers of a
 * compare turn into columns.
 *
 * `extra` holds answers streaming on a second connection, which are not part of
 * the primary transcript yet.
 */
export function buildTranscript(
  messages: ChatUIMessage[],
  extra: ChatUIMessage[] = [],
  pending: PendingCompare | null = null,
): TranscriptItem[] {
  const items: TranscriptItem[] = [];

  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];

    if (message.role === "user") {
      items.push({ kind: "user", key: message.id, message });
      continue;
    }

    const groupId = message.metadata?.comparisonGroupId;
    if (!groupId) {
      items.push({ kind: "single", key: message.id, message });
      continue;
    }

    // Collect every answer belonging to this group: persisted siblings sitting
    // next to it, plus anything still streaming on the other connection.
    const group = [message];
    while (
      i + 1 < messages.length &&
      messages[i + 1].role === "assistant" &&
      messages[i + 1].metadata?.comparisonGroupId === groupId
    ) {
      group.push(messages[++i]);
    }
    for (const candidate of extra) {
      if (
        candidate.metadata?.comparisonGroupId === groupId &&
        !group.some((m) => m.id === candidate.id)
      ) {
        group.push(candidate);
      }
    }

    const isPending = pending?.comparisonGroupId === groupId;
    const columns: CompareColumn[] = isPending
      ? pending.models.map((model) => ({
          model,
          message: group.find((m) => sameModel(modelOf(m), model)) ?? null,
        }))
      : group.map((m) => ({ model: modelOf(m), message: m }));

    items.push({
      kind: columns.length > 1 ? "compare" : "single",
      key: groupId,
      ...(columns.length > 1
        ? { columns: sortColumns(columns) }
        : { message: group[0] }),
    } as TranscriptItem);
  }

  // A compare turn whose answers have not started yet: no assistant message
  // carries the group id, so the loop above never emitted its columns.
  if (pending && !items.some((item) => item.key === pending.comparisonGroupId)) {
    items.push({
      kind: "compare",
      key: pending.comparisonGroupId,
      columns: sortColumns(
        pending.models.map((model) => ({
          model,
          message:
            extra.find(
              (m) =>
                m.metadata?.comparisonGroupId === pending.comparisonGroupId &&
                sameModel(modelOf(m), model),
            ) ?? null,
        })),
      ),
    });
  }

  return items;
}
