"use client";

import { Columns2, X } from "lucide-react";

import { ModelPicker } from "@/components/chat/model-picker";
import { Button } from "@/components/ui/button";
import { MODELS, type ModelSpec } from "@/lib/ai/providers";

/**
 * Compare mode is off until asked for: a first-time user should meet a plain
 * chat, not a split screen. Off, this is one quiet button; on, it becomes a
 * second model picker that can be dismissed.
 */
export function CompareControl({
  primary,
  compare,
  onChange,
  disabled = false,
}: {
  primary: ModelSpec;
  compare: ModelSpec | null;
  onChange: (model: ModelSpec | null) => void;
  disabled?: boolean;
}) {
  if (!compare) {
    const suggestion = MODELS.find(
      (m) => m.providerId !== primary.providerId,
    );
    if (!suggestion) return null;

    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={() => onChange(suggestion)}
        aria-label="Add model to compare"
        className="h-7 min-w-0 shrink gap-1.5 px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground"
      >
        <Columns2 className="size-3 shrink-0" aria-hidden />
        {/* Full phrase where it fits; the aria-label carries it regardless. */}
        <span className="hidden truncate md:inline">Add model to compare</span>
        <span className="truncate md:hidden">Compare</span>
      </Button>
    );
  }

  return (
    <span className="flex min-w-0 items-center gap-0.5">
      <span
        aria-hidden
        className="shrink-0 px-1 font-mono text-[11px] text-muted-foreground"
      >
        vs
      </span>
      <ModelPicker value={compare} onChange={onChange} disabled={disabled} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={() => onChange(null)}
        aria-label="Remove comparison model"
        className="size-7 shrink-0 p-0 text-muted-foreground hover:text-foreground"
      >
        <X className="size-3" aria-hidden />
      </Button>
    </span>
  );
}
