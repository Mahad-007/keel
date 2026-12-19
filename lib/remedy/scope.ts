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
export function healthyDeliveredMinutes(
  subject: RemedySubject,
): number | null {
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
