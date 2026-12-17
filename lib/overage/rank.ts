/**
 * The order the overage reads in, worst first.
 *
 * The ranking is the whole of this feature. A reader already has the rollup
 * table, which lists every line in the order the scope was agreed; what they
 * do not have is an answer to *which one do I talk about first*, and the answer
 * is the top of this list. So the order has to be defensible row by row, and
 * every rung of it has to be a figure the row itself prints — a sort nobody
 * can reconstruct from what is on screen is a coloured dot with more steps.
 */

import { compareNames } from "@/lib/names";

import type { OverageLine } from "./lines";

/**
 * Whether a line consumed any of the overage at all.
 *
 * The filter that makes this a ranking of what went wrong rather than a second
 * copy of the scope list. A deliverable on or under its estimate consumed none
 * of the overrun, and a row reading "0m over, 0% of it" is a true fact that
 * costs a reader a line of attention to dismiss — nineteen of them is a table
 * whose top three rows are the only ones anybody reads, which is the table
 * this one already exists to replace.
 *
 * The lines it drops are not dropped from the account: their unspent estimate
 * is the absorbed figure, and the hours against the unsized ones are the
 * unsized figure. Both are printed above the table, so what the ranking leaves
 * out is stated rather than silently missing.
 */
export function consumedOverage(line: OverageLine): boolean {
  return line.overrunMinutes > 0;
}

/**
 * Which of two lines the attribution puts first.
 *
 * Four rungs, and only the first is the ranking proper:
 *
 *   1. **Minutes over, most first.** The measurement, and deliberately not the
 *      money: the two agree whenever a project has one rate, which is every
 *      project this app can hold today, and where they would ever disagree the
 *      minutes are the figure that was actually observed. Ranking on the cents
 *      would also put every line of an unrated project in a dead heat at
 *      nought, which is the one case where the order still has something true
 *      to say.
 *   2. **Hours logged, most first.** The tiebreak between two lines equally
 *      over, and the right way round: three hours over on a four-hour estimate
 *      and three hours over on a forty-hour one are both three hours of
 *      somebody's week, but the second line is the one with more of the
 *      project in it.
 *   3. **The title.** `compareNames` as in every other list, so two identical
 *      readings read alphabetically rather than in whatever order the scope
 *      list was agreed in.
 *   4. **The id.** The last tiebreak, so two deliverables sharing a title have
 *      a fixed order instead of swapping between reloads. A table a reader
 *      scans down is a table they lose their place in when its rows move.
 *
 * Note what is *not* a rung: the share. It is the minutes over a constant, so
 * it would rank identically and add a rounding to the comparison. And
 * `delivered` is not one either — a finished line and an open one that both
 * went four hours over consumed the same four hours, and sorting the finished
 * ones down would bury the deliverable that is already paid for and already
 * lost.
 */
export function compareOverage(left: OverageLine, right: OverageLine): number {
  const byOverrun = right.overrunMinutes - left.overrunMinutes;
  if (byOverrun !== 0) return byOverrun;

  const byLogged = right.loggedMinutes - left.loggedMinutes;
  if (byLogged !== 0) return byLogged;

  const byTitle = compareNames(left.title, right.title);
  if (byTitle !== 0) return byTitle;

  return compareNames(left.deliverableId, right.deliverableId);
}

/**
 * The lines that consumed the overage, worst first.
 *
 * The filter before the sort, because the two are one decision: the table is
 * the lines that went over, in the order they went over by. Separating them
 * would leave two callers free to combine them differently, and the one that
 * forgot the filter would publish a ranking with nine rows of nought under the
 * three that matter.
 *
 * A copy rather than a sort in place, as `rankedPortfolio` is: the caller holds
 * a rollup it read for a table of its own, and handing that list back
 * rearranged would reorder the rows the panel above this one draws.
 */
export function rankOverage(lines: readonly OverageLine[]): OverageLine[] {
  return lines.filter(consumedOverage).sort(compareOverage);
}
