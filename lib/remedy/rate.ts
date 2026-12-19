import { burnedCents, hasRate } from "@/lib/rates";

import { readsHealthy, withBurnedCents } from "./apply";
import { largestHolding } from "./search";
import type { RemedySubject } from "./subject";

/**
 * The most an hour could be worth and still leave this project reading
 * healthy.
 *
 * The second lever, and the price lever seen from the other end. Both close the
 * same gap between what the hours came to and what the engagement pays; the
 * difference is who closes it. Raising the price asks the client for the
 * shortfall. Lowering the rate absorbs it — the same money, given up rather
 * than invoiced — and a freelancer deciding between the two wants both figures
 * in front of them, because the choice is a judgement about the relationship
 * and not about the arithmetic.
 *
 * It is the *largest* rate that reads healthy, which is the opposite end of the
 * range from the price lever's answer and for the same reason. Every rate below
 * the answer also reads healthy, down to nothing an hour; quoting the smallest
 * would be telling somebody to work for free to fix a flag.
 *
 * The test crosses once. Lowering the rate lowers the burn, which lowers the
 * consumed share and narrows the creep gap by the same amount — monotone in one
 * direction over the whole range, so the last rate the test holds at is the
 * boundary and not a boundary.
 *
 * The burn is recomputed through `burnedCents`, so the hypothetical rounds the
 * way an invoice would. That matters at the boundary: the answer is often the
 * rate at which the rounded burn lands a cent inside the budget, and a search
 * that divided instead would be a cent out on the figure somebody quotes.
 *
 * Three ways there is no rate lever at all:
 *
 *   - **No rate anywhere.** There is nothing to lower, and the verdict is
 *     withheld rather than flagged — the form to fill in is the remedy.
 *   - **A rate below zero.** Only a hand-edited row reaches it; the burn runs
 *     backwards and the figure to fix is the row, not the engagement.
 *   - **No hours logged.** A rate values minutes, and nought minutes come to
 *     nought at every rate there is.
 *
 * Null too when no rate works, which happens when there is no price for the
 * burn to be a share of: nought an hour burns nothing, and nothing over no
 * contract value is still a share nobody can take. A project with no price has
 * one lever and it is the price.
 */
export function healthyRateCents(subject: RemedySubject): number | null {
  if (!hasRate(subject.rate)) return null;
  if (subject.loggedMinutes <= 0) return null;

  const holds = (cents: number) =>
    readsHealthy(
      withBurnedCents(
        subject.readings,
        subject.contractedCents,
        burnedCents(subject.loggedMinutes, {
          cents,
          source: subject.rate.source,
        }),
        true,
      ),
      subject.thresholds,
    );

  return largestHolding(0, subject.rate.cents, holds);
}

/**
 * The rate lever: what an hour would have to come down to, and by how much.
 *
 * The reduction is the figure that decides anything. A target of $96.00 means
 * nothing without the $150.00 it is down from, and the gap between them is what
 * somebody is being asked to give up — per hour, on hours already worked, which
 * is why it tends to be the lever people look at second.
 *
 * Both null together when there is no rate to lower, for the reason the price
 * lever pairs its two: half a pair is a panel printing a reduction against no
 * target.
 *
 * A target of nought an hour is reported as a figure rather than refused. It is
 * the true answer to the question — no rate above nothing reads healthy — and
 * the honest reading of it is that the hours cannot be fitted inside this price
 * at any rate, which is a sentence worth saying. Calling it null would make it
 * indistinguishable from a project with no rate set, which is a different thing
 * with a different fix.
 */
export type RateRemedy = {
  /** The hourly rate that would read healthy, in cents, or null if none. */
  readonly rateCents: number | null;
  /** How far below the current rate that is, in cents. Null with no target. */
  readonly reductionCents: number | null;
};

/**
 * What lowering the rate would take.
 *
 * One call over the subject, so the target and the reduction are two readings
 * of one search.
 */
export function rateRemedy(subject: RemedySubject): RateRemedy {
  const target = healthyRateCents(subject);

  if (target === null) return { rateCents: null, reductionCents: null };
  return { rateCents: target, reductionCents: subject.rate.cents - target };
}
