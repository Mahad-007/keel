import type { CreepReadings, CreepThresholds } from "@/lib/scope-creep";

import { readsHealthy, withContractedCents } from "./apply";
import { bracketUp, smallestHolding } from "./search";

/**
 * What the engagement would have to be worth for the hours already logged to
 * read healthy against it.
 *
 * The first of the three levers, and the one that ends in a conversation rather
 * than a compromise: the work is what it is, the hours are spent, and the price
 * was agreed before anybody knew what the work would take. A figure here is
 * what a change order asks for.
 *
 * The search starts at the price agreed and only ever goes up. That is a
 * judgement and not an oversight — the *smallest* price this burn reads healthy
 * against is often well below what the client is already paying, and reporting
 * it would be a calculator advising a discount on a project that is in trouble.
 * A remedy is a change worth making, so the direction is fixed before the
 * arithmetic starts.
 *
 * A price already healthy answers itself: the bracket tries where it starts
 * before it tries anywhere else, so a project that is fine comes back with the
 * figure it already has and nothing to do.
 *
 * The test crosses once. Raising the price lowers the consumed share, which
 * moves the money axis towards healthy and narrows the creep gap by exactly the
 * same amount — there is no figure at which a higher price makes a project
 * worse, so the first value the test holds at is the only one worth finding.
 *
 * Null when no price would do it. That needs a threshold hand-set to nothing —
 * a tolerance of nought points means the burn must stay at or below the
 * delivered share for ever, which no finite price achieves on a project whose
 * work has not started. It is a real state, and the honest answer to it is that
 * repricing is not the lever.
 */
export function healthyContractedCents(
  readings: CreepReadings,
  thresholds: CreepThresholds,
  burnedCents: number,
  contractedCents: number,
): number | null {
  // Below a cent there is no share to take at all, so the walk starts at the
  // cheapest price a verdict can be reached about.
  const from = Math.max(1, contractedCents);
  const holds = (cents: number) =>
    readsHealthy(
      withContractedCents(readings, burnedCents, cents),
      thresholds,
    );

  const bracket = bracketUp(from, holds);
  if (bracket === null) return null;
  return smallestHolding(from, bracket, holds);
}
