import { describe, expect, it } from "vitest";

import type { StandingAlert } from "@/lib/alerts/standing";
import type { PortfolioRow } from "@/lib/health/row";

import { digestEntry, firstReportedInWeek } from "./entry";
import {
  FIXTURE_IDS,
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_WEEK,
} from "./fixtures";

function row(id: string): PortfolioRow {
  const found = FIXTURE_ROWS.find((one) => one.project.id === id);
  if (found === undefined) throw new Error(`no fixture row for ${id}`);
  return found;
}

/** The entry for one fixture project, against whatever record it has. */
function entry(id: string) {
  return digestEntry(row(id), FIXTURE_RECORDS.get(id) ?? null, FIXTURE_WEEK);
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
    const unvalued = row(FIXTURE_IDS.unvalued);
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
      row(FIXTURE_IDS.unstarted),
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
