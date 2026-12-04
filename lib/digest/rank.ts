import {
  isAssessedBand,
  riskBandRank,
  type RiskBand,
} from "@/lib/health/band";
import { compareWorseFirst } from "@/lib/health/rank";
import { compareNames } from "@/lib/names";

import type { DigestEntry } from "./entry";
import { digestMovementRank } from "./movement";

/**
 * The order a digest reads in.
 *
 * One list rather than a section per movement. A digest is read top to bottom
 * by somebody deciding what to do on Monday morning, and a message split into
 * five headed groups makes them read five lists to find the worst thing in it
 * — the arrangement that buries a new over-scope project under a heading
 * three-quarters of the way down.
 *
 * So the order is severity first and news second, and the recoveries fall to
 * the bottom of the same list without being filed anywhere special: a project
 * that came good reads as healthy, and healthy sorts last.
 */

/**
 * The band that speaks for an entry.
 *
 * This week's verdict, where there is one. Where there is not — a project
 * whose price or rate went missing — the band on the record, because that is
 * the last thing anybody knew about it and it is what the warning standing
 * against it says. Ranking such an entry by its live band would file an
 * engagement last reported as over scope below every `watch` in the studio, on
 * the strength of a field somebody deleted.
 *
 * `isAssessedBand` is the portfolio's own rule for which bands carry a
 * verdict, asked rather than restated, so what this page ranks by a record and
 * what the health table prints a dash against are the same rows.
 *
 * A recovery keeps its live band, which is the whole reason the condition is
 * written this way round: `healthy` is a verdict, so it wins over the record,
 * and the good news sorts to the bottom where it belongs. Reaching for the
 * record there would rank every recovered project among the ones still in
 * trouble.
 *
 * It falls back to the live band when there is no record either. Not reachable
 * — an entry with no verdict and no record is a project with nothing to report
 * about it, and `digestEntry` answers null for those — but the alternative at
 * this spot is a band of null to rank, and the live band at least sorts
 * somewhere a reader can account for.
 */
export function digestEntryBand(entry: DigestEntry): RiskBand {
  if (isAssessedBand(entry.band)) return entry.band;
  return entry.recordedBand ?? entry.band;
}

/**
 * Which of two entries the digest puts first.
 *
 * Six rungs, and the first two are the ranking proper:
 *
 *   1. **The band.** `over` before `watch`, and the recoveries last, which
 *      `riskBandRank` decides and `digestEntryBand` chooses the band for. The
 *      money comes first because the money is what a digest is for: an
 *      engagement past its contract value is a conversation with a client
 *      this week, whatever has or has not already been said about it.
 *   2. **The movement.** Inside a band, news before old news:
 *      `digestMovementRank`'s order, which leads with the first warning and
 *      ends with the one already given. Two projects equally over scope are
 *      not equally urgent — one of them is a surprise.
 *
 * The next two are the figures, in the same order and for the same reasons the
 * portfolio ranks on them, and borrowed from it rather than restated so a
 * reader who scans the digest and opens the health page finds the same two
 * engagements at the top:
 *
 *   3. **The share of the contract consumed, most first.**
 *   4. **The gap between burn and delivery, widest first.** The one whose gap
 *      could not be read goes last, because a project with two axes read is
 *      better understood than a project with one.
 *
 * The last two stop the list shuffling, which matters more in a message than
 * on a page: two digests a week apart are read side by side, and entries that
 * swap places for no reason read as changes.
 *
 *   5. **Hours logged, most first.** The figure that orders the entries whose
 *      shares are null — an unreadable project has neither — and the only
 *      exposure such an engagement can be measured by.
 *   6. **The client, the project, then the id, by name.** `compareNames` as
 *      everywhere else, so two identical readings read alphabetically rather
 *      than in whatever order the query returned.
 */
export function compareDigestEntries(
  left: DigestEntry,
  right: DigestEntry,
): number {
  const byBand =
    riskBandRank(digestEntryBand(left)) - riskBandRank(digestEntryBand(right));
  if (byBand !== 0) return byBand;

  const byMovement =
    digestMovementRank(left.movement) - digestMovementRank(right.movement);
  if (byMovement !== 0) return byMovement;

  const byConsumed = compareWorseFirst(left.consumedShare, right.consumedShare);
  if (byConsumed !== 0) return byConsumed;

  const byGap = compareWorseFirst(left.gap, right.gap);
  if (byGap !== 0) return byGap;

  const byHours = right.loggedMinutes - left.loggedMinutes;
  if (byHours !== 0) return byHours;

  const byClient = compareNames(left.clientName, right.clientName);
  if (byClient !== 0) return byClient;

  const byProject = compareNames(left.projectName, right.projectName);
  if (byProject !== 0) return byProject;

  return compareNames(left.projectId, right.projectId);
}

/**
 * The entries in digest order.
 *
 * A copy rather than a sort in place, so a caller holding the list it built is
 * not handed it back rearranged. `rankedPortfolio` does the same and for the
 * same reason: the digest below builds the entries and ranks them in one
 * breath, but both halves are tested separately, and a function that mutated
 * its argument would make the second test depend on the first having run.
 */
export function rankDigestEntries(
  entries: readonly DigestEntry[],
): DigestEntry[] {
  return [...entries].sort(compareDigestEntries);
}
