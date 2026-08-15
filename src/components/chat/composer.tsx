"use client";

import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

type ComposerProps = {
  onSubmit: (text: string) => void;
  /** A response is streaming: the send button becomes a stop button. */
  busy?: boolean;
  onStop?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  /** Controls shown at the left of the footer row, such as the model picker. */
  leading?: React.ReactNode;
};

const MAX_HEIGHT_PX = 240;

export function Composer({
  onSubmit,
  busy = false,
  onStop,
  placeholder = "Send a message…",
  autoFocus = false,
  leading,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the content, then scroll.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !busy;

  function submit() {
    if (!canSend) return;
    onSubmit(value.trim());
    setValue("");
  }

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="composer rounded border border-border bg-surface-raised"
      >
        <label className="sr-only" htmlFor="composer">
          Message
        </label>
        <textarea
          id="composer"
          ref={textareaRef}
          rows={1}
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            // Enter sends; Shift+Enter is a newline. Don't hijack an IME commit.
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit();
            }
          }}
          // The container carries the focus treatment, so the textarea itself
          // opts out of the app-wide focus ring rather than drawing a second one.
          className="block w-full resize-none bg-transparent px-4 py-3 text-[15px] leading-6 text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        {/*
          One row, never wrapping: the pickers share the space that's left and
          truncate, while the send button keeps its full width.
        */}
        <div className="flex items-center gap-2 px-3 pb-3">
          <div className="flex min-w-0 flex-1 items-center gap-1">{leading}</div>
          {busy ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onStop}
              aria-label="Stop generating"
              className="shrink-0"
            >
              <Square className="size-3.5" aria-hidden />
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              size="sm"
              disabled={!canSend}
              aria-label="Send message"
              className="shrink-0"
            >
              <ArrowUp className="size-3.5" aria-hidden />
              Send
            </Button>
          )}
        </div>
      </form>

      {/* Below the box and always present, so it never shifts the controls. */}
      <p className="mt-2 px-1 font-mono text-[10px] leading-none text-muted-foreground/80">
        <kbd className="not-italic">Enter</kbd> to send ·{" "}
        <kbd className="not-italic">Shift+Enter</kbd> newline
      </p>
    </div>
  );
}
