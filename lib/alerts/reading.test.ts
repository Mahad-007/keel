import { describe, expect, it } from "vitest";

import { portfolioRow, type HealthProject } from "@/lib/health/row";
import type { ScopeLine } from "@/lib/scope";
import { NO_THRESHOLD_OVERRIDES } from "@/lib/thresholds/resolve";
import type { LoggedTotals } from "@/lib/time/rollup";

import { alertReading, todaysReading, UNREADABLE } from "./reading";

/**
 * A $10,000 engagement billing at $100 an hour, with nothing configured — so
 * every verdict below is reached at the app's own thresholds. The same project
 * `lib/health/row.test.ts` uses, because the readings here are readings of
 * that file's rows.
 */
const PROJECT: HealthProject = {
  id: "prj_1",
  name: "Site rebuild",
  clientId: "cli_1",
  clientName: "Harbour Co",
  clientArchivedAt: null,
  contractValueCents: 1_000_000,
  rateCents: 10_000,
  clientDefaultRateCents: 0,
  ...NO_THRESHOLD_OVERRIDES,
  clientThresholds: NO_THRESHOLD_OVERRIDES,
};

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

describe("alertReading", () => {
  it("reads an over-scope project as a warning at its worst reason", () => {
    const row = portfolioRow(PROJECT, logged(80), scope(4, 1));

    expect(alertReading(row)).toEqual({
      band: "over",
      reason: "burn-far-ahead-of-delivery",
    });
  });

  it("reads a watched project as a warning at the watch band", () => {
    const row = portfolioRow(PROJECT, logged(85), scope(4, 3));

    expect(alertReading(row)?.band).toBe("watch");
  });

  it("warns about nothing on a project tracking its delivery", () => {
    const row = portfolioRow(PROJECT, logged(30), scope(4, 1));

    expect(alertReading(row)).toBeNull();
  });

  it("warns about nothing on an engagement that has not started", () => {
    const row = portfolioRow(
      { ...PROJECT, contractValueCents: 0, rateCents: 0 },
      { entryCount: 0, loggedMinutes: 0, billableMinutes: 0 },
      [],
    );

    expect(row.band).toBe("unstarted");
    expect(alertReading(row)).toBeNull();
  });

  it("warns about nothing on a project whose burn cannot be read", () => {
    const row = portfolioRow(
      { ...PROJECT, contractValueCents: 0 },
      logged(40),
      scope(4, 1),
    );

    expect(row.band).toBe("unassessed");
    expect(alertReading(row)).toBeNull();
  });

  it("takes only the worst reason when two comparisons flagged it", () => {
    const row = portfolioRow(PROJECT, logged(120), scope(4, 1));

    expect(row.assessment.reasons.length).toBeGreaterThan(1);
    expect(alertReading(row)?.reason).toBe(row.assessment.reasons[0]);
  });

  it("reads a flagged row with no reasons as a warning without one", () => {
    const row = portfolioRow(PROJECT, logged(80), scope(4, 1));

    expect(
      alertReading({ ...row, assessment: { ...row.assessment, reasons: [] } }),
    ).toEqual({ band: "over", reason: null });
  });
});

describe("todaysReading", () => {
  it("reads a flagged project as the warning it would give", () => {
    const row = portfolioRow(PROJECT, logged(80), scope(4, 1));

    expect(todaysReading(row)).toEqual(alertReading(row));
  });

  it("reads a project tracking its delivery as nothing to warn about", () => {
    const row = portfolioRow(PROJECT, logged(30), scope(4, 1));

    expect(todaysReading(row)).toBeNull();
  });

  it("refuses to read a project whose burn cannot be read", () => {
    // The case the whole distinction exists for. Nothing about this
    // engagement improved — the price was taken off it — so a null here
    // would have the record on it taken down as a recovery.
    const row = portfolioRow(
      { ...PROJECT, contractValueCents: 0 },
      logged(40),
      scope(4, 1),
    );

    expect(row.band).toBe("unassessed");
    expect(todaysReading(row)).toBe(UNREADABLE);
  });

  it("refuses to read an engagement that has not started", () => {
    const row = portfolioRow(
      { ...PROJECT, contractValueCents: 0, rateCents: 0 },
      { entryCount: 0, loggedMinutes: 0, billableMinutes: 0 },
      [],
    );

    expect(row.band).toBe("unstarted");
    expect(todaysReading(row)).toBe(UNREADABLE);
  });

  it("never reads a row with no verdict as nothing to warn about", () => {
    // `alertReading` answers null for both bands with no verdict, which is
    // the answer this function exists to refuse. Pinned as a property rather
    // than per band, so a sixth band cannot arrive on the quiet side.
    for (const row of [
      portfolioRow({ ...PROJECT, contractValueCents: 0 }, logged(40), scope(4, 1)),
      portfolioRow(
        { ...PROJECT, contractValueCents: 0, rateCents: 0 },
        { entryCount: 0, loggedMinutes: 0, billableMinutes: 0 },
        [],
      ),
    ]) {
      expect(alertReading(row)).toBeNull();
      expect(todaysReading(row)).not.toBeNull();
    }
  });
});
