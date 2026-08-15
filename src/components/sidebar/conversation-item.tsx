"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { deleteConversation, renameConversation } from "@/app/actions";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

export type ConversationSummary = {
  id: string;
  title: string;
};

export function ConversationItem({
  conversation,
  active,
  onNavigate,
}: {
  conversation: ConversationSummary;
  active: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renaming) inputRef.current?.select();
  }, [renaming]);

  function commitRename(value: string) {
    setRenaming(false);
    if (value.trim() === conversation.title) return;
    startTransition(() => renameConversation(conversation.id, value));
  }

  function confirmDelete() {
    setConfirmingDelete(false);
    startTransition(async () => {
      await deleteConversation(conversation.id);
      // Leaving the page open on a deleted conversation would 404 on refresh.
      if (active) router.push("/");
    });
  }

  if (renaming) {
    return (
      <li>
        <form
          action={(formData) => commitRename(String(formData.get("title") ?? ""))}
        >
          <Input
            ref={inputRef}
            name="title"
            defaultValue={conversation.title}
            aria-label="Conversation title"
            className="h-8 text-sm"
            onBlur={(event) => commitRename(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setRenaming(false);
            }}
          />
        </form>
      </li>
    );
  }

  return (
    <li className="group/item relative">
      <Link
        href={`/c/${conversation.id}`}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={[
          "block truncate rounded py-1.5 pl-2 pr-8 text-sm transition-colors",
          active
            ? "bg-surface-raised text-foreground"
            : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
        ].join(" ")}
      >
        {conversation.title}
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Actions for ${conversation.title}`}
            // Hidden until hover on pointer devices, but always reachable by
            // keyboard and always visible on touch, where hover doesn't exist.
            className="absolute right-0.5 top-0.5 size-7 p-0 text-muted-foreground opacity-100 hover:text-foreground focus-visible:opacity-100 md:opacity-0 md:group-hover/item:opacity-100 md:data-[state=open]:opacity-100"
          >
            <MoreHorizontal className="size-3.5" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onSelect={() => setRenaming(true)}>
            <Pencil className="size-3.5" aria-hidden />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setConfirmingDelete(true)}
          >
            <Trash2 className="size-3.5" aria-hidden />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-mono text-foreground">
                {conversation.title}
              </span>{" "}
              and every message in it will be removed. This can&rsquo;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}
