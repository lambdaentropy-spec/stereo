"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import {
  createSystemPrompt,
  deleteSystemPrompt,
  updateSystemPrompt,
} from "@/app/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type PromptSummary = { id: string; name: string; body: string };

export function PromptLibrary({ prompts }: { prompts: PromptSummary[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="space-y-3">
      {prompts.length === 0 && !creating ? (
        <p className="rounded border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No saved instructions yet.
        </p>
      ) : null}

      <ul className="space-y-3">
        {prompts.map((prompt) =>
          editing === prompt.id ? (
            <li key={prompt.id}>
              <PromptForm
                prompt={prompt}
                onDone={() => setEditing(null)}
                submitLabel="Save"
              />
            </li>
          ) : (
            <li
              key={prompt.id}
              className="rounded border border-border bg-card px-4 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs uppercase tracking-[0.14em] text-foreground">
                    {prompt.name}
                  </p>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {prompt.body}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="size-7 p-0 text-muted-foreground hover:text-foreground"
                    aria-label={`Edit ${prompt.name}`}
                    onClick={() => setEditing(prompt.id)}
                  >
                    <Pencil className="size-3.5" aria-hidden />
                  </Button>
                  <DeletePromptButton prompt={prompt} />
                </div>
              </div>
            </li>
          ),
        )}
      </ul>

      {creating ? (
        <PromptForm onDone={() => setCreating(false)} submitLabel="Save" />
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setCreating(true)}
        >
          <Plus className="size-3.5" aria-hidden />
          New instructions
        </Button>
      )}
    </div>
  );
}

function PromptForm({
  prompt,
  onDone,
  submitLabel,
}: {
  prompt?: PromptSummary;
  onDone: () => void;
  submitLabel: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4 rounded border border-border bg-card px-4 py-4"
      action={(formData) => {
        startTransition(async () => {
          if (prompt) {
            await updateSystemPrompt(prompt.id, formData);
          } else {
            await createSystemPrompt(formData);
          }
          onDone();
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`name-${prompt?.id ?? "new"}`}>Name</Label>
        <Input
          id={`name-${prompt?.id ?? "new"}`}
          name="name"
          required
          maxLength={80}
          defaultValue={prompt?.name}
          placeholder="Terse reviewer"
          autoFocus
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`body-${prompt?.id ?? "new"}`}>Instructions</Label>
        <Textarea
          id={`body-${prompt?.id ?? "new"}`}
          name="body"
          required
          rows={5}
          maxLength={8000}
          defaultValue={prompt?.body}
          placeholder="Answer in at most three sentences. No preamble."
          className="resize-y"
        />
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function DeletePromptButton({ prompt }: { prompt: PromptSummary }) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="size-7 p-0 text-muted-foreground hover:text-destructive"
        aria-label={`Delete ${prompt.name}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-3.5" aria-hidden />
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete these instructions?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-mono text-foreground">{prompt.name}</span>{" "}
              will be removed. Conversations using it keep their messages and
              fall back to no instructions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                setOpen(false);
                startTransition(() => deleteSystemPrompt(prompt.id));
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
