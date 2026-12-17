/**
 * Where a project's overage went, attributed and ranked.
 *
 * The assembly `lib/overage/lines.ts` and `lib/overage/rank.ts` leave undone:
 * one rollup and one rate in, one ranked account out. Nothing here measures
 * anything either — every minute arrived on a `DeliverableRollup` — but this is
 * where the minutes are made to add up, and that is the part a reader checks.
 *
 * The account has four buckets and they are not interchangeable:
 *
 *   - **Overrun.** Hours past an estimate, on a line that had one. The only
 *     bucket that can be attributed to a deliverable, and the only one that
 *     gets ranked.
 *   - **Absorbed.** Estimate that a line did not need, which paid for part of
 *     somebody else's overrun. It is why the ranked total can exceed what the
 *     project is over by.
 *   - **Unsized.** Hours against a line nobody estimated. Consumed, certainly,
 *     and unattributable: with no estimate there is no saying which of those
 *     hours were the plan.
 *   - **Unattributed.** Hours against the project itself rather than any line.
 *     The call, the invoicing, the afternoon of email — real time, with no line
 *     to put it against, which is the reason the rollup keeps it apart in the
 *     first place.
 *
 * The first is the headline and the other three are the honesty. A panel that
 * printed only the ranking would be claiming the scope list accounts for the
 * whole overrun, and on most projects it does not.
 */

import type { DeliverableRollup } from "@/lib/time/rollup";

import { absorbedMinutes, overrunMinutes, unsizedMinutes } from "./lines";

/**
 * How far every estimated line has run past its estimate, added up.
 *
 * The denominator of every share in the table and the figure the ranking is an
 * account of. Gross, not net: the lines that came in under are not deducted
 * here, because this is the question "how much work was there beyond what was
 * estimated" and an hour saved on the wireframes did not un-happen an hour
 * spent on the build.
 *
 * Summed over the split rather than over the raw variances, which is the whole
 * difference between this figure and the project's own. A project four hours
 * over on one line and four hours under on another has a variance of nought
 * and eight hours of estimates that were wrong, and only one of those two
 * numbers is worth taking into a conversation about next time.
 */
export function overrunTotalMinutes(
  lines: readonly DeliverableRollup[],
): number {
  return lines.reduce(
    (total, line) => total + overrunMinutes(line.varianceMinutes),
    0,
  );
}

/**
 * How much estimate the lines that came in under did not need, added up.
 *
 * What paid for part of the overrun above, and the figure that keeps the two
 * totals honest about each other: a project eleven hours over its estimates in
 * one place and nine hours under in another is two hours over overall, and a
 * panel showing only the eleven would be overstating the damage to an
 * engagement whose estimates were, on balance, nearly right.
 *
 * Not netted off the ranking, and not deducted from any row. Choosing a line
 * to credit the saving to is exactly the guess this file refuses everywhere
 * else: the wireframes coming in two hours under did not make the build's
 * eleven hours cheaper, it made the project's bill smaller. So it is reported
 * beside the ranking, as its own figure, where a reader can do the subtraction
 * they want and see the two numbers it was done from.
 */
export function absorbedTotalMinutes(
  lines: readonly DeliverableRollup[],
): number {
  return lines.reduce(
    (total, line) => total + absorbedMinutes(line.varianceMinutes),
    0,
  );
}

/**
 * The hours against every line nobody sized, added up.
 *
 * The third bucket, and the one most likely to be large on a real project: a
 * scope list grows a row called "Client feedback" that nobody estimates, three
 * weeks of time goes against it, and not a minute of that is an overrun of
 * anything. Counted whole, for the reason `unsizedMinutes` gives, and kept out
 * of the ranking for the same one.
 *
 * It is the figure that most often explains a gap between the ranked total and
 * what the project is over by, which is why it is printed rather than folded
 * into an "other" line. "Four hours attributed, thirty against lines nobody
 * estimated" tells a reader what to go and fix; one total of thirty-four tells
 * them nothing they can act on.
 */
export function unsizedTotalMinutes(
  lines: readonly DeliverableRollup[],
): number {
  return lines.reduce((total, line) => total + unsizedMinutes(line), 0);
}
