import { consumedShare } from "@/lib/burn";
import {
  classifyScopeCreep,
  type CreepReadings,
  type CreepThresholds,
} from "@/lib/scope-creep";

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
