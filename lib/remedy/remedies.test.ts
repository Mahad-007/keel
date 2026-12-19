import { describe, expect, it } from "vitest";

import { consumedShare } from "@/lib/burn";
import { burnedCents } from "@/lib/rates";
import {
  DEFAULT_CREEP_THRESHOLDS,
  type CreepReadings,
} from "@/lib/scope-creep";

import { needsRemedy, whatWouldItTake } from "./remedies";
import type { RemedySubject } from "./subject";

/**
 * A project priced at $10,000 with 100 hours on it at $150, a quarter of its
 * 20-hour estimate signed off: 150% of the contract against 25% of the work.
 */
function subject(
  fields: {
    contractedCents?: number;
    loggedMinutes?: number;
    rateCents?: number;
    deliveredMinutes?: number;
    readings?: Partial<CreepReadings>;
  } = {},
): RemedySubject {
  const contractedCents = fields.contractedCents ?? 1_000_000;
  const loggedMinutes = fields.loggedMinutes ?? 6_000;
  const rateCents = fields.rateCents ?? 15_000;
  const deliveredMinutes = fields.deliveredMinutes ?? 300;
  const totalMinutes = 1_200;
  const burned = burnedCents(loggedMinutes, {
    cents: rateCents,
    source: "project",
  });

  return {
    readings: {
      consumedShare: consumedShare(contractedCents, burned),
      deliveredShare: deliveredMinutes / totalMinutes,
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
      deliveredMinutes,
      totalMinutes,
      unestimatedUndeliveredCount: 0,
    },
  };
}

describe("needsRemedy", () => {
  it("answers for a project past its contract value", () => {
    expect(needsRemedy(subject())).toBe(true);
  });

  it("answers for a project merely worth watching", () => {
    expect(needsRemedy(subject({ loggedMinutes: 3_400 }))).toBe(true);
  });

  it("refuses a project both comparisons came out fine on", () => {
    expect(
      needsRemedy(subject({ loggedMinutes: 1_000, deliveredMinutes: 600 })),
    ).toBe(false);
  });

  it("refuses a project whose burn nobody could value", () => {
    expect(
      needsRemedy(
        subject({ loggedMinutes: 0, readings: { burnValued: false } }),
      ),
    ).toBe(false);
  });
});

describe("whatWouldItTake", () => {
  it("carries the verdict the changes would clear", () => {
    expect(whatWouldItTake(subject()).health).toBe("over");
  });

  it("offers a price, a rate and no amount of delivery on an overspend", () => {
    const remedies = whatWouldItTake(subject());
    // A quarter delivered caps the burn at half the price, so the contract has
    // to treble and the rate has to come down to a third.
    expect(remedies.price.additionalCents).toBe(2_000_001);
    expect(remedies.rate.rateCents).toBe(4_999);
    expect(remedies.scope.deliveredMinutes).toBeNull();
  });

  it("offers all three on a project merely running ahead of its work", () => {
    const remedies = whatWouldItTake(subject({ loggedMinutes: 2_400 }));
    expect(remedies.health).toBe("watch");
    expect(remedies.price.additionalCents).toBeGreaterThan(0);
    expect(remedies.rate.reductionCents).toBeGreaterThan(0);
    expect(remedies.scope.additionalMinutes).toBeGreaterThan(0);
  });

  it("asks for nothing at all on a project that reads healthy", () => {
    const remedies = whatWouldItTake(
      subject({ loggedMinutes: 1_000, deliveredMinutes: 600 }),
    );
    expect(remedies.health).toBe("healthy");
    expect(remedies.price.additionalCents).toBe(0);
    expect(remedies.rate.reductionCents).toBe(0);
    expect(remedies.scope.additionalMinutes).toBe(0);
  });

  it("has only the price to offer when no row holds a rate", () => {
    const remedies = whatWouldItTake({
      ...subject(),
      rate: { cents: 0, source: "none" },
    });
    expect(remedies.price.contractedCents).not.toBeNull();
    expect(remedies.rate.rateCents).toBeNull();
  });

  it("works every lever from the same thresholds", () => {
    const strict = {
      ...subject({ loggedMinutes: 2_400 }),
      thresholds: { ...DEFAULT_CREEP_THRESHOLDS, aheadOfDeliveryGap: 0.1 },
    };
    const remedies = whatWouldItTake(strict);
    // A tighter tolerance makes every lever ask for more than the default does.
    const loose = whatWouldItTake(subject({ loggedMinutes: 2_400 }));
    expect(remedies.price.additionalCents ?? 0).toBeGreaterThan(
      loose.price.additionalCents ?? 0,
    );
    expect(remedies.rate.reductionCents ?? 0).toBeGreaterThan(
      loose.rate.reductionCents ?? 0,
    );
    expect(remedies.scope.additionalMinutes ?? 0).toBeGreaterThan(
      loose.scope.additionalMinutes ?? 0,
    );
  });
});
