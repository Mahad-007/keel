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

/**
 * What a movement means, in a clause with no figures in it.
 *
 * The label says what happened in three words and these say why it matters in
 * one sentence. Two fields rather than one because a digest is read at two
 * speeds: somebody scanning the headings wants to know whether to read on, and
 * somebody who has stopped at a line wants to know what it is asking of them.
 *
 * No figures, for the reason `REASON_CLAUSE` has none: the renderer has the
 * entry and will print the money and the shares, and a clause quoting them
 * would be the same number twice on one line. What the clause carries instead
 * is the *comparison* — against the record, against nothing, against figures
 * that have stopped working — which is the one thing no column can say.
 *
 * Present tense, and each one ends. The consequence belongs to whoever reads
 * it: "so somebody has to decide whether to keep logging hours" is a clause
 * that reads well once and badly five times, and a digest is five lines.
 *
 * A record over every movement, so a seventh is a compile error in the one
 * file that has to have words for it.
 */
export const DIGEST_MOVEMENT_CLAUSE: Record<DigestMovement, string> = {
  raised: "Flagged for the first time, so nobody has been told about it yet.",
  worsened: "Worse now than when it was last reported.",
  changed: "Flagged for something other than what was last reported.",
  standing: "Flagged for what it was last reported for, and still flagged.",
  unreadable:
    "A warning stands against it and this week's figures could not be read, so nothing checked it.",
  recovered: "No longer flagged, so the warning against it comes down.",
};

/**
 * What one movement means.
 *
 * A function over the record, for the reason `digestMovementLabel` is one.
 */
export function digestMovementClause(movement: DigestMovement): string {
  return DIGEST_MOVEMENT_CLAUSE[movement];
}

/**
 * What a movement is called inside a sentence, as opposed to at the head of a
 * line.
 *
 * Lower case and read as a predicate — "1 newly flagged" rather than "1 Newly
 * flagged" — because the opening line of a digest is a sentence and a heading
 * dropped into one reads like a bug. The same arrangement `RISK_BAND_PHRASES`
 * makes beside `RISK_BAND_LABELS`, and for the same reason: lowercasing the
 * label at the call site works until a label has a proper noun in it.
 *
 * The words are the labels' words wherever the labels read as predicates
 * already, so the opening line and the line it is about cannot come to call
 * one movement two things.
 */
export const DIGEST_MOVEMENT_PHRASES: Record<DigestMovement, string> = {
  raised: "newly flagged",
  worsened: "worse than reported",
  changed: "changed since reported",
  standing: "already reported",
  unreadable: "no longer readable",
  recovered: "recovered",
};
