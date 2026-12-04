import type { DigestEntry } from "./entry";
import {
  DIGEST_MOVEMENTS,
  isDigestFinding,
  isDigestNews,
  type DigestMovement,
} from "./movement";

/**
 * What a digest's entries add up to.
 *
 * Counted off the entries rather than off the rows they were built from, which
 * is the one thing to be careful about here. A row with nothing to report about
 * it is not in the entries, so counting the rows would report a studio's whole
 * portfolio as its week's news.
 *
 * Counted off *every* entry, including the ones the cap leaves out of the
 * message. The figures are claims about the studio and not about the list —
 * "4 at risk" has to stay true of a studio with forty of them — so a reader
 * who counts fewer lines than the figure is reading a capped list, and
 * `describeOmitted` is the sentence that says so. The alternative is worse
 * than a short list: a count taken off the first twelve entries would tell a
 * studio in real trouble that it had twelve problems.
 */

/**
 * How many entries each movement came to.
 *
 * Every movement is present, even at nought, so a caller reading one does not
 * have to tell a movement nothing reached from a movement it has misspelled.
 * The same arrangement `countByBand` and `countByOutcome` make.
 *
 * Built off `DIGEST_MOVEMENTS`, so a seventh movement is counted the day it is
 * added rather than the day somebody notices it was left out of a summary.
 */
export function countByMovement(
  entries: readonly DigestEntry[],
): Record<DigestMovement, number> {
  const counts = Object.fromEntries(
    DIGEST_MOVEMENTS.map((movement) => [movement, 0]),
  ) as Record<DigestMovement, number>;

  for (const entry of entries) counts[entry.movement] += 1;
  return counts;
}

/**
 * How many of the entries are projects to worry about.
 *
 * The headline figure, and it is deliberately not the length of the list: a
 * digest with five entries one of which is a recovery is a studio with four
 * problems, and reporting five would be telling somebody that the project they
 * fixed last week is still broken.
 */
export function countDigestFindings(entries: readonly DigestEntry[]): number {
  return entries.filter((entry) => isDigestFinding(entry.movement)).length;
}

/**
 * How many of the entries say something the studio has not been told.
 *
 * The figure that decides whether the digest was worth opening. A week whose
 * every entry is a standing warning is a week with nothing new in it, and
 * saying so at the top is worth more than making a reader compare five lines
 * against their memory of last Monday.
 */
export function countDigestNews(entries: readonly DigestEntry[]): number {
  return entries.filter((entry) => isDigestNews(entry.movement)).length;
}

/**
 * How many of the projects still at risk were first reported inside the week
 * being digested.
 *
 * Not the same as the count of first warnings, and the difference is what a
 * weekly message is for. `raised` means nobody has ever been told; this means
 * somebody was told, during the week in question, for the first time. A studio
 * running the sweep every day has the second figure and rarely the first.
 *
 * The findings only, which is the correction worth stating: a project flagged
 * on Tuesday and fixed on Friday has a record first written inside the week and
 * is not a problem any more. Counting it would put "nothing at risk" and "1
 * first reported this week" in one summary, and a reader cannot reconcile
 * those two — the project is either on the list or it is not.
 *
 * `isDigestFinding` is the same predicate `countDigestFindings` asks, so the
 * two figures are about the same set of entries and this one can only ever be
 * the smaller.
 */
export function countFirstReportedInWeek(
  entries: readonly DigestEntry[],
): number {
  return entries.filter(
    (entry) => entry.firstReportedInWeek && isDigestFinding(entry.movement),
  ).length;
}
