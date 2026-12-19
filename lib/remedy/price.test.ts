import { describe, expect, it } from "vitest";

import { consumedShare } from "@/lib/burn";
import {
  DEFAULT_CREEP_THRESHOLDS,
  type CreepReadings,
} from "@/lib/scope-creep";

import type { RemedySubject } from "./subject";
import { healthyContractedCents, priceRemedy } from "./price";

/** A subject for a project with the given price and burn. */
function subject(
  contractedCents: number,
  burnedCents: number,
  fields: Partial<CreepReadings> = {},
): RemedySubject {
  return {
    readings: priced(contractedCents, burnedCents, fields),
    thresholds: DEFAULT_CREEP_THRESHOLDS,
    contractedCents,
    burnedCents,
    loggedMinutes: 6000,
    rate: { cents: 15_000, source: "project" },
    progress: {
      deliveredMinutes: 600,
      totalMinutes: 1000,
      unestimatedUndeliveredCount: 0,
    },
  };
}

/**
 * Readings for a project with the given price and burn.
 *
 * Delivered at three fifths by default, which is far enough along that the
 * creep gap is not what binds — these cases are about the money threshold, and
 * the gap gets its own.
 */
function priced(
  contractedCents: number,
  burnedCents: number,
  fields: Partial<CreepReadings> = {},
): CreepReadings {
  return {
    consumedShare: consumedShare(contractedCents, burnedCents),
    deliveredShare: 0.6,
    lineCount: 4,
    unestimatedCount: 0,
    unestimatedDeliveredCount: 0,
    negativeEstimateCount: 0,
    burnValued: true,
    scopeDelivered: false,
    ...fields,
  };
}

describe("healthyContractedCents", () => {
  it("leaves a healthy project at the price it already has", () => {
    expect(
      healthyContractedCents(
        priced(1_000_000, 300_000),
        DEFAULT_CREEP_THRESHOLDS,
        300_000,
        1_000_000,
      ),
    ).toBe(1_000_000);
  });

  it("clears the inclusive threshold rather than landing on it", () => {
    // $8,000 burned against four fifths is exactly $10,000, which still reads
    // `watch` — so the answer is the cent past it.
    expect(
      healthyContractedCents(
        priced(1_000_000, 800_000),
        DEFAULT_CREEP_THRESHOLDS,
        800_000,
        1_000_000,
      ),
    ).toBe(1_000_001);
  });

  it("prices an overspent project back inside its contract", () => {
    const found = healthyContractedCents(
      priced(1_000_000, 1_600_000),
      DEFAULT_CREEP_THRESHOLDS,
      1_600_000,
      1_000_000,
    );
    expect(found).toBe(2_000_001);
  });

  it("answers a figure the classifier really calls healthy", () => {
    const found = healthyContractedCents(
      priced(1_000_000, 1_600_000),
      DEFAULT_CREEP_THRESHOLDS,
      1_600_000,
      1_000_000,
    );
    expect(consumedShare(found ?? 0, 1_600_000)).toBeLessThan(0.8);
    expect(consumedShare((found ?? 0) - 1, 1_600_000)).toBeGreaterThanOrEqual(
      0.8,
    );
  });

  it("never answers below the price already agreed", () => {
    // The smallest price this burn reads healthy against is $125.01; the
    // agreed price is far above it, and a remedy is not a discount.
    expect(
      healthyContractedCents(
        priced(1_000_000, 10_000),
        DEFAULT_CREEP_THRESHOLDS,
        10_000,
        1_000_000,
      ),
    ).toBe(1_000_000);
  });

  it("starts from a cent when no price has been agreed at all", () => {
    expect(
      healthyContractedCents(
        priced(0, 0),
        DEFAULT_CREEP_THRESHOLDS,
        0,
        0,
      ),
    ).toBe(1);
  });

  it("prices an unpriced project with hours on it", () => {
    expect(
      healthyContractedCents(
        priced(0, 240_000),
        DEFAULT_CREEP_THRESHOLDS,
        240_000,
        0,
      ),
    ).toBe(300_001);
  });

  it("has to clear the creep gap as well as the money threshold", () => {
    // Three quarters of the contract spent against a tenth delivered: the gap
    // binds at 0.35 long before the nearly-spent threshold does.
    const found = healthyContractedCents(
      priced(1_000_000, 750_000, { deliveredShare: 0.1 }),
      DEFAULT_CREEP_THRESHOLDS,
      750_000,
      1_000_000,
    );
    expect(found).toBe(2_142_858);
  });

  it("stops at the money threshold once the work is all delivered", () => {
    // A finished list takes the nearly-spent flag out of play, so the only
    // thing left to clear is the whole price.
    expect(
      healthyContractedCents(
        priced(1_000_000, 1_600_000, {
          deliveredShare: 1,
          scopeDelivered: true,
        }),
        DEFAULT_CREEP_THRESHOLDS,
        1_600_000,
        1_000_000,
      ),
    ).toBe(1_600_001);
  });

  it("gives up when no price clears a tolerance set to nothing", () => {
    expect(
      healthyContractedCents(
        priced(1_000_000, 900_000, { deliveredShare: 0 }),
        { ...DEFAULT_CREEP_THRESHOLDS, aheadOfDeliveryGap: 0 },
        900_000,
        1_000_000,
      ),
    ).toBeNull();
  });

  it("refuses to reprice a burn nobody could value", () => {
    expect(
      healthyContractedCents(
        priced(1_000_000, 0, { burnValued: false }),
        DEFAULT_CREEP_THRESHOLDS,
        0,
        1_000_000,
      ),
    ).toBeNull();
  });
});

describe("priceRemedy", () => {
  it("reports the target and the difference from the agreed price", () => {
    expect(priceRemedy(subject(1_000_000, 1_600_000))).toEqual({
      contractedCents: 2_000_001,
      additionalCents: 1_000_001,
    });
  });

  it("asks for nothing on a project that already reads healthy", () => {
    expect(priceRemedy(subject(1_000_000, 300_000))).toEqual({
      contractedCents: 1_000_000,
      additionalCents: 0,
    });
  });

  it("asks for the whole target when no price was agreed", () => {
    expect(priceRemedy(subject(0, 240_000))).toEqual({
      contractedCents: 300_001,
      additionalCents: 300_001,
    });
  });

  it("never reports a difference below nothing", () => {
    const remedy = priceRemedy(subject(1_000_000, 10_000));
    expect(remedy.additionalCents).toBe(0);
  });

  it("drops both figures when no price would do it", () => {
    const hopeless: RemedySubject = {
      ...subject(1_000_000, 900_000, { deliveredShare: 0 }),
      thresholds: { ...DEFAULT_CREEP_THRESHOLDS, aheadOfDeliveryGap: 0 },
    };
    expect(priceRemedy(hopeless)).toEqual({
      contractedCents: null,
      additionalCents: null,
    });
  });

  it("drops both figures when the burn could not be valued", () => {
    expect(priceRemedy(subject(1_000_000, 0, { burnValued: false }))).toEqual({
      contractedCents: null,
      additionalCents: null,
    });
  });
});
