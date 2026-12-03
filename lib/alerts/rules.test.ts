import { describe, expect, it } from "vitest";

import { shiftCalendarDate } from "@/lib/dates";

import { UNREADABLE, type AlertReading } from "./reading";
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

describe("decideAlert, on a warning already given", () => {
  it("suppresses a warning given a week ago", () => {
    expect(decideAlert(READING, RECORD, "2026-12-02").outcome).toBe("suppress");
  });

  it("suppresses a warning given again this morning", () => {
    expect(decideAlert(READING, RECORD, "2026-11-25").outcome).toBe("suppress");
  });

  it("suppresses it every day until the fortnight is up", () => {
    const outcomes = Array.from({ length: 14 }, (_unused, day) =>
      decideAlert(READING, { ...RECORD, lastWarnedOn: "2026-11-25" },
        shiftCalendarDate("2026-11-25", day),
      ).outcome,
    );

    expect(new Set(outcomes)).toEqual(new Set(["suppress"]));
  });

  it("repeats it once the fortnight is up", () => {
    expect(decideAlert(READING, RECORD, "2026-12-09").outcome).toBe("remind");
  });

  it("repeats it at whatever interval the rules set", () => {
    expect(
      decideAlert(READING, RECORD, "2026-11-28", { remindAfterDays: 3 })
        .outcome,
    ).toBe("remind");
  });

  it("measures the fortnight from the last warning, not the first", () => {
    const repeated = { ...RECORD, lastWarnedOn: "2026-12-01", warnedCount: 2 };

    expect(decideAlert(READING, repeated, "2026-12-09").outcome).toBe(
      "suppress",
    );
  });

  it("suppresses rather than reminding on a record dated ahead of today", () => {
    expect(
      decideAlert(
        READING,
        { ...RECORD, lastWarnedOn: "2027-01-01" },
        "2026-12-02",
      ).outcome,
    ).toBe("suppress");
  });
});

describe("decideAlert, on a warning that has changed", () => {
  it("restates a project that has moved from watch to over", () => {
    const watched: StandingAlert = {
      ...RECORD,
      band: "watch",
      reason: "contract-nearly-spent",
    };

    expect(decideAlert(READING, watched, "2026-11-26").outcome).toBe("restate");
  });

  it("restates a project that has eased from over to watch", () => {
    expect(
      decideAlert(
        { band: "watch", reason: "contract-nearly-spent" },
        RECORD,
        "2026-11-26",
      ).outcome,
    ).toBe("restate");
  });

  it("restates the same band flagged for a different comparison", () => {
    const watched: StandingAlert = {
      ...RECORD,
      band: "watch",
      reason: "contract-nearly-spent",
    };

    expect(
      decideAlert(
        { band: "watch", reason: "burn-ahead-of-delivery" },
        watched,
        "2026-11-26",
      ).outcome,
    ).toBe("restate");
  });

  it("restates a change on the day the record was written", () => {
    expect(
      decideAlert(
        { band: "watch", reason: "contract-nearly-spent" },
        RECORD,
        "2026-11-25",
      ).outcome,
    ).toBe("restate");
  });

  it("prefers restating to reminding when both would apply", () => {
    expect(
      decideAlert(
        { band: "watch", reason: "contract-nearly-spent" },
        RECORD,
        "2027-03-01",
      ).outcome,
    ).toBe("restate");
  });
});

describe("decideAlert, on a project that has recovered", () => {
  it("withdraws the record when the project is no longer flagged", () => {
    const decision = decideAlert(null, RECORD, "2026-12-02");

    expect(decision.outcome).toBe("withdraw");
    expect(decision.reading).toBeNull();
    expect(decision.record).toEqual(RECORD);
  });

  it("withdraws however recently the warning was given", () => {
    expect(decideAlert(null, RECORD, "2026-11-25").outcome).toBe("withdraw");
  });

  it("withdraws however long the record has stood", () => {
    expect(decideAlert(null, RECORD, "2028-01-01").outcome).toBe("withdraw");
  });

  it("still reports how old the withdrawn warning was", () => {
    expect(decideAlert(null, RECORD, "2026-12-02").daysSince).toBe(7);
  });
});

describe("decideAlert, on a project whose figures cannot be read", () => {
  it("holds the record rather than taking it down", () => {
    // The project was not fixed, its price was taken off it. Withdrawing here
    // would read as a recovery on the page and would lose the day it was
    // first flagged along with the count of how often it has been reported.
    const decision = decideAlert(UNREADABLE, RECORD, "2026-12-02");

    expect(decision.outcome).toBe("hold");
    expect(decision.record).toEqual(RECORD);
  });

  it("carries no warning, because none could be read", () => {
    expect(decideAlert(UNREADABLE, RECORD, "2026-12-02").reading).toBeNull();
  });

  it("still reports how old the held warning is", () => {
    expect(decideAlert(UNREADABLE, RECORD, "2026-12-02").daysSince).toBe(7);
  });

  it("holds however long the record has stood, rather than reminding", () => {
    // A reminder is a warning, and there is nothing to warn about today: the
    // figures that would say so cannot be read.
    expect(decideAlert(UNREADABLE, RECORD, "2028-01-01").outcome).toBe("hold");
  });

  it("says nothing about an unreadable project with no record", () => {
    const decision = decideAlert(UNREADABLE, null, "2026-12-02");

    expect(decision.outcome).toBe("none");
    expect(decision.reading).toBeNull();
  });
});
