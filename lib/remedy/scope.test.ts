import { describe, expect, it } from "vitest";

import {
  DEFAULT_CREEP_THRESHOLDS,
  type CreepReadings,
} from "@/lib/scope-creep";

import type { ScopeProgress } from "./progress";
import { healthyDeliveredMinutes, scopeRemedy } from "./scope";
import type { RemedySubject } from "./subject";

/**
 * A project at 70% of its contract with a quarter of its estimate signed off,
 * which is a creep gap of 0.45 and a `watch` on both axes.
 */
function subject(
  readings: Partial<CreepReadings> = {},
  progress: Partial<ScopeProgress> = {},
): RemedySubject {
  return {
    readings: {
      consumedShare: 0.7,
      deliveredShare: 0.25,
      lineCount: 4,
      unestimatedCount: 0,
      unestimatedDeliveredCount: 0,
      negativeEstimateCount: 0,
      burnValued: true,
      scopeDelivered: false,
      ...readings,
    },
    thresholds: DEFAULT_CREEP_THRESHOLDS,
    contractedCents: 1_000_000,
    burnedCents: 700_000,
    loggedMinutes: 4_667,
    rate: { cents: 9_000, source: "project" },
    progress: {
      deliveredMinutes: 300,
      totalMinutes: 1_200,
      unestimatedUndeliveredCount: 0,
      ...progress,
    },
  };
}

describe("healthyDeliveredMinutes", () => {
  it("leaves a healthy project at what it has already delivered", () => {
    expect(
      healthyDeliveredMinutes(subject({ consumedShare: 0.3 })),
    ).toBe(300);
  });

  it("finds the minutes that close the creep gap", () => {
    // The gap has to fall under a quarter, so the delivered share has to reach
    // 0.45 — 540 of the 1,200 estimated minutes, which is nine hours of work
    // signed off on top of the five already done.
    expect(healthyDeliveredMinutes(subject())).toBe(540);
  });

  it("answers a figure the classifier really calls healthy", () => {
    const found = healthyDeliveredMinutes(subject()) ?? 0;
    expect(0.7 - found / 1_200).toBeLessThan(0.25);
    expect(0.7 - (found - 1) / 1_200).toBeGreaterThanOrEqual(0.25);
  });

  it("clears a nearly-spent flag only by finishing the whole list", () => {
    // Nine tenths of the price is flagged at every partial delivery; the flag
    // goes out when the last line lands, because the work is then all done.
    expect(healthyDeliveredMinutes(subject({ consumedShare: 0.9 }))).toBe(
      1_200,
    );
  });

  it("cannot clear an overspend however much work lands", () => {
    expect(
      healthyDeliveredMinutes(subject({ consumedShare: 1.4 })),
    ).toBeNull();
  });

  it("cannot finish a list with an unsized line still open", () => {
    // Delivering every estimated minute leaves that line outstanding, so the
    // nearly-spent flag stays up and no amount of delivery reads healthy.
    expect(
      healthyDeliveredMinutes(
        subject(
          { consumedShare: 0.9, unestimatedCount: 1 },
          { unestimatedUndeliveredCount: 1 },
        ),
      ),
    ).toBeNull();
  });

  it("has no answer with nothing estimated to deliver", () => {
    expect(
      healthyDeliveredMinutes(
        subject(
          { deliveredShare: null },
          { deliveredMinutes: 0, totalMinutes: 0 },
        ),
      ),
    ).toBeNull();
  });

  it("has no answer when more is delivered than the list estimates", () => {
    expect(
      healthyDeliveredMinutes(
        subject({}, { deliveredMinutes: 1_300, totalMinutes: 1_200 }),
      ),
    ).toBeNull();
  });
});

describe("scopeRemedy", () => {
  it("reports the target and the work still to sign off", () => {
    expect(scopeRemedy(subject())).toEqual({
      deliveredMinutes: 540,
      additionalMinutes: 240,
    });
  });

  it("asks for nothing on a project that already reads healthy", () => {
    expect(scopeRemedy(subject({ consumedShare: 0.3 }))).toEqual({
      deliveredMinutes: 300,
      additionalMinutes: 0,
    });
  });

  it("asks for the whole of the rest when only finishing would do", () => {
    expect(scopeRemedy(subject({ consumedShare: 0.9 }))).toEqual({
      deliveredMinutes: 1_200,
      additionalMinutes: 900,
    });
  });

  it("drops both figures when no amount of delivery would do it", () => {
    expect(scopeRemedy(subject({ consumedShare: 1.4 }))).toEqual({
      deliveredMinutes: null,
      additionalMinutes: null,
    });
  });

  it("drops both figures with nothing estimated to deliver", () => {
    expect(
      scopeRemedy(
        subject(
          { deliveredShare: null },
          { deliveredMinutes: 0, totalMinutes: 0 },
        ),
      ),
    ).toEqual({ deliveredMinutes: null, additionalMinutes: null });
  });
});
