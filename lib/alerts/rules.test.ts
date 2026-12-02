import { describe, expect, it } from "vitest";

import type { AlertReading } from "./reading";
import {
  decideAlert,
  daysSinceWarning,
  DEFAULT_ALERT_RULES,
  REMIND_AFTER_DAYS,
  reminderDue,
} from "./rules";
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

describe("reminderDue", () => {
  const rules = { remindAfterDays: 14 };

  it("holds a warning given today", () => {
    expect(reminderDue(0, rules)).toBe(false);
  });

  it("holds a warning the day before the interval is up", () => {
    expect(reminderDue(13, rules)).toBe(false);
  });

  it("repeats a warning on the day the interval is up", () => {
    expect(reminderDue(14, rules)).toBe(true);
  });

  it("repeats a warning long past the interval", () => {
    expect(reminderDue(200, rules)).toBe(true);
  });

  it("has nothing to repeat without a record", () => {
    expect(reminderDue(null, rules)).toBe(false);
  });

  it("applies whatever interval it is given", () => {
    expect(reminderDue(3, { remindAfterDays: 3 })).toBe(true);
    expect(reminderDue(3, { remindAfterDays: 30 })).toBe(false);
  });

  it("switches reminders off rather than firing one every day at nought", () => {
    expect(reminderDue(0, { remindAfterDays: 0 })).toBe(false);
  });

  it("switches reminders off on a negative interval", () => {
    expect(reminderDue(90, { remindAfterDays: -7 })).toBe(false);
  });

  it("never repeats a warning dated after today", () => {
    expect(reminderDue(-3, rules)).toBe(false);
  });
});

/** The reading that produced the record above. */
const READING: AlertReading = { band: "over", reason: "contract-overspent" };

describe("decideAlert", () => {
  it("raises the first warning about a newly flagged project", () => {
    const decision = decideAlert(READING, null, "2026-12-02");

    expect(decision.outcome).toBe("raise");
    expect(decision.reading).toEqual(READING);
    expect(decision.record).toBeNull();
    expect(decision.daysSince).toBeNull();
  });

  it("says nothing about a project that is not flagged and never was", () => {
    const decision = decideAlert(null, null, "2026-12-02");

    expect(decision.outcome).toBe("none");
    expect(decision.reading).toBeNull();
  });

  it("carries the reading and the record the decision was made from", () => {
    const decision = decideAlert(READING, RECORD, "2026-12-02");

    expect(decision.reading).toEqual(READING);
    expect(decision.record).toEqual(RECORD);
    expect(decision.daysSince).toBe(7);
  });
});
