import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";

/**
 * Markdown renderer for assistant answers.
 *
 * Element styling is explicit rather than coming from a typography plugin, so
 * the prose sits on the app's own type and colour scale.
 *
 * Two things here are load-bearing for performance:
 *
 * 1. The component is memoised on its text. react-markdown re-parses the whole
 *    document on every render, so without this, one token arriving re-parsed
 *    every finished answer on screen, so the cost grew with the length of the
 *    conversation, not the length of the answer.
 * 2. Highlighting is off while an answer is streaming. highlight.js guesses the
 *    language of unlabelled blocks, which measured ~10x the cost of the parse
 *    itself; the answer is highlighted once, when it stops changing.
 */

// Hoisted: a fresh object here would be a new prop for react-markdown on every
// render, defeating any memoisation below it.
const components: Components = {
  p: ({ children }) => <p className="mb-4 last:mb-0">{children}</p>,
  h1: ({ children }) => (
    <h1 className="mt-6 mb-3 text-lg font-medium first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-6 mb-3 text-base font-medium first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-5 mb-2 text-sm font-medium uppercase tracking-wide text-muted-foreground first:mt-0">
      {children}
    </h3>
  ),
  ul: ({ children }) => (
    <ul className="mb-4 list-disc space-y-1 pl-5 last:mb-0 marker:text-rail">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-4 list-decimal space-y-1 pl-5 last:mb-0 marker:text-muted-foreground">
      {children}
    </ol>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline decoration-rail underline-offset-2 hover:decoration-primary"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mb-4 border-l-2 border-rail pl-4 text-muted-foreground last:mb-0">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-border" />,
  table: ({ children }) => (
    <div className="mb-4 overflow-x-auto last:mb-0">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-card px-3 py-2 text-left font-mono text-xs font-normal uppercase tracking-wide text-muted-foreground">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-3 py-2 align-top">{children}</td>
  ),
  code: ({ className, children, ...props }) => {
    // A language class only appears on fenced blocks; anything without one is
    // inline. While streaming there is no highlighter, so fall back to the
    // node's own position: inline code never contains a newline.
    const isBlock =
      Boolean(className) || String(children ?? "").includes("\n");
    if (!isBlock) {
      return (
        <code
          className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="mb-4 overflow-x-auto rounded border border-border bg-card p-4 font-mono text-[13px] leading-6 last:mb-0">
      {children}
    </pre>
  ),
};

const remarkPlugins = [remarkGfm];
const rehypePluginsHighlighted = [rehypeHighlight];
const rehypePluginsPlain: [] = [];

function MarkdownImpl({
  children,
  highlight = true,
}: {
  children: string;
  /** Off while the text is still arriving. */
  highlight?: boolean;
}) {
  return (
    <div className="text-[15px] leading-7 text-foreground">
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={highlight ? rehypePluginsHighlighted : rehypePluginsPlain}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export const Markdown = memo(MarkdownImpl);
