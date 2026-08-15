"use client";

import { ScrollText } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type PromptOption = { id: string; name: string };

const NONE = "__none__";

/**
 * Instructions apply to the whole conversation, so both halves of a comparison
 * run against the same ones.
 */
export function SystemPromptPicker({
  prompts,
  value,
  onChange,
  disabled = false,
}: {
  prompts: PromptOption[];
  value: string | null;
  onChange: (systemPromptId: string | null) => void;
  disabled?: boolean;
}) {
  const active = prompts.find((prompt) => prompt.id === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 min-w-0 max-w-[11rem] shrink gap-1.5 px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground"
        >
          <ScrollText className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{active ? active.name : "No prompt"}</span>
          <span className="sr-only">Change system prompt</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuRadioGroup
          value={value ?? NONE}
          onValueChange={(next) => onChange(next === NONE ? null : next)}
        >
          <DropdownMenuRadioItem value={NONE}>No prompt</DropdownMenuRadioItem>
          {prompts.map((prompt) => (
            <DropdownMenuRadioItem key={prompt.id} value={prompt.id}>
              <span className="truncate">{prompt.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            {prompts.length === 0 ? "Add instructions…" : "Manage instructions…"}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
