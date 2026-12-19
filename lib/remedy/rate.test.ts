import { describe, expect, it } from "vitest";

import { consumedShare } from "@/lib/burn";
import { burnedCents } from "@/lib/rates";
import {
  DEFAULT_CREEP_THRESHOLDS,
  type CreepReadings,
} from "@/lib/scope-creep";

import { healthyRateCents, rateRemedy } from "./rate";
import type { RemedySubject } from "./subject";

/**
 * A subject whose burn is the stated minutes at the stated rate.
 *
 * Delivered at three fifths, far enough along that the creep gap is not what
 * binds — these cases are about the money axis.
 */
function subject(
  fields: {
    contractedCents?: number;
    loggedMinutes?: number;
    rateCents?: number;
    readings?: Partial<CreepReadings>;
  } = {},
): RemedySubject {
  const contractedCents = fields.contractedCents ?? 1_000_000;
  const loggedMinutes = fields.loggedMinutes ?? 6_000;
  const rateCents = fields.rateCents ?? 15_000;
  const burned = burnedCents(loggedMinutes, {
    cents: rateCents,
    source: "project",
  });

  return {
    readings: {
      consumedShare: consumedShare(contractedCents, burned),
      deliveredShare: 0.6,
      lineCount: 4,
      unestimatedCount: 0,
      unestimatedDeliveredCount: 0,
      negativeEstimateCount: 0,
      burnValued: true,
      scopeDelivered: false,
      ...fields.readings,
    },
    thresholds: DEFAULT_CREEP_THRESHOLDS,
    contractedCents,
    burnedCents: burned,
    loggedMinutes,
    rate: { cents: rateCents, source: "project" },
    progress: {
      deliveredMinutes: 600,
      totalMinutes: 1000,
      unestimatedUndeliveredCount: 0,
    },
  };
}

describe("healthyRateCents", () => {
  it("leaves a healthy project at the rate it already bills at", () => {
    expect(healthyRateCents(subject({ loggedMinutes: 600 }))).toBe(15_000);
  });

  it("finds the rate that brings a hundred hours inside the price", () => {
    // 100h against $10,000 at four fifths is $8,000, which is $80.00 an hour —
    // and eighty exactly still reads `watch`, so the answer is a cent under.
    expect(healthyRateCents(subject())).toBe(7_999);
  });

  it("answers a rate the classifier really calls healthy", () => {
    const found = healthyRateCents(subject()) ?? 0;
    const at = (cents: number) =>
      consumedShare(
        1_000_000,
        burnedCents(6_000, { cents, source: "project" }),
      ) ?? 1;
    expect(at(found)).toBeLessThan(0.8);
    expect(at(found + 1)).toBeGreaterThanOrEqual(0.8);
  });

  it("rounds the hypothetical burn the way an invoice would", () => {
    // Fifty minutes: the rate moves the burn in steps smaller than a cent, so
    // the boundary is a rounding question rather than a division.
    const found = healthyRateCents(
      subject({ loggedMinutes: 50, contractedCents: 1_000 }),
    );
    expect(burnedCents(50, { cents: found ?? 0, source: "project" })).toBe(799);
  });

  it("has to clear the creep gap as well as the money threshold", () => {
    const found = healthyRateCents(
      subject({ readings: { deliveredShare: 0.1 } }),
    );
    // A tenth delivered caps the burn at 35% of the price rather than 80%, so
    // the rate comes down to a third of what the money axis alone would allow.
    // The last cent is the classifier's own arithmetic rather than this test's:
    // 35% of the contract is not a binary fraction, and the search answers the
    // figure the verdict will actually agree with.
    expect(found).toBe(3_500);
  });

  it("comes back at nothing an hour when only a write-off would do it", () => {
    // Four fifths of nothing is nothing, so no positive rate reads healthy.
    expect(healthyRateCents(subject({ contractedCents: 1 }))).toBe(0);
  });

  it("has no answer when no row holds a rate at all", () => {
    expect(
      healthyRateCents({
        ...subject(),
        rate: { cents: 0, source: "none" },
      }),
    ).toBeNull();
  });

  it("has no answer for a rate below zero, which is a row to repair", () => {
    expect(
      healthyRateCents({
        ...subject(),
        rate: { cents: -15_000, source: "project" },
      }),
    ).toBeNull();
  });

  it("has no answer with no hours for a rate to value", () => {
    expect(healthyRateCents(subject({ loggedMinutes: 0 }))).toBeNull();
  });

  it("has no answer with no price for the burn to be a share of", () => {
    expect(healthyRateCents(subject({ contractedCents: 0 }))).toBeNull();
  });
});

describe("rateRemedy", () => {
  it("reports the target and how far it is below the rate today", () => {
    expect(rateRemedy(subject())).toEqual({
      rateCents: 7_999,
      reductionCents: 7_001,
    });
  });

  it("gives up nothing on a project that already reads healthy", () => {
    expect(rateRemedy(subject({ loggedMinutes: 600 }))).toEqual({
      rateCents: 15_000,
      reductionCents: 0,
    });
  });

  it("names a write-off as nothing an hour rather than as no answer", () => {
    expect(rateRemedy(subject({ contractedCents: 1 }))).toEqual({
      rateCents: 0,
      reductionCents: 15_000,
    });
  });

  it("drops both figures when no row holds a rate to lower", () => {
    expect(
      rateRemedy({ ...subject(), rate: { cents: 0, source: "none" } }),
    ).toEqual({ rateCents: null, reductionCents: null });
  });

  it("drops both figures with no hours for a rate to value", () => {
    expect(rateRemedy(subject({ loggedMinutes: 0 }))).toEqual({
      rateCents: null,
      reductionCents: null,
    });
  });
});
