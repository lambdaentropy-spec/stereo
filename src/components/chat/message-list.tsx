"use client";

import { ArrowDown } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";

import { Markdown } from "@/components/chat/markdown";
import { modelLabel, providerLabel } from "@/lib/ai/providers";
import type { CompareColumn, TranscriptItem } from "@/lib/ai/transcript";
import {
  messageText,
  type ChatMetadata,
  type ChatUIMessage,
} from "@/lib/ai/types";

type MessageListProps = {
  items: TranscriptItem[];
  /** True while an answer is still arriving. */
  streaming: boolean;
};

/** How close to the end still counts as "following the answer". */
const FOLLOW_THRESHOLD_PX = 80;

export function MessageList({ items, streaming }: MessageListProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const frameRef = useRef<number | null>(null);
  const previousCountRef = useRef(items.length);
  // Drives the jump-to-latest button. Kept separate from `pinnedRef` because
  // this one has to re-render, and it is only set when the answer changes.
  const [atBottom, setAtBottom] = useState(true);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    pinnedRef.current = true;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior });
  }, []);

  // Follow the stream, but stop following the moment the reader scrolls up.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    function onScroll() {
      if (!scroller) return;
      const distanceFromBottom =
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      const following = distanceFromBottom < FOLLOW_THRESHOLD_PX;
      pinnedRef.current = following;
      // Only on a real transition, so a streaming answer doesn't re-render the
      // whole transcript on every scroll event it causes.
      setAtBottom((wasAtBottom) =>
        wasAtBottom === following ? wasAtBottom : following,
      );
    }
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  // Setting scrollTop inside a frame, rather than scrollIntoView on every
  // render: scrollIntoView forces a synchronous layout, and this effect runs on
  // every token because `items` is a fresh array each time.
  useEffect(() => {
    // A new turn re-attaches the view to the bottom even if the reader had
    // drifted up, so sending a message always shows the answer arriving.
    if (items.length > previousCountRef.current) pinnedRef.current = true;
    previousCountRef.current = items.length;

    if (!pinnedRef.current) return;
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const scroller = scrollerRef.current;
      if (!scroller) return;
      // Instant while text is arriving: a smooth animation can't keep up with
      // content that grows every frame, and it fights the reader.
      scroller.scrollTop = scroller.scrollHeight;
    });
  });

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  // Compare turns need room to breathe; a single column stays narrow so prose
  // keeps a readable measure.
  const hasCompare = items.some((item) => item.kind === "compare");
  const lastIndex = items.length - 1;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollerRef} className="flex-1 overflow-y-auto">
        <div
          className={[
            // Extra top padding below md leaves room for the drawer trigger,
            // which is fixed to the top-left corner on small screens.
            "mx-auto w-full px-6 pb-14 pt-16 transition-[max-width] duration-300 motion-reduce:transition-none md:pt-10",
            hasCompare ? "max-w-5xl" : "max-w-3xl",
          ].join(" ")}
        >
          <ol className="space-y-8">
            {items.map((item, index) => {
              // Only the final item can be mid-flight. Everything above it is
              // settled, so it must not be told anything is streaming, which is
              // what lets the memo below hold.
              const live = streaming && index === lastIndex;

              if (item.kind === "user") {
                return <UserMessage key={item.key} message={item.message} />;
              }
              if (item.kind === "single") {
                return (
                  <SingleAnswer
                    key={item.key}
                    message={item.message}
                    streaming={live}
                  />
                );
              }
              return (
                <CompareRow
                  key={item.key}
                  columns={item.columns}
                  streaming={live}
                />
              );
            })}
          </ol>
        </div>
      </div>

      {!atBottom ? (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          aria-label={
            streaming ? "Jump to the answer arriving" : "Jump to latest message"
          }
          className="pinned-glow absolute bottom-4 left-1/2 flex size-9 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-surface-raised text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowDown className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

const UserMessage = memo(function UserMessage({
  message,
}: {
  message: ChatUIMessage;
}) {
  return (
    <li className="flex justify-end">
      <div className="max-w-[85%] whitespace-pre-wrap rounded border border-border bg-surface-raised px-4 py-3 text-[15px] leading-7">
        {messageText(message)}
      </div>
    </li>
  );
});

const SingleAnswer = memo(function SingleAnswer({
  message,
  streaming,
}: {
  message: ChatUIMessage;
  streaming: boolean;
}) {
  return (
    <li className="border-l-2 border-rail pl-5">
      <Answer message={message} streaming={streaming} />
    </li>
  );
});

const CompareRow = memo(function CompareRow({
  columns,
  streaming,
}: {
  columns: CompareColumn[];
  streaming: boolean;
}) {
  return (
    <li>
      <div className="grid gap-px overflow-hidden md:grid-cols-2">
        {columns.map((column) => (
          <CompareCell
            key={`${column.model.providerId}/${column.model.modelId}`}
            column={column}
            streaming={streaming}
          />
        ))}
      </div>
    </li>
  );
});

/**
 * One column of a compare turn. The rail is the shared visual language with
 * single answers, brightening to the accent while this column is still
 * producing so the eye can see, peripherally, which model is still thinking.
 */
const CompareCell = memo(function CompareCell({
  column,
  streaming,
}: {
  column: CompareColumn;
  streaming: boolean;
}) {
  const text = column.message ? messageText(column.message) : "";
  const done = text.length > 0 && !streaming;
  const live = streaming && !done;

  return (
    <div
      className={[
        "border-l-2 px-5 py-1 transition-colors motion-reduce:transition-none",
        live ? "border-primary" : "border-rail",
      ].join(" ")}
    >
      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        {providerLabel(column.model.providerId)}
        <span className="mx-1.5" aria-hidden>
          /
        </span>
        <span className="normal-case tracking-normal">
          {modelLabel(column.model.providerId, column.model.modelId)}
        </span>
      </p>
      {text.length > 0 ? (
        <>
          <Markdown highlight={!live}>{text}</Markdown>
          {live ? <StreamingCaret /> : null}
        </>
      ) : (
        <ThinkingIndicator />
      )}
      {column.message ? (
        <MessageAttribution metadata={column.message.metadata} tokensOnly />
      ) : null}
    </div>
  );
});

function Answer({
  message,
  streaming,
}: {
  message: ChatUIMessage;
  streaming: boolean;
}) {
  const text = messageText(message);
  return (
    <>
      {text.length > 0 ? (
        // Highlighting is skipped while the text is still arriving; the parse
        // runs on every update and language detection dominates its cost.
        <Markdown highlight={!streaming}>{text}</Markdown>
      ) : (
        <ThinkingIndicator />
      )}
      {streaming && text.length > 0 ? <StreamingCaret /> : null}
      <MessageAttribution metadata={message.metadata} />
    </>
  );
}

/**
 * Which model produced this answer, and roughly what it cost. Mono, quiet, and
 * always present once known. The point of the app is comparing models, so the
 * attribution is data, not decoration.
 *
 * In a compare column the model is already named above, so only the count runs.
 */
function MessageAttribution({
  metadata,
  tokensOnly = false,
}: {
  metadata?: ChatMetadata;
  tokensOnly?: boolean;
}) {
  if (tokensOnly) {
    if (typeof metadata?.tokenCount !== "number") return null;
    return (
      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
        {metadata.tokenCount} tok
      </p>
    );
  }

  if (!metadata?.providerId || !metadata.modelId) return null;

  return (
    <p className="mt-3 font-mono text-[11px] text-muted-foreground">
      <span className="uppercase tracking-[0.14em]">
        {providerLabel(metadata.providerId)}
      </span>
      {" · "}
      {modelLabel(metadata.providerId, metadata.modelId)}
      {typeof metadata.tokenCount === "number"
        ? ` · ${metadata.tokenCount} tok`
        : null}
    </p>
  );
}

/** Shown between "request sent" and "first token arrived". */
function ThinkingIndicator() {
  return (
    <p
      className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground motion-safe:animate-pulse"
      role="status"
    >
      Generating…
    </p>
  );
}

function StreamingCaret() {
  return (
    <span
      aria-hidden
      className="ml-0.5 inline-block h-4 w-[2px] translate-y-[3px] bg-primary motion-safe:animate-pulse"
    />
  );
}
