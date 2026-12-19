import { describe, expect, it } from "vitest";

import {
  DEFAULT_CREEP_THRESHOLDS,
  type CreepReadings,
} from "@/lib/scope-creep";

import {
  readsHealthy,
  withBurnedCents,
  withContractedCents,
  withDeliveredMinutes,
} from "./apply";
import type { ScopeProgress } from "./progress";

/** A half-delivered list of sized lines, overridable field by field. */
function progress(fields: Partial<ScopeProgress> = {}): ScopeProgress {
  return {
    deliveredMinutes: 600,
    totalMinutes: 1200,
    unestimatedUndeliveredCount: 0,
    ...fields,
  };
}

/** A readable project, with the figures a test cares about overridable. */
function readings(fields: Partial<CreepReadings> = {}): CreepReadings {
  return {
    consumedShare: 0.5,
    deliveredShare: 0.5,
    lineCount: 4,
    unestimatedCount: 0,
    unestimatedDeliveredCount: 0,
    negativeEstimateCount: 0,
    burnValued: true,
    scopeDelivered: false,
    ...fields,
  };
}

describe("readsHealthy", () => {
  it("accepts a project both axes came out fine on", () => {
    expect(readsHealthy(readings(), DEFAULT_CREEP_THRESHOLDS)).toBe(true);
  });

  it("refuses a project past its contract value", () => {
    expect(
      readsHealthy(readings({ consumedShare: 1.2 }), DEFAULT_CREEP_THRESHOLDS),
    ).toBe(false);
  });

  it("refuses a project nearing its contract value", () => {
    expect(
      readsHealthy(readings({ consumedShare: 0.8 }), DEFAULT_CREEP_THRESHOLDS),
    ).toBe(false);
  });

  it("refuses a burn running ahead of the delivered work", () => {
    expect(
      readsHealthy(
        readings({ consumedShare: 0.6, deliveredShare: 0.3 }),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(false);
  });

  it("refuses a withheld verdict, which is not the same as no problem", () => {
    expect(
      readsHealthy(readings({ burnValued: false }), DEFAULT_CREEP_THRESHOLDS),
    ).toBe(false);
  });
});

describe("withContractedCents", () => {
  it("takes the share of the new price", () => {
    const moved = withContractedCents(readings(), 50_000, 200_000);
    expect(moved.consumedShare).toBe(0.25);
  });

  it("leaves the delivery half of the readings alone", () => {
    const before = readings({ deliveredShare: 0.4, unestimatedCount: 2 });
    const moved = withContractedCents(before, 50_000, 200_000);
    expect(moved.deliveredShare).toBe(0.4);
    expect(moved.unestimatedCount).toBe(2);
    expect(moved.scopeDelivered).toBe(false);
  });

  it("reports no share at a price of nothing, as the real project would", () => {
    expect(withContractedCents(readings(), 50_000, 0).consumedShare).toBeNull();
  });

  it("reports no share at a price below zero", () => {
    expect(withContractedCents(readings(), 50_000, -1).consumedShare).toBeNull();
  });

  it("turns an overspend healthy once the price covers the burn", () => {
    const over = readings({ consumedShare: 1.6, deliveredShare: 0.9 });
    expect(
      readsHealthy(
        withContractedCents(over, 160_000, 300_000),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(true);
  });
});

describe("withBurnedCents", () => {
  it("takes the share of the new burn against the agreed price", () => {
    const moved = withBurnedCents(readings(), 200_000, 50_000, true);
    expect(moved.consumedShare).toBe(0.25);
  });

  it("keeps the burn a measurement while a row still holds a rate", () => {
    expect(withBurnedCents(readings(), 200_000, 0, true).burnValued).toBe(true);
  });

  it("stops the burn being a measurement when no row holds one", () => {
    expect(withBurnedCents(readings(), 200_000, 0, false).burnValued).toBe(
      false,
    );
  });

  it("withholds the verdict rather than clearing it at no rate at all", () => {
    const over = readings({ consumedShare: 1.6, deliveredShare: 0.9 });
    expect(
      readsHealthy(
        withBurnedCents(over, 100_000, 0, false),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(false);
  });

  it("clears an overspend once a lower rate brings the burn inside", () => {
    const over = readings({ consumedShare: 1.6, deliveredShare: 0.9 });
    expect(
      readsHealthy(
        withBurnedCents(over, 100_000, 60_000, true),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(true);
  });

  it("leaves the delivery half of the readings alone", () => {
    const before = readings({ deliveredShare: 0.4, scopeDelivered: true });
    const moved = withBurnedCents(before, 200_000, 50_000, true);
    expect(moved.deliveredShare).toBe(0.4);
    expect(moved.scopeDelivered).toBe(true);
  });
});

describe("withDeliveredMinutes", () => {
  it("takes the share of the new delivered total", () => {
    const moved = withDeliveredMinutes(readings(), progress(), 900);
    expect(moved.deliveredShare).toBe(0.75);
  });

  it("leaves the money half of the readings alone", () => {
    const before = readings({ consumedShare: 0.9, burnValued: true });
    const moved = withDeliveredMinutes(before, progress(), 900);
    expect(moved.consumedShare).toBe(0.9);
    expect(moved.burnValued).toBe(true);
  });

  it("reports no share with nothing estimated to take one of", () => {
    const moved = withDeliveredMinutes(
      readings(),
      progress({ deliveredMinutes: 0, totalMinutes: 0 }),
      0,
    );
    expect(moved.deliveredShare).toBeNull();
  });

  it("marks the list finished once the last estimated minute lands", () => {
    expect(
      withDeliveredMinutes(readings(), progress(), 1200).scopeDelivered,
    ).toBe(true);
  });

  it("leaves it unfinished a minute short", () => {
    expect(
      withDeliveredMinutes(readings(), progress(), 1199).scopeDelivered,
    ).toBe(false);
  });

  it("cannot unfinish a list every line of which is already signed off", () => {
    const done = readings({ scopeDelivered: true });
    expect(withDeliveredMinutes(done, progress(), 0).scopeDelivered).toBe(true);
  });

  it("closes a creep gap once enough of the work is signed off", () => {
    const flagged = readings({ consumedShare: 0.7, deliveredShare: 0.3 });
    expect(readsHealthy(flagged, DEFAULT_CREEP_THRESHOLDS)).toBe(false);
    expect(
      readsHealthy(
        withDeliveredMinutes(flagged, progress(), 780),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(true);
  });

  it("clears a nearly-spent flag by finishing the list, not by narrowing it", () => {
    const nearly = readings({ consumedShare: 0.9, deliveredShare: 0.5 });
    // Nine tenths of the price against any partial delivery is still flagged:
    // the gap closes, and the money axis does not care.
    expect(
      readsHealthy(
        withDeliveredMinutes(nearly, progress(), 1199),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(false);
    expect(
      readsHealthy(
        withDeliveredMinutes(nearly, progress(), 1200),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(true);
  });

  it("cannot clear an overspend however much work lands", () => {
    const over = readings({ consumedShare: 1.4, deliveredShare: 0.5 });
    expect(
      readsHealthy(
        withDeliveredMinutes(over, progress(), 1200),
        DEFAULT_CREEP_THRESHOLDS,
      ),
    ).toBe(false);
  });
});
