import { describe, expect, it } from "vitest";

import type { RiskBand } from "@/lib/health/band";
import type { CreepReason } from "@/lib/scope-creep";

import { weekdayName } from "@/lib/time/week";

import {
  fixtureEmptyDigest,
  fixtureQuietDigest,
  fixtureRow,
  FIXTURE_IDS,
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
  FIXTURE_WEEK,
} from "./fixtures";

/**
 * The fixtures are only worth testing against if they are what they say they
 * are. Every test after this one asserts about a digest; this one asserts
 * about the studio the digest is built from, so a figure mistyped here fails
 * where it was mistyped rather than as four confusing failures downstream.
 */

function bandOf(id: string): RiskBand {
  return fixtureRow(id).band;
}

function worstReasonOf(id: string): CreepReason | undefined {
  return fixtureRow(id).assessment.reasons[0];
}

describe("the fixture studio", () => {
  it("holds one row per project and no duplicates", () => {
    const ids = FIXTURE_ROWS.map((one) => one.project.id);
    expect(ids).toHaveLength(9);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("bands each project the way its comment claims", () => {
    expect(bandOf(FIXTURE_IDS.raised)).toBe("over");
    expect(bandOf(FIXTURE_IDS.worsened)).toBe("over");
    expect(bandOf(FIXTURE_IDS.changed)).toBe("watch");
    expect(bandOf(FIXTURE_IDS.standing)).toBe("over");
    expect(bandOf(FIXTURE_IDS.unreadable)).toBe("unassessed");
    expect(bandOf(FIXTURE_IDS.recovered)).toBe("healthy");
    expect(bandOf(FIXTURE_IDS.healthy)).toBe("healthy");
    expect(bandOf(FIXTURE_IDS.unvalued)).toBe("unassessed");
    expect(bandOf(FIXTURE_IDS.unstarted)).toBe("unstarted");
  });

  it("reaches those verdicts for the reasons the comments give", () => {
    expect(worstReasonOf(FIXTURE_IDS.raised)).toBe("contract-overspent");
    expect(fixtureRow(FIXTURE_IDS.raised).assessment.reasons).toContain(
      "burn-far-ahead-of-delivery",
    );
    expect(worstReasonOf(FIXTURE_IDS.worsened)).toBe("contract-overspent");
    expect(fixtureRow(FIXTURE_IDS.worsened).assessment.reasons).toContain(
      "burn-ahead-of-delivery",
    );
    expect(worstReasonOf(FIXTURE_IDS.changed)).toBe("contract-nearly-spent");
    expect(fixtureRow(FIXTURE_IDS.changed).assessment.reasons).toHaveLength(1);
    expect(worstReasonOf(FIXTURE_IDS.standing)).toBe("contract-overspent");
    expect(fixtureRow(FIXTURE_IDS.standing).assessment.reasons).toHaveLength(1);
    expect(worstReasonOf(FIXTURE_IDS.recovered)).toBeUndefined();
  });

  it("values the consumed shares as the hours and the contracts say", () => {
    expect(fixtureRow(FIXTURE_IDS.raised).assessment.consumedShare).toBeCloseTo(
      1.2,
    );
    expect(
      fixtureRow(FIXTURE_IDS.worsened).assessment.consumedShare,
    ).toBeCloseTo(1.05);
    expect(
      fixtureRow(FIXTURE_IDS.changed).assessment.consumedShare,
    ).toBeCloseTo(0.8);
    expect(
      fixtureRow(FIXTURE_IDS.standing).assessment.consumedShare,
    ).toBeCloseTo(1.25);
    expect(
      fixtureRow(FIXTURE_IDS.unreadable).assessment.consumedShare,
    ).toBeNull();
    expect(
      fixtureRow(FIXTURE_IDS.unvalued).assessment.consumedShare,
    ).toBeNull();
  });

  it("leaves the finished project with no gap to read", () => {
    const finished = fixtureRow(FIXTURE_IDS.standing).assessment;
    expect(finished.deliveredShare).toBe(1);
    expect(finished.gap).toBeNull();
  });

  it("keeps a record against a project that is not in the rows", () => {
    expect(FIXTURE_RECORDS.has(FIXTURE_IDS.closed)).toBe(true);
    expect(
      FIXTURE_ROWS.some((one) => one.project.id === FIXTURE_IDS.closed),
    ).toBe(false);
  });

  it("holds no record for the three projects that have never been warned about", () => {
    expect(FIXTURE_RECORDS.has(FIXTURE_IDS.raised)).toBe(false);
    expect(FIXTURE_RECORDS.has(FIXTURE_IDS.healthy)).toBe(false);
    expect(FIXTURE_RECORDS.has(FIXTURE_IDS.unvalued)).toBe(false);
    expect(FIXTURE_RECORDS.has(FIXTURE_IDS.unstarted)).toBe(false);
  });

  it("is generated on a Monday, reporting on the week before it", () => {
    expect(weekdayName(FIXTURE_TODAY)).toBe("Mon");
    expect(FIXTURE_WEEK.start).toBe("2026-11-30");
    expect(FIXTURE_WEEK.end).toBe("2026-12-06");
  });
});

describe("the two empty studios", () => {
  it("tells a quiet week apart from a studio with no projects", () => {
    // The distinction the two fixtures exist for. Both produce no entries,
    // and only one of them has anything the digest could have reported.
    const quiet = fixtureQuietDigest();
    const empty = fixtureEmptyDigest();

    expect(quiet.entries).toHaveLength(0);
    expect(empty.entries).toHaveLength(0);
    expect(quiet.projectsConsidered).toBe(1);
    expect(empty.projectsConsidered).toBe(0);
  });

  it("builds the quiet week out of the row nothing is wrong with", () => {
    expect(fixtureQuietDigest().findings).toBe(0);
    expect(fixtureQuietDigest().movements.recovered).toBe(0);
    expect(fixtureRow(FIXTURE_IDS.healthy).assessment.health).toBe("healthy");
  });
});
