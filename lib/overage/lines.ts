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

/**
 * How much of its estimate one line did not need, in whole minutes, floored at
 * nought.
 *
 * The other half of the same variance, with its sign turned round so both
 * halves are quantities rather than directions. A line eighty minutes under
 * reads eighty here and nought above, and no line is ever both.
 *
 * It is reported for one reason: an overrun of forty hours against a project
 * that saved thirty elsewhere is a different engagement from one that saved
 * nothing, and the ranking cannot say so because the saving does not belong to
 * any of the lines in it. Without this figure a reader would set the ranked
 * total against the project's own variance, find them disagreeing, and have
 * nothing on screen to explain the gap.
 *
 * What it is *not* is a credit to spend. An hour unspent on a line still open
 * is an hour that line may yet need — `delivered` is the column that tells
 * those two apart, and the words module is where that distinction is drawn.
 */
export function absorbedMinutes(varianceMinutes: number | null): number {
  if (varianceMinutes === null) return 0;
  return Math.max(0, -varianceMinutes);
}

/**
 * What this file reads of a line: the two minute figures, and nothing else.
 *
 * A `DeliverableRollup` satisfies it as it stands, which is the point — the
 * split below is taken off the rollup the table above it was drawn from, so
 * the minutes in the ranking and the minutes in the rollup's variance column
 * cannot be two different reads of the time list.
 *
 * Narrowed rather than taking the rollup whole because a test for an unsized
 * line should be two fields, not nine of which seven are decoration.
 */
export type MeasuredLine = Pick<
  DeliverableRollup,
  "loggedMinutes" | "varianceMinutes"
>;

/**
 * The hours against a line nobody sized, in whole minutes.
 *
 * Every minute of them, not a part: there is no estimate to take off, so there
 * is no way to say which of these minutes were the plan and which were the
 * overage. A line nobody sized that took three weeks may be three weeks of
 * necessary work, and it may be the thing that sank the engagement; the scope
 * list does not say, and this file will not guess.
 *
 * Nought on a line that has an estimate, however badly the estimate is doing.
 * That line's figure is its overrun, and counting its hours here as well would
 * be the same work in two buckets.
 *
 * The figure exists because the alternative is worse. Leaving unsized lines
 * out entirely would hand a reader a ranking that accounts for four hours of a
 * project forty hours over, with nothing saying where the other thirty-six
 * went — and the honest answer is that the scope list cannot say, which is a
 * sentence worth printing.
 */
export function unsizedMinutes(line: MeasuredLine): number {
  if (line.varianceMinutes !== null) return 0;
  return line.loggedMinutes;
}

/**
 * One line's part of the whole overrun, as a fraction of one.
 *
 * The figure that makes this a ranking rather than a list. Eleven hours over
 * is a number a reader has to weigh against a total they are holding in their
 * head; "two thirds of the overrun" is the sentence that ends the argument
 * about which deliverable to talk about first.
 *
 * A fraction rather than a percentage, unrounded, like every other share in
 * this app: the rounding belongs to the formatter, which can say "less than
 * 1%" where this says 0.004.
 *
 * Null, not nought, when there is no overrun to take a share of. A project on
 * its estimates has no overage, and a column of "0%" down a table of lines
 * that are all fine would be four true figures answering a question nobody
 * asked. The panel does not draw at all in that case; this is the arithmetic
 * refusing to divide by nought rather than the decision not to show it.
 *
 * Not clamped above, for the reason `consumedShare` is not: the whole is the
 * gross overrun and every part of it is one line's, so a share above one would
 * mean the caller handed in a part from a different project — and a figure
 * reading 240% is how that gets noticed rather than hidden.
 */
export function overageShare(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return part / whole;
}

/**
 * One deliverable's contribution to the overage: how far over it ran, what
 * that came to, and how much of the whole it is.
 *
 * Three figures and not one, because each answers a different objection. The
 * minutes are the measurement, and they are the only one of the three a reader
 * can check against the rollup table. The money is what the minutes mean to an
 * engagement that was sold for a price. The share is what makes it a ranking:
 * it is the figure that says whether the row at the top is the problem or
 * merely the first of nine.
 *
 * The estimate and the logged total come along because a figure in an
 * accusation needs its working. "Eleven hours over" is a claim; "4h estimated,
 * 15h logged" is the claim with the arithmetic beside it, and this table gets
 * read out loud to the person who agreed the estimate.
 *
 * `delivered` travels with them for the reason the rollup carries it: a line
 * eleven hours over and handed over cost what it cost, and a line eleven hours
 * over and still open has not finished costing it. The figures are identical
 * and the news is not, and only the status column tells them apart.
 */
export type OverageLine = {
  /** The deliverable this is about, for keying a row and linking later. */
  readonly deliverableId: string;
  /** Its title, as the scope list holds it. */
  readonly title: string;
  /** Whether the line is finished, which decides how its overrun reads. */
  readonly delivered: boolean;
  /** What it was sized at, in minutes, so the overrun has its working. */
  readonly estimatedMinutes: number;
  /** Every minute logged against it. */
  readonly loggedMinutes: number;
  /** How far past the estimate those minutes ran, floored at nought. */
  readonly overrunMinutes: number;
  /** What the overrun comes to at the project's rate, in cents. */
  readonly overrunCents: number;
  /** This line's part of the project's whole overrun, or null when there is none. */
  readonly share: number | null;
};

/**
 * One rolled-up line read as its part of the overage.
 *
 * The rollup line goes in whole and comes out as the four figures a ranked row
 * needs. Nothing is measured here: the variance was `rollUpProject`'s, the rate
 * was `resolveRate`'s, and the only arithmetic is the split above and one
 * multiplication.
 *
 * The money goes through `burnedCents`, which is the same rounding an invoice
 * line will use, so a figure quoted off this table is a figure somebody could
 * bill. An unrated project values every overrun at nought — `burnedCents` of a
 * rate of nothing is nothing — and that is why the rate travels into the
 * attribution and out to the words, which say plainly that the hours could not
 * be priced rather than printing $0.00 beside eleven hours.
 *
 * The denominator arrives from outside rather than being worked out here,
 * because it cannot be: a share is a line's part of *the project's* overrun,
 * and a function holding one line has no way to know it. Handed in, so one
 * reading of the project fixes the denominator for every row and the column
 * sums to one by construction.
 */
export function overageLine(
  line: DeliverableRollup,
  rate: EffectiveRate,
  overrunTotalMinutes: number,
): OverageLine {
  const minutes = overrunMinutes(line.varianceMinutes);
  return {
    deliverableId: line.deliverableId,
    title: line.title,
    delivered: line.delivered,
    estimatedMinutes: line.estimatedMinutes,
    loggedMinutes: line.loggedMinutes,
    overrunMinutes: minutes,
    overrunCents: burnedCents(minutes, rate),
    share: overageShare(minutes, overrunTotalMinutes),
  };
}
