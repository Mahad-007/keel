import { describe, expect, it } from "vitest";

import { consumedShare } from "@/lib/burn";
import { burnedCents } from "@/lib/rates";
import {
  DEFAULT_CREEP_THRESHOLDS,
  type CreepReadings,
  type CreepThresholds,
} from "@/lib/scope-creep";

import {
  readsHealthy,
  withBurnedCents,
  withContractedCents,
  withDeliveredMinutes,
} from "./apply";
import { needsRemedy, whatWouldItTake } from "./remedies";
import type { RemedySubject } from "./subject";

/**
 * The property this whole folder exists to have: a remedy, applied, reads
 * healthy — and a hair short of it does not.
 *
 * The individual files test the figures one case at a time, which catches an
 * arithmetic mistake. This catches the mistake that matters more: a figure that
 * is arithmetically defensible and does not in fact clear the flag. Every
 * project below is put through the calculator, the answer is applied to the
 * project, and the verdict is asked again.
 *
 * A grid rather than a handful of literals, because the interesting cases are
 * combinations — a tight tolerance on an overspent project with a coarse scope
 * list is three decisions interacting, and no single example reaches it.
 */
const PRICES = [0, 100_000, 1_000_000, 7_500_000];
const MINUTES = [0, 50, 600, 6_000, 40_000];
const RATES = [0, 5_000, 15_000, 50_000];
const DELIVERED = [0, 300, 900, 1_200];

const THRESHOLDS: readonly CreepThresholds[] = [
  DEFAULT_CREEP_THRESHOLDS,
  { nearlySpentShare: 0.6, aheadOfDeliveryGap: 0.1, farAheadOfDeliveryGap: 0.3 },
  { nearlySpentShare: 0.95, aheadOfDeliveryGap: 0.4, farAheadOfDeliveryGap: 0.7 },
];

const TOTAL_MINUTES = 1_200;

function subjectFor(
  contractedCents: number,
  loggedMinutes: number,
  rateCents: number,
  deliveredMinutes: number,
  thresholds: CreepThresholds,
): RemedySubject {
  const rate = {
    cents: rateCents,
    source: rateCents === 0 ? ("none" as const) : ("project" as const),
  };
  const burned = burnedCents(loggedMinutes, rate);
  const readings: CreepReadings = {
    consumedShare: consumedShare(contractedCents, burned),
    deliveredShare: deliveredMinutes / TOTAL_MINUTES,
    lineCount: 4,
    unestimatedCount: 0,
    unestimatedDeliveredCount: 0,
    negativeEstimateCount: 0,
    burnValued: rate.source !== "none" || loggedMinutes === 0,
    scopeDelivered: deliveredMinutes >= TOTAL_MINUTES,
  };

  return {
    readings,
    thresholds,
    contractedCents,
    burnedCents: burned,
    loggedMinutes,
    rate,
    progress: {
      deliveredMinutes,
      totalMinutes: TOTAL_MINUTES,
      unestimatedUndeliveredCount: 0,
    },
  };
}

/** Every combination of the grid above. */
function* everySubject(): Generator<RemedySubject> {
  for (const price of PRICES) {
    for (const minutes of MINUTES) {
      for (const rate of RATES) {
        for (const delivered of DELIVERED) {
          for (const thresholds of THRESHOLDS) {
            yield subjectFor(price, minutes, rate, delivered, thresholds);
          }
        }
      }
    }
  }
}

/** A sentence naming the project a failure came from. */
function describeSubject(subject: RemedySubject): string {
  return [
    `price ${subject.contractedCents}`,
    `minutes ${subject.loggedMinutes}`,
    `rate ${subject.rate.cents}`,
    `delivered ${subject.progress.deliveredMinutes}`,
    `nearly ${subject.thresholds.nearlySpentShare}`,
    `ahead ${subject.thresholds.aheadOfDeliveryGap}`,
  ].join(", ");
}

describe("every remedy, applied", () => {
  it("covers flagged and unflagged projects alike", () => {
    const all = [...everySubject()];
    expect(all.length).toBeGreaterThan(500);
    expect(all.filter(needsRemedy).length).toBeGreaterThan(50);
  });

  it("brings the project back to healthy", () => {
    for (const subject of everySubject()) {
      const { price, rate, scope } = whatWouldItTake(subject);
      const where = describeSubject(subject);

      if (price.contractedCents !== null) {
        expect(
          readsHealthy(
            withContractedCents(
              subject.readings,
              subject.burnedCents,
              price.contractedCents,
            ),
            subject.thresholds,
          ),
          `price remedy on ${where}`,
        ).toBe(true);
      }

      if (rate.rateCents !== null) {
        expect(
          readsHealthy(
            withBurnedCents(
              subject.readings,
              subject.contractedCents,
              burnedCents(subject.loggedMinutes, {
                cents: rate.rateCents,
                source: subject.rate.source,
              }),
              true,
            ),
            subject.thresholds,
          ),
          `rate remedy on ${where}`,
        ).toBe(true);
      }

      if (scope.deliveredMinutes !== null) {
        expect(
          readsHealthy(
            withDeliveredMinutes(
              subject.readings,
              subject.progress,
              scope.deliveredMinutes,
            ),
            subject.thresholds,
          ),
          `scope remedy on ${where}`,
        ).toBe(true);
      }
    }
  });

  it("asks for no more than it has to", () => {
    for (const subject of everySubject()) {
      if (!needsRemedy(subject)) continue;
      const { price, rate, scope } = whatWouldItTake(subject);
      const where = describeSubject(subject);

      if (price.contractedCents !== null) {
        expect(
          readsHealthy(
            withContractedCents(
              subject.readings,
              subject.burnedCents,
              price.contractedCents - 1,
            ),
            subject.thresholds,
          ),
          `a cent less than the price remedy on ${where}`,
        ).toBe(false);
      }

      if (rate.rateCents !== null) {
        expect(
          readsHealthy(
            withBurnedCents(
              subject.readings,
              subject.contractedCents,
              burnedCents(subject.loggedMinutes, {
                cents: rate.rateCents + 1,
                source: subject.rate.source,
              }),
              true,
            ),
            subject.thresholds,
          ),
          `a cent more than the rate remedy on ${where}`,
        ).toBe(false);
      }

      if (scope.deliveredMinutes !== null) {
        expect(
          readsHealthy(
            withDeliveredMinutes(
              subject.readings,
              subject.progress,
              scope.deliveredMinutes - 1,
            ),
            subject.thresholds,
          ),
          `a minute less than the scope remedy on ${where}`,
        ).toBe(false);
      }
    }
  });

  it("never asks a healthy project to change anything", () => {
    for (const subject of everySubject()) {
      if (needsRemedy(subject)) continue;
      if (!readsHealthy(subject.readings, subject.thresholds)) continue;
      const { price, rate, scope } = whatWouldItTake(subject);
      const where = describeSubject(subject);

      expect(price.additionalCents, `price on ${where}`).toBe(0);
      expect(rate.reductionCents ?? 0, `rate on ${where}`).toBe(0);
      expect(scope.additionalMinutes ?? 0, `scope on ${where}`).toBe(0);
    }
  });
});
