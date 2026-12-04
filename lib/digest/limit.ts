import type { DigestEntry } from "./entry";

/**
 * How long a digest is allowed to be.
 *
 * Every other view in this app shows everything it has, because a page can be
 * scrolled and a table can be scanned. A message cannot. A weekly mail listing
 * forty engagements is a weekly mail nobody opens twice, and the forty-first
 * week it arrives it will be deleted unread — at which point the one project
 * that needed a conversation is lost along with the thirty-nine that did not.
 *
 * So the digest is capped, and because it is ranked worst-first the cap keeps
 * the worst. What it leaves out is counted and said, which is the part that
 * makes the cap honest: "and 7 more" is a sentence a reader can act on, and a
 * list that quietly stopped at twelve is not.
 */

/**
 * How many entries a digest lists: twelve.
 *
 * A dozen rather than five or twenty, and the figure is about reading rather
 * than about risk. Twelve lines is about as much as anybody reads off a
 * message before deciding to open the app instead — and a studio with more
 * than twelve engagements in trouble at once has a problem the digest cannot
 * help with, which is the case the count of what was left out is for.
 *
 * Not configurable, and saying so is better than implying the number was
 * arrived at by anybody other than whoever wrote it down. Day 038 is the
 * pattern for making a figure like this a setting; this one is not, yet, which
 * is why `limitDigestEntries` takes it as an argument — the rule and the
 * number it is applied at are two separate things, and every test below sets a
 * shorter one.
 */
export const DIGEST_ENTRY_LIMIT = 12;

/** The entries a digest lists, and how many it had to leave out. */
export type LimitedEntries = {
  /** The entries that are in the message, worst first. */
  readonly listed: readonly DigestEntry[];
  /** How many ranked below the last of them and were left out. */
  readonly omitted: number;
};

/**
 * The first few entries, and a count of the rest.
 *
 * Takes the entries already ranked, because a cap over an unranked list keeps
 * an arbitrary twelve — which is the one way this function could do real harm,
 * and it is not something it can check for itself. The digest ranks and then
 * limits, in that order, in one place.
 *
 * A limit that is not a whole number of at least one lists nothing and omits
 * everything, rather than throwing or quietly showing the whole list. Nought is
 * a legible instruction — a digest of counts with no lines in it — and a
 * negative or fractional or `NaN` one is a mistyped setting whose only safe
 * reading is the same. `slice` would answer a negative one by counting from the
 * end of the list, which would silently send the *best* news and leave out the
 * worst.
 *
 * The condition is written as a claim the limit has to satisfy rather than as
 * one it has to avoid, because `NaN` is neither less than one nor greater than
 * it: written the other way round, a mistyped setting walked straight through
 * the guard and came back as `NaN` projects omitted, which `describeOmitted`
 * would have printed in the message.
 *
 * `omitted` is counted off what was listed rather than off the limit, so the
 * two halves of the answer cannot disagree about one list. Off the limit they
 * could: a limit of two and a half lists two entries and omits three and a
 * half of six, which is not a number of projects.
 */
export function limitDigestEntries(
  entries: readonly DigestEntry[],
  limit: number = DIGEST_ENTRY_LIMIT,
): LimitedEntries {
  if (!(Number.isInteger(limit) && limit >= 1)) {
    return { listed: [], omitted: entries.length };
  }

  const listed = entries.slice(0, limit);
  return { listed, omitted: entries.length - listed.length };
}
