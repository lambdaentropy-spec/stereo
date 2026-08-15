import { describe, expect, it } from "vitest";

import { FALLBACK_TITLE, deriveTitle } from "@/lib/title";

describe("deriveTitle", () => {
  it("uses a short prompt as the title unchanged", () => {
    expect(deriveTitle("Explain closures")).toBe("Explain closures");
  });

  it("collapses newlines and runs of whitespace", () => {
    expect(deriveTitle("  Explain   closures\n  in   JavaScript  ")).toBe(
      "Explain closures in JavaScript",
    );
  });

  it("falls back when the prompt is empty or only whitespace", () => {
    expect(deriveTitle("")).toBe(FALLBACK_TITLE);
    expect(deriveTitle("   \n\t  ")).toBe(FALLBACK_TITLE);
  });

  it("truncates a long prompt at a word boundary", () => {
    const title = deriveTitle(
      "Write a Python function that parses an ISO 8601 timestamp and returns a datetime",
    );
    expect(title.endsWith("…")).toBe(true);
    // Cut on a space, so the character before the ellipsis is not mid-word.
    expect(title).toBe("Write a Python function that parses an ISO 8601 timestamp…");
  });

  it("still truncates when there is no usable word boundary", () => {
    // A single long token has no space to cut on; the title must not collapse
    // to almost nothing, and must not run on forever either.
    const title = deriveTitle("A".repeat(90));
    expect(title.endsWith("…")).toBe(true);
    expect(title.length).toBeLessThanOrEqual(61);
    expect(title.length).toBeGreaterThan(50);
  });
});
