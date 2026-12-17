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
