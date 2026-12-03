import { describe, expect, it } from "vitest";

import { portfolioRow, type HealthProject } from "@/lib/health/row";
import type { ScopeLine } from "@/lib/scope";
import { NO_THRESHOLD_OVERRIDES } from "@/lib/thresholds/resolve";
import type { LoggedTotals } from "@/lib/time/rollup";

import { ALERT_OUTCOMES } from "./outcome";
import type { StandingAlert } from "./standing";
import {
  countByOutcome,
  countWarnings,
  hasAlertsToRecord,
  sweepAlerts,
} from "./sweep";

/** A $10,000 engagement billing at $100 an hour, judged at the defaults. */
function project(id: string, name: string): HealthProject {
  return {
    id,
    name,
    clientId: "cli_1",
    clientName: "Harbour Co",
    clientArchivedAt: null,
    contractValueCents: 1_000_000,
    rateCents: 10_000,
    clientDefaultRateCents: 0,
    ...NO_THRESHOLD_OVERRIDES,
    clientThresholds: NO_THRESHOLD_OVERRIDES,
  };
}

/** `hours` hours logged, every minute of it chargeable. */
function logged(hours: number): LoggedTotals {
  return {
    entryCount: 1,
    loggedMinutes: hours * 60,
    billableMinutes: hours * 60,
  };
}

/** A scope list of `total` equal lines, `done` of them delivered. */
function scope(total: number, done: number): ScopeLine[] {
  return Array.from({ length: total }, (_unused, index) => ({
    estimatedMinutes: 600,
    status: index < done ? ("done" as const) : ("pending" as const),
  }));
}

/** An over-scope project: $8,000 burned against a quarter delivered. */
const OVER_ROW = portfolioRow(
  project("prj_over", "Site rebuild"),
  logged(80),
  scope(4, 1),
);

/** A project tracking its delivery, so not flagged at all. */
const HEALTHY_ROW = portfolioRow(
  project("prj_fine", "Brochure"),
  logged(30),
  scope(4, 1),
);

/** The warning the over-scope row above produces, recorded a week ago. */
const OVER_RECORD: StandingAlert = {
  band: "over",
  reason: "burn-far-ahead-of-delivery",
  firstWarnedOn: "2026-11-25",
  lastWarnedOn: "2026-11-25",
  warnedCount: 1,
};

describe("sweepAlerts", () => {
  it("decides nothing for an empty portfolio", () => {
    expect(sweepAlerts([], new Map(), "2026-12-02")).toEqual([]);
  });

  it("raises a first warning for a project with no record", () => {
    const [swept] = sweepAlerts([OVER_ROW], new Map(), "2026-12-02");

    expect(swept.projectId).toBe("prj_over");
    expect(swept.decision.outcome).toBe("raise");
  });

  it("suppresses a project whose warning is already on record", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);

    expect(sweepAlerts([OVER_ROW], records, "2026-12-02")[0].decision.outcome)
      .toBe("suppress");
  });

  it("repeats a warning once the fortnight is up", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);

    expect(sweepAlerts([OVER_ROW], records, "2026-12-09")[0].decision.outcome)
      .toBe("remind");
  });

  it("says nothing about a project tracking its delivery", () => {
    expect(sweepAlerts([HEALTHY_ROW], new Map(), "2026-12-02")[0].decision
      .outcome).toBe("none");
  });

  it("withdraws the record of a project that has recovered", () => {
    const records = new Map([["prj_fine", OVER_RECORD]]);

    expect(sweepAlerts([HEALTHY_ROW], records, "2026-12-02")[0].decision
      .outcome).toBe("withdraw");
  });

  it("holds the record of a project whose price was taken off it", () => {
    // The same engagement as `OVER_ROW` with no contract value, so its burn
    // cannot be read. Nothing improved, so the record has to stand: a
    // withdrawal here would read as a recovery and silence the next genuine
    // warning about it.
    const unreadable = portfolioRow(
      { ...project("prj_over", "Site rebuild"), contractValueCents: 0 },
      logged(80),
      scope(4, 1),
    );
    const records = new Map([["prj_over", OVER_RECORD]]);

    expect(unreadable.band).toBe("unassessed");
    expect(sweepAlerts([unreadable], records, "2026-12-02")[0].decision.outcome)
      .toBe("hold");
  });

  it("keeps the order the portfolio handed the rows over in", () => {
    const swept = sweepAlerts([OVER_ROW, HEALTHY_ROW], new Map(), "2026-12-02");

    expect(swept.map((one) => one.projectId)).toEqual([
      "prj_over",
      "prj_fine",
    ]);
  });

  it("matches each project to its own record and not its neighbour's", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);
    const swept = sweepAlerts([OVER_ROW, HEALTHY_ROW], records, "2026-12-02");

    expect(swept[0].decision.outcome).toBe("suppress");
    expect(swept[1].decision.outcome).toBe("none");
  });

  it("ignores a record against a project that is not in the rows", () => {
    const records = new Map([["prj_closed", OVER_RECORD]]);
    const swept = sweepAlerts([HEALTHY_ROW], records, "2026-12-02");

    expect(swept).toHaveLength(1);
    expect(swept[0].decision.outcome).toBe("none");
  });

  it("applies the interval it is given to every row", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);
    const swept = sweepAlerts([OVER_ROW], records, "2026-11-28", {
      remindAfterDays: 3,
    });

    expect(swept[0].decision.outcome).toBe("remind");
  });

  it("carries the record the decision was made against", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);
    const [swept] = sweepAlerts([OVER_ROW], records, "2026-12-02");

    expect(swept.decision.record).toEqual(OVER_RECORD);
    expect(swept.decision.daysSince).toBe(7);
  });
});

describe("countByOutcome", () => {
  it("counts every outcome at nought for an empty sweep", () => {
    const counts = countByOutcome([]);

    expect(Object.keys(counts).sort()).toEqual([...ALERT_OUTCOMES].sort());
    expect(Object.values(counts).every((count) => count === 0)).toBe(true);
  });

  it("counts each project under the outcome it reached", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);
    const counts = countByOutcome(
      sweepAlerts([OVER_ROW, HEALTHY_ROW], records, "2026-12-02"),
    );

    expect(counts.suppress).toBe(1);
    expect(counts.none).toBe(1);
    expect(counts.raise).toBe(0);
  });
});

describe("countWarnings", () => {
  it("counts nothing for an empty sweep", () => {
    expect(countWarnings([])).toBe(0);
  });

  it("counts a first warning", () => {
    expect(countWarnings(sweepAlerts([OVER_ROW], new Map(), "2026-12-02"))).toBe(
      1,
    );
  });

  it("counts a flagged project with nothing new to say as no warning", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);

    expect(countWarnings(sweepAlerts([OVER_ROW], records, "2026-12-02"))).toBe(
      0,
    );
  });

  it("counts a recovery as no warning", () => {
    const records = new Map([["prj_fine", OVER_RECORD]]);

    expect(
      countWarnings(sweepAlerts([HEALTHY_ROW], records, "2026-12-02")),
    ).toBe(0);
  });

  it("counts a repeat once the fortnight is up", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);

    expect(countWarnings(sweepAlerts([OVER_ROW], records, "2026-12-09"))).toBe(
      1,
    );
  });
});

describe("hasAlertsToRecord", () => {
  it("has nothing to record for an empty sweep", () => {
    expect(hasAlertsToRecord([])).toBe(false);
  });

  it("has a first warning to record", () => {
    expect(hasAlertsToRecord(sweepAlerts([OVER_ROW], new Map(), "2026-12-02")))
      .toBe(true);
  });

  it("has nothing to record when every flag is already on file", () => {
    const records = new Map([["prj_over", OVER_RECORD]]);

    expect(
      hasAlertsToRecord(
        sweepAlerts([OVER_ROW, HEALTHY_ROW], records, "2026-12-02"),
      ),
    ).toBe(false);
  });

  it("has a record to take down after a recovery", () => {
    const records = new Map([["prj_fine", OVER_RECORD]]);

    expect(
      hasAlertsToRecord(sweepAlerts([HEALTHY_ROW], records, "2026-12-02")),
    ).toBe(true);
  });

  it("has nothing to record for a studio with nothing flagged", () => {
    expect(
      hasAlertsToRecord(sweepAlerts([HEALTHY_ROW], new Map(), "2026-12-02")),
    ).toBe(false);
  });
});
