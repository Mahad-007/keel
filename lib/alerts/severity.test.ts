import { describe, expect, it } from "vitest";

import { riskBandRank } from "@/lib/health/band";

import type { AlertReading } from "./reading";
import { isWorseWarning, sameWarning } from "./severity";
import type { StandingAlert } from "./standing";

/** An over-scope warning recorded a week ago and never repeated. */
const RECORD: StandingAlert = {
  band: "over",
  reason: "contract-overspent",
  firstWarnedOn: "2026-11-25",
  lastWarnedOn: "2026-11-25",
  warnedCount: 1,
};

/** The reading that produced it. */
const READING: AlertReading = {
  band: "over",
  reason: "contract-overspent",
};

describe("sameWarning", () => {
  it("matches a reading that would say exactly what the record says", () => {
    expect(sameWarning(READING, RECORD)).toBe(true);
  });

  it("ignores how long ago the record was written", () => {
    expect(
      sameWarning(READING, { ...RECORD, lastWarnedOn: "2020-01-01" }),
    ).toBe(true);
  });

  it("ignores how many times the warning has been given", () => {
    expect(sameWarning(READING, { ...RECORD, warnedCount: 12 })).toBe(true);
  });

  it("separates a worsened band from the one on record", () => {
    expect(sameWarning(READING, { ...RECORD, band: "watch" })).toBe(false);
  });

  it("separates an improved band from the one on record", () => {
    expect(
      sameWarning({ ...READING, band: "watch" }, RECORD),
    ).toBe(false);
  });

  it("separates the same band reached by a different comparison", () => {
    expect(
      sameWarning(
        { band: "watch", reason: "burn-ahead-of-delivery" },
        { ...RECORD, band: "watch", reason: "contract-nearly-spent" },
      ),
    ).toBe(false);
  });

  it("treats a newly nameable reason as something new to say", () => {
    expect(sameWarning(READING, { ...RECORD, reason: null })).toBe(false);
  });

  it("matches two warnings neither of which could name a reason", () => {
    expect(
      sameWarning({ ...READING, reason: null }, { ...RECORD, reason: null }),
    ).toBe(true);
  });
});

describe("isWorseWarning", () => {
  it("calls a move from watch to over worse", () => {
    expect(isWorseWarning(READING, { ...RECORD, band: "watch" })).toBe(true);
  });

  it("does not call a move from over to watch worse", () => {
    expect(isWorseWarning({ ...READING, band: "watch" }, RECORD)).toBe(false);
  });

  it("does not call an unchanged band worse", () => {
    expect(isWorseWarning(READING, RECORD)).toBe(false);
  });

  it("does not call a different comparison at the same band worse", () => {
    expect(
      isWorseWarning(
        { band: "watch", reason: "burn-ahead-of-delivery" },
        { ...RECORD, band: "watch", reason: "contract-nearly-spent" },
      ),
    ).toBe(false);
  });

  it("agrees with the portfolio about which band is worse", () => {
    expect(riskBandRank("over")).toBeLessThan(riskBandRank("watch"));
  });
});
