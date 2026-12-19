import { consumedShare } from "@/lib/burn";
import {
  classifyScopeCreep,
  type CreepReadings,
  type CreepThresholds,
} from "@/lib/scope-creep";

import { wouldFinishScope, type ScopeProgress } from "./progress";

/**
 * The readings a project would have if one thing about it changed.
 *
 * A remedy is a counterfactual: the contract value is this, what if it were
 * that. The only trustworthy way to answer one is to build the readings the
 * project would have had and put them back through the classifier — which is
 * what this file is for. Nothing here decides anything; each function takes a
 * set of readings and hands back the same set with one input moved, and the
 * verdict is `lib/scope-creep.ts`'s as it always was.
 *
 * Rebuilding the readings rather than patching the verdict is what keeps the
 * calculator honest about the parts of the classifier that are not arithmetic.
 * Three of its decisions are not: `scopeDelivered` suppresses the nearly-spent
 * flag, a burn nobody could value withholds the verdict entirely, and the creep
 * gap stops being reported once the list is finished. A remedy worked out by
 * rearranging inequalities would miss all three, and miss them in the direction
 * that quotes a client a number which does not in fact fix anything.
 *
 * Each function moves exactly one input and leaves the rest alone, because the
 * levers are meant to be read one at a time: "raise the price to this" and
 * "bill these hours at that" are two separate conversations, and a calculator
 * that moved two things at once would be offering a plan rather than a figure.
 */

/**
 * Whether these readings come back healthy.
 *
 * The test every search in this folder is run against, named once so that the
 * definition of "fixed" cannot drift between the three levers. A withheld
 * verdict — null, the burn nobody could value — is not healthy here, which is
 * the decision worth stating out loud: the alternative reads "no verdict" as
 * "no problem", and a lever that accepted it would report that setting the rate
 * to nothing cures an overspend.
 */
export function readsHealthy(
  readings: CreepReadings,
  thresholds: CreepThresholds,
): boolean {
  return classifyScopeCreep(readings, thresholds) === "healthy";
}

/**
 * The same project at a different contract value.
 *
 * The price lever's counterfactual. Only the consumed share moves: the hours
 * are logged, the rate values them the same, and the scope list has not been
 * touched — so the burn is a constant here and the share is it over the new
 * price.
 *
 * Through `consumedShare` rather than a division written out again, so a price
 * of nought or below comes back null exactly as it would have on the real
 * project. That matters more than it looks: the search walks through those
 * values on its way up, and a share invented for them would read as a healthy
 * project at a price of minus one.
 */
export function withContractedCents(
  readings: CreepReadings,
  burnedCents: number,
  contractedCents: number,
): CreepReadings {
  return {
    ...readings,
    consumedShare: consumedShare(contractedCents, burnedCents),
  };
}

/**
 * The same project with its hours valued at a different rate.
 *
 * The rate lever's counterfactual, and it moves two things rather than one —
 * which is not a violation of the rule above but the whole content of this
 * function. A rate is what makes the burn a measurement at all: `hasValuedBurn`
 * asks where the rate came from, not what it is, and a project whose rate was
 * taken away stops having a readable verdict rather than acquiring a healthy
 * one. So the share and whether the burn is valued move together, because on a
 * real project they are the same fact read twice.
 *
 * Whether the burn is still valued is handed in rather than derived from the
 * cents, because the rule is about the row and not the amount: a rate
 * deliberately overridden to nothing is somebody saying this project does not
 * bill by the hour, and nought burned is then what they meant. A lever walking
 * down to nought an hour is not that person — it is a calculator asking what it
 * would take — so the answer belongs to the caller, decided by the same rule
 * `hasValuedBurn` applies to a real project.
 *
 * The burn in cents arrives already worked out rather than as minutes and a
 * rate, so the rounding is `burnedCents`' and the caller cannot reach this
 * function with a figure an invoice would disagree with.
 */
export function withBurnedCents(
  readings: CreepReadings,
  contractedCents: number,
  burnedCents: number,
  burnValued: boolean,
): CreepReadings {
  return {
    ...readings,
    consumedShare: consumedShare(contractedCents, burnedCents),
    burnValued,
  };
}

/**
 * The same project with more of its estimate signed off.
 *
 * The delivery lever's counterfactual, and the one that shows why this file
 * exists. Two things move: the delivered share, and — only once the last line
 * would land — whether the list counts as finished. The second is not a
 * refinement of the first. It is a different mechanism: the share closes the
 * gap between money and work, and the finished flag silences the nearly-spent
 * comparison altogether, so delivering the final hour of a list can clear a
 * verdict that delivering the hour before it did nothing for.
 *
 * `scopeDelivered` is added to rather than replaced, so a project every line of
 * which is already signed off keeps that fact whatever the minutes say. The
 * hypothetical can only finish a list; it cannot unfinish one.
 *
 * A total of nought leaves the share null, exactly as `deliveredShare` would:
 * there is no denominator, and inventing one would have an unestimated project
 * reading as fully delivered the moment the lever asked for nought minutes.
 *
 * The unsized counts are left alone, which is right while the lever moves only
 * estimated minutes — and consistent with `wouldFinishScope`, which refuses to
 * call a list finished while any line outside the estimate is still open.
 */
export function withDeliveredMinutes(
  readings: CreepReadings,
  progress: ScopeProgress,
  deliveredMinutes: number,
): CreepReadings {
  return {
    ...readings,
    deliveredShare:
      progress.totalMinutes > 0
        ? deliveredMinutes / progress.totalMinutes
        : null,
    scopeDelivered:
      readings.scopeDelivered || wouldFinishScope(progress, deliveredMinutes),
  };
}
