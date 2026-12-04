import { describe, expect, it } from "vitest";

import { alertReading } from "@/lib/alerts/reading";
import type { StandingAlert } from "@/lib/alerts/standing";

import { digestEntry, digestEntryBand, firstReportedInWeek } from "./entry";
import {
  fixtureEntry,
  fixtureRow,
  FIXTURE_IDS,
  FIXTURE_RECORDS,
  FIXTURE_WEEK,
} from "./fixtures";

/** The entry for one fixture project, against whatever record it has. */
function entry(id: string) {
  return digestEntry(
    fixtureRow(id),
    FIXTURE_RECORDS.get(id) ?? null,
    FIXTURE_WEEK,
  );
}

describe("digestEntry figures", () => {
  it("names the project and whose it is", () => {
    const line = entry(FIXTURE_IDS.raised);

    expect(line?.projectId).toBe(FIXTURE_IDS.raised);
    expect(line?.projectName).toBe("Site rebuild");
    expect(line?.clientName).toBe("Harbour Co");
  });

  it("carries this week's verdict and the worst comparison behind it", () => {
    const line = entry(FIXTURE_IDS.raised);

    expect(line?.band).toBe("over");
    expect(line?.reason).toBe("contract-overspent");
  });

  it("carries the money, the hours and the two shares", () => {
    const line = entry(FIXTURE_IDS.raised);

    expect(line?.contractValueCents).toBe(1_000_000);
    expect(line?.burnedCents).toBe(1_200_000);
    expect(line?.loggedMinutes).toBe(7_200);
    expect(line?.consumedShare).toBeCloseTo(1.2);
    expect(line?.deliveredShare).toBeCloseTo(0.25);
    expect(line?.gap).toBeCloseTo(0.95);
  });

  it("carries the first thing the verdict could not see, or nothing", () => {
    expect(entry(FIXTURE_IDS.raised)?.blindSpot).toBeNull();
    expect(entry(FIXTURE_IDS.unreadable)?.blindSpot).toBe("no-contract-value");
  });

  it("reports no money figure where the hours could not be valued", () => {
    // The line that matters most in this file: a burn nobody could value is
    // honestly nought cents, and mailing "$0.00 burned" beside forty logged
    // hours would be the most reassuring thing this app could get wrong.
    const unvalued = fixtureRow(FIXTURE_IDS.unvalued);
    const record: StandingAlert = {
      band: "watch",
      reason: "contract-nearly-spent",
      firstWarnedOn: "2026-11-02",
      lastWarnedOn: "2026-11-02",
      warnedCount: 1,
    };
    const line = digestEntry(unvalued, record, FIXTURE_WEEK);

    expect(line?.movement).toBe("unreadable");
    expect(line?.burnedCents).toBeNull();
    expect(line?.loggedMinutes).toBe(2_400);
  });

  it("reports nought cents where the rate is set and nothing is logged", () => {
    const line = digestEntry(
      fixtureRow(FIXTURE_IDS.unstarted),
      {
        band: "over",
        reason: "contract-overspent",
        firstWarnedOn: "2026-10-05",
        lastWarnedOn: "2026-10-05",
        warnedCount: 1,
      },
      FIXTURE_WEEK,
    );

    expect(line?.burnedCents).toBe(0);
    expect(line?.loggedMinutes).toBe(0);
  });

  it("leaves the gap unread where every line of the scope is delivered", () => {
    const line = entry(FIXTURE_IDS.standing);

    expect(line?.deliveredShare).toBe(1);
    expect(line?.gap).toBeNull();
  });
});

describe("digestEntry history", () => {
  it("carries what the record says and when it said it", () => {
    const line = entry(FIXTURE_IDS.standing);

    expect(line?.recordedBand).toBe("over");
    expect(line?.recordedReason).toBe("contract-overspent");
    expect(line?.firstReportedOn).toBe("2026-09-14");
    expect(line?.lastReportedOn).toBe("2026-11-30");
    expect(line?.reportedCount).toBe(6);
  });

  it("leaves the history empty where nothing has ever been reported", () => {
    const line = entry(FIXTURE_IDS.raised);

    expect(line?.movement).toBe("raised");
    expect(line?.recordedBand).toBeNull();
    expect(line?.recordedReason).toBeNull();
    expect(line?.firstReportedOn).toBeNull();
    expect(line?.lastReportedOn).toBeNull();
    expect(line?.reportedCount).toBe(0);
  });

  it("keeps the recorded band on a recovery, which now reads as healthy", () => {
    // What a reader of good news wants is what the project recovered from, and
    // this week's verdict cannot say: it reads `healthy`, like every project
    // that was never in trouble at all.
    const line = entry(FIXTURE_IDS.recovered);

    expect(line?.band).toBe("healthy");
    expect(line?.reason).toBeNull();
    expect(line?.recordedBand).toBe("watch");
    expect(line?.recordedReason).toBe("contract-nearly-spent");
  });

  it("keeps the recorded band where this week has no verdict at all", () => {
    const line = entry(FIXTURE_IDS.unreadable);

    expect(line?.band).toBe("unassessed");
    expect(line?.reason).toBeNull();
    expect(line?.recordedBand).toBe("over");
    expect(line?.recordedReason).toBe("contract-overspent");
  });

  it("marks a warning first given inside the digest week", () => {
    expect(entry(FIXTURE_IDS.changed)?.firstReportedOn).toBe("2026-12-02");
    expect(entry(FIXTURE_IDS.changed)?.firstReportedInWeek).toBe(true);
  });

  it("does not mark a warning that has been standing for months", () => {
    expect(entry(FIXTURE_IDS.standing)?.firstReportedInWeek).toBe(false);
    expect(entry(FIXTURE_IDS.worsened)?.firstReportedInWeek).toBe(false);
  });
});

describe("firstReportedInWeek", () => {
  function reportedOn(day: string): StandingAlert {
    return {
      band: "watch",
      reason: null,
      firstWarnedOn: day,
      lastWarnedOn: day,
      warnedCount: 1,
    };
  }

  it("counts both ends of the week", () => {
    expect(firstReportedInWeek(reportedOn("2026-11-30"), FIXTURE_WEEK)).toBe(
      true,
    );
    expect(firstReportedInWeek(reportedOn("2026-12-06"), FIXTURE_WEEK)).toBe(
      true,
    );
  });

  it("excludes the days either side of it", () => {
    expect(firstReportedInWeek(reportedOn("2026-11-29"), FIXTURE_WEEK)).toBe(
      false,
    );
    expect(firstReportedInWeek(reportedOn("2026-12-07"), FIXTURE_WEEK)).toBe(
      false,
    );
  });

  it("is false without a record, because nothing was reported at all", () => {
    expect(firstReportedInWeek(null, FIXTURE_WEEK)).toBe(false);
  });

  it("does not throw on a stored day that is not a date", () => {
    // One odd `first_warned_on` should cost an entry its mark, not take down a
    // digest over the whole studio.
    expect(firstReportedInWeek(reportedOn("whenever"), FIXTURE_WEEK)).toBe(
      false,
    );
  });
});

describe("digestEntry with nothing to report", () => {
  it("has no line for a healthy project nobody has warned about", () => {
    expect(entry(FIXTURE_IDS.healthy)).toBeNull();
  });

  it("has no line for a project whose hours cannot be valued", () => {
    // A field to fill in rather than a risk. The digest counts these; it does
    // not list them beside the engagements that are over budget.
    expect(entry(FIXTURE_IDS.unvalued)).toBeNull();
  });

  it("has no line for an engagement nobody has begun", () => {
    expect(entry(FIXTURE_IDS.unstarted)).toBeNull();
  });

  it("has a line for every project a record stands against", () => {
    for (const id of [
      FIXTURE_IDS.worsened,
      FIXTURE_IDS.changed,
      FIXTURE_IDS.standing,
      FIXTURE_IDS.unreadable,
      FIXTURE_IDS.recovered,
    ]) {
      expect(entry(id)).not.toBeNull();
    }
  });
});

describe("digestEntryBand", () => {
  it("uses this week's verdict where there is one", () => {
    expect(digestEntryBand(fixtureEntry({ band: "watch", recordedBand: "over" }))).toBe(
      "watch",
    );
  });

  it("uses the record where this week has no verdict", () => {
    const unreadable = fixtureEntry({
      movement: "unreadable",
      band: "unassessed",
      recordedBand: "over",
    });
    expect(digestEntryBand(unreadable)).toBe("over");
  });

  it("keeps a recovery on its healthy verdict rather than its record", () => {
    const recovered = fixtureEntry({
      movement: "recovered",
      band: "healthy",
      recordedBand: "over",
    });
    expect(digestEntryBand(recovered)).toBe("healthy");
  });

  it("falls back to the live band where there is no record", () => {
    const orphan = fixtureEntry({ band: "unstarted", recordedBand: null });
    expect(digestEntryBand(orphan)).toBe("unstarted");
  });
});

describe("digestEntry names the reason the alert column names", () => {
  it("takes the worst comparison from the reading, not from the assessment", () => {
    // `alertReading` owns which comparison speaks for a flagged project, and
    // the health page's alert column is written from that choice. Two
    // statements of it is how a digest and a page come to name different
    // reasons for one engagement.
    for (const id of [FIXTURE_IDS.raised, FIXTURE_IDS.worsened]) {
      const line = entry(id);
      expect(line?.reason).toBe(alertReading(fixtureRow(id))?.reason);
    }
  });

  it("names no reason where this week's figures could not be read", () => {
    expect(entry(FIXTURE_IDS.unreadable)?.reason).toBeNull();
  });
});
