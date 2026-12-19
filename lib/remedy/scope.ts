import { readsHealthy, withDeliveredMinutes } from "./apply";
import { smallestHolding } from "./search";
import type { RemedySubject } from "./subject";

/**
 * How much of the agreed estimate would have to be signed off before this
 * project reads healthy.
 *
 * The third lever, and the only one that changes nothing about the money. The
 * other two move a price or a rate, which is a conversation; this one moves
 * work from the open half of the list to the done half, which is a fortnight.
 * It is still the lever a reader should see, because it is often the one that is
 * already happening — a project flagged for running ahead of its delivery is
 * frequently a project three days from signing off the piece that closes the
 * gap, and a calculator that only offered to reprice it would be advising a
 * phone call nobody needs to make.
 *
 * Measured in estimated minutes rather than in the share the verdict uses,
 * because minutes are what somebody can act on. "The gap closes at a delivered
 * share of 0.62" is a figure about the model; "another 11h 40m of the agreed
 * work signed off" is a figure about the work.
 *
 * The search runs from what is delivered today up to the whole estimate, and
 * the top of that range is a real bound rather than a convenience: there is no
 * more agreed work than the agreed work. `smallestHolding` tries the top first,
 * so a project that would still be flagged with every line signed off comes
 * back null — which is the honest answer and the one worth printing. Delivering
 * the work cannot give back money that has already gone.
 *
 * The test crosses once. More delivered estimate is a larger delivered share, a
 * narrower creep gap and no change to the money axis — except at the very top,
 * where finishing the list silences the nearly-spent comparison, which can only
 * help. Monotone in one direction throughout, so the first figure the test holds
 * at is the least that would do.
 *
 * Null with nothing estimated, where there is no share to move and no denominator
 * to move it over — the lever is then a scope list to go and size, which the
 * verdict's own blind spots already name.
 */
export function healthyDeliveredMinutes(subject: RemedySubject): number | null {
  const { progress } = subject;
  if (progress.totalMinutes <= 0) return null;

  const holds = (minutes: number) =>
    readsHealthy(
      withDeliveredMinutes(subject.readings, progress, minutes),
      subject.thresholds,
    );

  return smallestHolding(
    Math.max(0, progress.deliveredMinutes),
    progress.totalMinutes,
    holds,
  );
}

/**
 * The delivery lever: the delivered estimate that would read healthy, and how
 * much more work that is than has been signed off.
 *
 * The difference is the figure to act on. "32h 30m delivered" is a state; "9h
 * more signed off" is a fortnight's plan, and it is the half a reader puts
 * against what is actually outstanding.
 *
 * It cannot come out below nought, because the search starts where the project
 * is today — a project already healthy has nothing more to deliver rather than
 * something to undeliver.
 *
 * Both null together when no amount of delivery would do it, which is the usual
 * answer on a project that is over its contract: the money has gone, and work
 * is not how it comes back.
 */
export type ScopeRemedy = {
  /** The delivered estimate that would read healthy, in minutes, or null. */
  readonly deliveredMinutes: number | null;
  /** How much more that is than is signed off today. Null with no target. */
  readonly additionalMinutes: number | null;
};

/**
 * What delivering more of the agreed work would take.
 *
 * One call over the subject, so the target and the difference are two readings
 * of one search.
 */
export function scopeRemedy(subject: RemedySubject): ScopeRemedy {
  const target = healthyDeliveredMinutes(subject);

  if (target === null)
    return { deliveredMinutes: null, additionalMinutes: null };
  return {
    deliveredMinutes: target,
    additionalMinutes: target - subject.progress.deliveredMinutes,
  };
}
