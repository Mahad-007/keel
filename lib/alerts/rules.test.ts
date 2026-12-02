import { describe, expect, it } from "vitest";

import { daysSinceWarning, DEFAULT_ALERT_RULES, REMIND_AFTER_DAYS } from "./rules";
import type { StandingAlert } from "./standing";

/** An over-scope warning given on 25 November and never repeated. */
const RECORD: StandingAlert = {
  band: "over",
  reason: "contract-overspent",
  firstWarnedOn: "2026-11-25",
  lastWarnedOn: "2026-11-25",
  warnedCount: 1,
};

describe("DEFAULT_ALERT_RULES", () => {
  it("repeats a standing warning after the fortnight", () => {
    expect(DEFAULT_ALERT_RULES.remindAfterDays).toBe(REMIND_AFTER_DAYS);
  });

  it("cannot be rewritten by whatever is holding it", () => {
    expect(Object.isFrozen(DEFAULT_ALERT_RULES)).toBe(true);
  });
});

describe("daysSinceWarning", () => {
  it("answers nothing for a project with no warning on record", () => {
    expect(daysSinceWarning(null, "2026-12-02")).toBeNull();
  });

  it("counts a warning given today as nought days old", () => {
    expect(daysSinceWarning(RECORD, "2026-11-25")).toBe(0);
  });

  it("counts whole days between the record and today", () => {
    expect(daysSinceWarning(RECORD, "2026-12-02")).toBe(7);
  });

  it("counts across the turn of a month", () => {
    expect(
      daysSinceWarning({ ...RECORD, lastWarnedOn: "2026-11-30" }, "2026-12-01"),
    ).toBe(1);
  });

  it("reads the last warning rather than the first", () => {
    expect(
      daysSinceWarning({ ...RECORD, lastWarnedOn: "2026-12-01" }, "2026-12-02"),
    ).toBe(1);
  });

  it("reports a record dated after today as a negative age", () => {
    expect(
      daysSinceWarning({ ...RECORD, lastWarnedOn: "2026-12-05" }, "2026-12-02"),
    ).toBe(-3);
  });

  it("refuses a record whose day is a moment rather than a date", () => {
    expect(() =>
      daysSinceWarning(
        { ...RECORD, lastWarnedOn: "2026-11-25T09:00:00.000Z" },
        "2026-12-02",
      ),
    ).toThrow(/not a calendar date/);
  });
});
