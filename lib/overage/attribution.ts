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

import { burnedCents, type EffectiveRate } from "@/lib/rates";
import { negativeEstimateCount, unestimatedCount } from "@/lib/scope";
import type {
  DeliverableRollup,
  ProjectRollup,
} from "@/lib/time/rollup";

import {
  absorbedMinutes,
  overrunMinutes,
  overageLine,
  overageShare,
  unsizedMinutes,
  type OverageLine,
} from "./lines";

import { rankOverage } from "./rank";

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
  return lines.reduce(
    (total, line) =>
      total + unsizedMinutes(line.loggedMinutes, line.varianceMinutes),
    0,
  );
}

/**
 * The whole account of one project's overage: the ranking, the three figures
 * the ranking cannot speak for, and how far to trust the scope list it was
 * built from.
 *
 * Flat rather than nested, like `BurnSummary` and for the same reason: every
 * figure in it was derived from one reading of one rollup, and a reader
 * checking the arithmetic should find the parts at the same depth as the total.
 *
 * The rate travels with the figures rather than being consumed and discarded.
 * An overrun valued at nought is a measurement when a rate is set and an
 * absence when one is not, and the words cannot tell those apart without it —
 * "$0.00 of the price" beside eleven hours over is the one sentence on this
 * panel that would be a lie.
 *
 * The three counts at the bottom are not figures about the overage at all.
 * They are how much of the scope list the account speaks for, which is the
 * caveat that decides how much weight the rest of it carries: a ranking over a
 * list where six of ten lines are unsized is a ranking of four lines, and the
 * panel has to say so.
 */
export type OverageAttribution = {
  /** What an hour on this project is worth, and which row set it. */
  readonly rate: EffectiveRate;
  /**
   * The lines that consumed the overage, worst first.
   *
   * Named for the ranking rather than for the list, because it is not the
   * list: every line inside its estimate has been dropped, so this is usually
   * shorter than `lineCount` and a reader who took the two for one population
   * would have the share column's denominator wrong.
   */
  readonly ranked: readonly OverageLine[];
  /** How far past their estimates those lines ran, in whole minutes. */
  readonly overrunMinutes: number;
  /** What that overrun comes to at the rate, in cents. */
  readonly overrunCents: number;
  /** Estimate the lines that came in under did not need, in whole minutes. */
  readonly absorbedMinutes: number;
  /** Hours against lines nobody sized, which no estimate speaks for. */
  readonly unsizedMinutes: number;
  /** Hours against the project itself rather than any line. */
  readonly unattributedMinutes: number;
  /** Hours against a line this rollup was not given, which should be nought. */
  readonly unmatchedMinutes: number;
  /** How many lines the scope list holds at all. */
  readonly lineCount: number;
  /** How many of them carry no estimate. */
  readonly unestimatedCount: number;
  /** How many carry an estimate below zero, which only a hand-edited row does. */
  readonly negativeEstimateCount: number;
};

/**
 * One project's overage, attributed to the lines that consumed it.
 *
 * The call a panel makes. The rollup carries the hours and the estimates; the
 * rate says what an hour of the overrun was worth; everything else in the
 * result follows from those two by arithmetic a reader can redo.
 *
 * The order of the two steps matters and is easy to get wrong: the total has to
 * be known before any line can take a share of it, so the sum runs over the
 * rolled-up lines and the ranking is built afterwards with that total handed to
 * every row. Building the rows first and totalling their overruns would give
 * the same number today and a different one the moment anything is excluded
 * from the ranking — and a share column that no longer sums to the whole is a
 * table a reader stops trusting at the second row.
 *
 * The money total is taken off the gross minutes rather than summed from the
 * rows, so it is one rounding of one figure rather than nine roundings added
 * up. The column can therefore differ from its own total by a few cents on a
 * project with many lines, which is the right side to be wrong on: the total
 * is the figure somebody quotes, and `burnedCents` of the whole overrun is what
 * the same hours would come to on an invoice.
 *
 * The rollup's own `varianceMinutes` is deliberately not in the result. It is
 * the project's net reading and it is already on the table above this panel;
 * repeating it here would invite a reader to set it against the ranked total,
 * find them different, and have no way to see that the difference is the three
 * figures printed beside it. `reconciledVarianceMinutes` is where that
 * identity is stated, and it is stated as arithmetic rather than as a second
 * copy of the figure.
 */
export function attributeOverage(
  rollup: ProjectRollup,
  rate: EffectiveRate,
): OverageAttribution {
  const overrun = overrunTotalMinutes(rollup.lines);

  return {
    rate,
    ranked: rankOverage(
      rollup.lines.map((line) => overageLine(line, rate, overrun)),
    ),
    overrunMinutes: overrun,
    overrunCents: burnedCents(overrun, rate),
    absorbedMinutes: absorbedTotalMinutes(rollup.lines),
    unsizedMinutes: unsizedTotalMinutes(rollup.lines),
    unattributedMinutes: rollup.unattributed.loggedMinutes,
    unmatchedMinutes: rollup.unmatchedMinutes,
    lineCount: rollup.lines.length,
    unestimatedCount: unestimatedCount(rollup.lines),
    negativeEstimateCount: negativeEstimateCount(rollup.lines),
  };
}

/**
 * Whether there is an overage to attribute at all.
 *
 * Asked of the gross overrun rather than of the ranking, though the two always
 * agree: the total is the figure every share is taken against, so a project
 * with a total of nought has no ranking to draw and no denominator to draw it
 * with. Stating it on the total says which of those two facts is the cause.
 *
 * A project inside every estimate has no overage, which is not a thing to
 * announce — the rollup above already shows each line comfortably under, and a
 * panel headed "Where the overage went" with a sentence saying there isn't one
 * is a box that costs a reader a scroll to dismiss. The panel appears with the
 * first line that goes over.
 *
 * Note that it says nothing about the contract. A project can be over every
 * estimate it holds and still inside the price it was sold for — that is an
 * engagement whose estimates were optimistic and whose quote had margin in it,
 * and the ranking is exactly as worth reading there as anywhere. The money
 * question is `lib/burn.ts`'s and this one is about the estimates.
 */
export function hasOverage(attribution: OverageAttribution): boolean {
  return attribution.overrunMinutes > 0;
}

/**
 * The hours the scope list cannot account for, in whole minutes.
 *
 * The unsized lines and the project-level time, added together because they
 * are one fact from a reader's point of view: time this engagement spent that
 * no estimate ever covered. They are reported separately as well, since the
 * remedies differ — one is a line to go and size, the other is a habit of
 * logging against the project — but the question "how much of this did the
 * ranking miss" has one answer.
 *
 * The unmatched minutes are in it too, and they are the one member that should
 * always be nought: time attributed to a line the rollup was not given, which
 * means the scope list and the time list were read either side of a change.
 * Counted here rather than quietly dropped, because the alternative is a total
 * that does not add up with nothing on screen saying why.
 */
export function unaccountedMinutes(attribution: OverageAttribution): number {
  return (
    attribution.unsizedMinutes +
    attribution.unattributedMinutes +
    attribution.unmatchedMinutes
  );
}

/**
 * How much of the time beyond the estimates the ranking actually accounts for,
 * as a fraction of one.
 *
 * The figure that says how far to trust the table. Eleven hours attributed out
 * of twelve is a ranking that answers the question; eleven out of fifty is a
 * ranking of a fifth of the problem, and a reader who is not told which of
 * those they are holding will act on the top row either way.
 *
 * The denominator is the attributable and the unaccountable together — every
 * minute this project spent that no estimate covered. The absorbed figure is
 * not in it: an hour a line did not need is not time anybody spent, and putting
 * it in the denominator would make a project with cautious estimates look
 * better accounted for the more of them it overshot.
 *
 * Null when there is nothing beyond the estimates at all, by the same rule as
 * every other share here: nothing to take a share of is an absence, and nought
 * would read as a ranking that explains none of it.
 */
export function accountedShare(
  attribution: OverageAttribution,
): number | null {
  return overageShare(
    attribution.overrunMinutes,
    attribution.overrunMinutes + unaccountedMinutes(attribution),
  );
}

/**
 * The project's variance, rebuilt from the four buckets, in whole minutes.
 *
 * The identity this whole file rests on. A reader looking at a ranked total of
 * eleven hours beside a rollup that says the project is two hours over is
 * entitled to ask which of the two is wrong, and the answer is neither:
 *
 *     variance = overrun − absorbed + unsized + unattributed + unmatched
 *
 * Every term is printed on the panel, so the sum can be done on screen. What
 * this function adds is a way to assert it, against rollups a database actually
 * produced — because the arithmetic being right in a fixture says nothing about
 * the buckets being exhaustive, and a bucket nobody thought of is exactly the
 * kind of gap that shows up as a panel quietly disagreeing with the table above
 * it.
 *
 * It should equal `rollup.varianceMinutes` whenever that figure exists, which
 * is whenever the scope list is estimated at anything at all. Where it does not
 * exist the sum is still the truth: a project with no estimates anywhere has
 * every logged minute in the unsized and unattributed buckets, and the total is
 * what the project has spent against nothing.
 */
export function reconciledVarianceMinutes(
  attribution: OverageAttribution,
): number {
  return (
    attribution.overrunMinutes -
    attribution.absorbedMinutes +
    unaccountedMinutes(attribution)
  );
}
