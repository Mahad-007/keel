import {
  classifyScopeCreep,
  creepReasons,
  type ScopeHealth,
} from "@/lib/scope-creep";

import { priceRemedy, type PriceRemedy } from "./price";
import { rateRemedy, type RateRemedy } from "./rate";
import { scopeRemedy, type ScopeRemedy } from "./scope";
import type { RemedySubject } from "./subject";

/**
 * Whether there is anything for the calculator to answer.
 *
 * Only a flagged project has a remedy. The other two verdicts each have a
 * reason, and neither of them is this calculator's:
 *
 *   - **Healthy.** Both comparisons were made and both came out fine. "What
 *     would it take" over a project that is fine is a panel inventing a problem,
 *     and every figure in it would be the figure the project already has.
 *   - **Withheld.** The burn could not be read, so there is nothing to bring
 *     back — the fix is a rate or a contract value somebody has not typed in,
 *     and the banner above already names the field. A calculator that answered
 *     here would be quoting a change order against a project whose hours nobody
 *     has valued.
 *
 * Asked of the subject rather than of a verdict passed in, so the question "is
 * this flagged" is answered from the same readings every lever is searched
 * against. A caller holding a verdict from elsewhere could have resolved
 * different thresholds, and a panel that appeared under a healthy banner would
 * be the most confusing thing on the page.
 */
export function needsRemedy(subject: RemedySubject): boolean {
  const health = classifyScopeCreep(subject.readings, subject.thresholds);
  return health === "watch" || health === "over";
}

/**
 * Whether the money agreed has already gone.
 *
 * The one fact that tells the delivery lever's two silences apart, and it has
 * to come from outside that lever because the lever only sees minutes. An
 * unsized line still open stops the scope list from ever counting as finished,
 * which is why no amount of delivery reads healthy — but *why that matters*
 * depends entirely on this: below the whole price, finishing the list would
 * have cleared the flag and the unsized line is the thing in the way; past it,
 * finishing the list would not have cleared anything, because being over a
 * contract is not a comparison that delivery can answer.
 *
 * Asked of `creepReasons` rather than compared here, so what counts as overspent
 * is the classifier's own answer at this project's own thresholds. A second
 * comparison written out in the words layer is how a panel comes to tell a
 * reader the money is gone under a banner that says it is not.
 */
export function contractIsOverspent(subject: RemedySubject): boolean {
  return creepReasons(subject.readings, subject.thresholds).includes(
    "contract-overspent",
  );
}

/**
 * What it would take, on each of the three levers at once.
 *
 * All three rather than the cheapest, because "cheapest" is not a question
 * arithmetic can answer. A thousand dollars asked of a client, a thousand
 * dollars absorbed, and a fortnight's work signed off are not comparable
 * quantities — which one is smallest depends on the relationship, the cash
 * position and whether the work was going to land anyway. The calculator's job
 * is to put the three figures side by side; the choice is the reader's.
 *
 * The verdict rides along with them, for the reason `CreepAssessment` carries
 * its thresholds: a remedy is a change *back from* something, and a panel that
 * had to resolve the verdict itself could show "what would clear this" under a
 * banner that said something else. One reading of one project.
 *
 * Every lever is searched even where another one is hopeless, because a lever
 * with no answer is itself worth printing. A project whose overspend no amount
 * of delivery can fix should be told so, next to the price that would — the
 * absence is the half of the answer that stops somebody waiting for the work to
 * land.
 */
export type Remedies = {
  /** The verdict these changes would clear, or null if none was reached. */
  readonly health: ScopeHealth | null;
  /** What raising the contract value would take. */
  readonly price: PriceRemedy;
  /** What lowering the hourly rate would take. */
  readonly rate: RateRemedy;
  /** What delivering more of the agreed work would take. */
  readonly scope: ScopeRemedy;
};

/**
 * Work out all three levers for one project.
 *
 * One call, so every figure a panel shows came from one reading of one subject
 * — the levers share the readings, the thresholds and the burn, and three
 * separate calls is how a page comes to show a repricing worked out against one
 * set of thresholds beside a delivery figure worked out against another.
 */
export function whatWouldItTake(subject: RemedySubject): Remedies {
  return {
    health: classifyScopeCreep(subject.readings, subject.thresholds),
    price: priceRemedy(subject),
    rate: rateRemedy(subject),
    scope: scopeRemedy(subject),
  };
}
