"use client";

import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MODELS,
  PROVIDER_IDS,
  PROVIDER_LABELS,
  findModel,
  type ModelSpec,
} from "@/lib/ai/providers";

function toKey(model: ModelSpec) {
  return `${model.providerId}/${model.modelId}`;
}

export function ModelPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: ModelSpec;
  onChange: (model: ModelSpec) => void;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          // `shrink` overrides the Button base's shrink-0 so the label can
          // truncate instead of forcing the row to wrap.
          className="h-7 min-w-0 shrink gap-1.5 px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground"
        >
          <span className="truncate">{value.label}</span>
          <ChevronDown className="size-3 shrink-0" aria-hidden />
          <span className="sr-only">Change model</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuRadioGroup
          value={toKey(value)}
          onValueChange={(key) => {
            const [providerId, modelId] = key.split("/");
            const model = findModel(providerId, modelId);
            if (model) onChange(model);
          }}
        >
          {PROVIDER_IDS.map((providerId, index) => (
            <div key={providerId}>
              {index > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuLabel className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {PROVIDER_LABELS[providerId]}
              </DropdownMenuLabel>
              {MODELS.filter((model) => model.providerId === providerId).map(
                (model) => (
                  <DropdownMenuRadioItem key={toKey(model)} value={toKey(model)}>
                    {model.label}
                  </DropdownMenuRadioItem>
                ),
              )}
            </div>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
