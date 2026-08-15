const MAX_TITLE_LENGTH = 60;

export const FALLBACK_TITLE = "New conversation";

/**
 * Turn the first user message into a sidebar title.
 *
 * Collapses whitespace and cuts at a word boundary so titles don't end
 * mid-word. A boundary that would throw away most of the line is ignored,
 * since a single long token shouldn't collapse the title to one word.
 */
export function deriveTitle(firstMessage: string): string {
  const normalised = firstMessage.replace(/\s+/g, " ").trim();
  if (normalised.length === 0) return FALLBACK_TITLE;
  if (normalised.length <= MAX_TITLE_LENGTH) return normalised;

  const clipped = normalised.slice(0, MAX_TITLE_LENGTH);
  const lastSpace = clipped.lastIndexOf(" ");
  const cut = lastSpace > MAX_TITLE_LENGTH * 0.6 ? lastSpace : clipped.length;
  return `${clipped.slice(0, cut).trimEnd()}…`;
}
