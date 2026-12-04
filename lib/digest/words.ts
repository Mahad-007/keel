import type { DigestMovement } from "./movement";

/**
 * The words a digest is read in.
 *
 * Day 042 renders the digest twice, as HTML and as plain text. Both of them
 * need the same sentences, and a sentence written in a renderer is a sentence
 * the other renderer writes differently — so the prose lives here, beside the
 * codes it is about, and the renderers lay it out.
 *
 * The same split `lib/health/words.ts` keeps against `lib/health/portfolio.ts`
 * and for the same reason, with one difference that matters: a portfolio row
 * says its clause *beside* the figures, because the table has columns for
 * them. A digest has no columns. Every clause here therefore says the
 * comparison and leaves the figures to the renderer, which has the entry and
 * can put them where the medium allows.
 */

/**
 * What each movement is called: four or five words, as a line's heading.
 *
 * Phrased from the reader's side rather than the record's. "Newly flagged"
 * rather than "Raised", because `raise` is what the alert machinery does to a
 * row and what the reader cares about is that this is the first they have
 * heard of it. The same for "Already reported", which is `suppress` seen from
 * the other end.
 *
 * A record over every movement rather than a chain of conditions, so a seventh
 * movement is a compile error here rather than a line with no heading on it.
 */
export const DIGEST_MOVEMENT_LABELS: Record<DigestMovement, string> = {
  raised: "Newly flagged",
  worsened: "Worse than reported",
  changed: "Changed since reported",
  standing: "Already reported",
  unreadable: "No longer readable",
  recovered: "Recovered",
};

/**
 * What one movement is called.
 *
 * A function over the record so a caller holding a movement does not have to
 * know it is safe to index with — which it is, the movement being a union of
 * six literals, but the record is also the thing that would be indexed with a
 * string from somewhere else the day a digest was regenerated from a stored
 * row.
 */
export function digestMovementLabel(movement: DigestMovement): string {
  return DIGEST_MOVEMENT_LABELS[movement];
}
