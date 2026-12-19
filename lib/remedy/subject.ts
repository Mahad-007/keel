import type { EffectiveRate } from "@/lib/rates";
import type { CreepReadings, CreepThresholds } from "@/lib/scope-creep";

import type { ScopeProgress } from "./progress";

/**
 * Everything the calculator needs to know about one project, gathered once.
 *
 * Three levers over the same project, and they overlap: the price lever needs
 * the burn and the price, the rate lever needs the burn, the price *and* the
 * minutes behind it, and the delivery lever needs the scope list. Passed
 * separately they would be eleven positional arguments of the same type, which
 * is a calculator that quietly swaps a burn for a contract value and reports a
 * figure that is wrong in a way nothing catches.
 *
 * The readings and the figures travel together rather than one being derived
 * from the other, because each says something the other cannot. The readings
 * are what the verdict is reached from — shares, already thrown out where they
 * could not be trusted — and the figures are what a remedy is quoted in. A
 * share cannot be put in front of a client; an amount cannot be classified.
 *
 * Assembled by `lib/projects/remedy-subject.ts` from a burn summary and a scope
 * list, so the one place that knows how a project becomes these fields is the
 * same place that already knows how it becomes readings. A caller building one
 * by hand is a test.
 */
export type RemedySubject = {
  /** The two shares and their caveats, as the verdict reads them. */
  readonly readings: CreepReadings;
  /** The figures the verdict was reached against. */
  readonly thresholds: CreepThresholds;
  /** What the engagement was agreed for, in cents. */
  readonly contractedCents: number;
  /** What every logged minute comes to at the current rate, in cents. */
  readonly burnedCents: number;
  /** Every minute logged against the project. */
  readonly loggedMinutes: number;
  /** What an hour is worth today, and which row said so. */
  readonly rate: EffectiveRate;
  /** The scope list in minutes, with the lines the minutes cannot see. */
  readonly progress: ScopeProgress;
};
