import type { CreepReadings, CreepThresholds } from "@/lib/scope-creep";

import { readsHealthy, withContractedCents } from "./apply";
import { bracketUp, smallestHolding } from "./search";
import type { RemedySubject } from "./subject";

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

/**
 * The price lever: where the contract value would have to get to, and what
 * that is on top of what was agreed.
 *
 * Both figures rather than one, because they answer different questions and a
 * reader needs both. The target is what the engagement is worth — the number
 * that goes on a revised statement of work — and the difference is what somebody
 * has to ask for, which is the number that decides whether they make the call.
 * Deriving one from the other at the point of reading is how a panel comes to
 * print a difference against a target it was not worked out from.
 *
 * The difference cannot come out below nought. The search starts at the price
 * agreed, so the target is that price or more, and a project already healthy
 * reports nothing to ask for rather than a discount to offer.
 *
 * Both null together when no price would do it. A pair where one half is a
 * figure and the other is an absence would be a panel printing "raise it by
 * nothing" over a project nothing can fix.
 */
export type PriceRemedy = {
  /** The contract value that would read healthy, in cents, or null if none. */
  readonly contractedCents: number | null;
  /** What that is on top of the price agreed, in cents. Null with no target. */
  readonly additionalCents: number | null;
};

/**
 * What raising the price would take.
 *
 * One call over the subject, so the target and the difference are two readings
 * of one search rather than two searches that could disagree.
 */
export function priceRemedy(subject: RemedySubject): PriceRemedy {
  const target = healthyContractedCents(
    subject.readings,
    subject.thresholds,
    subject.burnedCents,
    subject.contractedCents,
  );

  if (target === null) return { contractedCents: null, additionalCents: null };
  return {
    contractedCents: target,
    additionalCents: target - subject.contractedCents,
  };
}
