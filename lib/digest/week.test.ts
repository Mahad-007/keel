import { describe, expect, it } from "vitest";

import { FIRST_WEEK_DAY, LAST_WEEK_DAY, weekOf } from "@/lib/time/week";

import { digestWeek } from "./week";

describe("digestWeek", () => {
  it("reports on the week before the one the day falls in", () => {
    // 2026-12-07 is a Monday, so the week in progress starts there and the
    // week being reported on is the seven days before it.
    const week = digestWeek("2026-12-07");
    expect(week.start).toBe("2026-11-30");
    expect(week.end).toBe("2026-12-06");
  });

  it("answers the same week from any day of the week it is generated on", () => {
    // A digest retried on Tuesday after a failed Monday run reports on the
    // same seven days. Otherwise a retry would quietly slide the period.
    const monday = digestWeek("2026-12-07");
    for (const day of weekOf("2026-12-07").days) {
      expect(digestWeek(day)).toEqual(monday);
    }
  });

  it("moves on by exactly one week across a week boundary", () => {
    expect(digestWeek("2026-12-13").start).toBe("2026-11-30");
    expect(digestWeek("2026-12-14").start).toBe("2026-12-07");
  });

  it("covers seven days, earliest first", () => {
    const week = digestWeek("2026-12-07");
    expect(week.days).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("crosses a new year without losing a day", () => {
    const week = digestWeek("2027-01-04");
    expect(week.start).toBe("2026-12-28");
    expect(week.end).toBe("2027-01-03");
  });

  it("crosses a leap day without losing a day", () => {
    const week = digestWeek("2028-03-06");
    expect(week.start).toBe("2028-02-28");
    expect(week.days).toContain("2028-02-29");
  });

  it("refuses a day that is not a calendar date", () => {
    expect(() => digestWeek("2026-12-07T09:00:00.000Z")).toThrow(
      /no week to digest around/,
    );
    expect(() => digestWeek("not a day")).toThrow(/no week to digest around/);
    expect(() => digestWeek("2026-02-30")).toThrow(/no week to digest around/);
  });

  it("refuses days at the very edges of the calendar", () => {
    // `hasWeek` admits a day far enough in that the week either side of it can
    // be built; a digest reaches a week back, so the ends are out of bounds
    // rather than throwing from inside the shift.
    expect(() => digestWeek("0000-01-01")).toThrow(/no week to digest around/);
    expect(() => digestWeek("9999-12-31")).toThrow(/no week to digest around/);
    expect(digestWeek(FIRST_WEEK_DAY).start).toBe("0000-01-03");
    expect(digestWeek(LAST_WEEK_DAY).end).toBe("9999-12-12");
  });
});
