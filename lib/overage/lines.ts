/**
 * Which deliverable consumed the overage.
 *
 * `lib/time/rollup.ts` already sets every line's hours against its estimate
 * and hands back a variance apiece. What it will not do is add them up or put
 * them in an order: the rollup table is deliberately in the order the scope
 * was agreed, so a reader can hold it beside the scope tab and find the same
 * row in both. That is the right default for a table somebody cross-references
 * and the wrong one for the question asked on the call — *where did the extra
 * forty hours go* — which is answered by one row and a figure.
 *
 * So this file reads the same rollup a second time, for a different question.
 * Nothing here measures anything new; every minute in it came off a
 * `DeliverableRollup` that `rollUpProject` built. What it adds is the split: a
 * variance is one number with two meanings stacked on top of each other, and a
 * ranking built on the raw figure would let a line that came in two hours
 * under cancel out a line that went two hours over, leaving a project that
 * blew one deliverable and saved on another looking like a project where
 * nothing happened.
 *
 * The split is in minutes, because minutes are what the rollup measured and
 * what the estimates were written in. Money arrives one step later, at a rate,
 * and only because "eleven hours over" is a fact and "$1,650 of the price" is
 * the sentence somebody acts on.
 */

import { burnedCents, type EffectiveRate } from "@/lib/rates";
import type { DeliverableRollup } from "@/lib/time/rollup";

/**
 * How far past its estimate one line has run, in whole minutes, floored at
 * nought.
 *
 * The positive half of a variance. A line on or under its estimate consumed
 * none of the overage and comes back nought — not its negative variance, which
 * is a real figure about that line and a lie about this one: summed into a
 * ranking it would pay for somebody else's overrun.
 *
 * A variance of null is nought too, and that is the one answer here that is
 * not arithmetic. An unsized line cannot be over an estimate it never had, so
 * it has no overrun, which is *not* the same as saying its hours cost nothing
 * — `unsizedMinutes` is where those minutes go, and they are reported rather
 * than ranked because there is no estimate to say how much of them was extra.
 */
export function overrunMinutes(varianceMinutes: number | null): number {
  if (varianceMinutes === null) return 0;
  return Math.max(0, varianceMinutes);
}
