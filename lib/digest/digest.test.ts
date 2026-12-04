import { describe, expect, it } from "vitest";

import { buildWeeklyDigest, digestEntries } from "./digest";
import {
  FIXTURE_IDS,
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
} from "./fixtures";

/** The digest the fixture studio produces, which every test here reads. */
const DIGEST = buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY);

describe("buildWeeklyDigest period", () => {
  it("reports on the week before the day it was generated", () => {
    expect(DIGEST.generatedOn).toBe(FIXTURE_TODAY);
    expect(DIGEST.week.start).toBe("2026-11-30");
    expect(DIGEST.week.end).toBe("2026-12-06");
  });

  it("counts every active project it was handed", () => {
    expect(DIGEST.projectsConsidered).toBe(9);
  });

  it("reports the shape of the studio by band", () => {
    expect(DIGEST.bands).toEqual({
      over: 3,
      watch: 1,
      unassessed: 2,
      healthy: 2,
      unstarted: 1,
    });
  });
});

describe("buildWeeklyDigest entries", () => {
  it("lists only the projects with something to say about them", () => {
    expect(DIGEST.entries.map((entry) => entry.projectId)).toEqual([
      FIXTURE_IDS.raised,
      FIXTURE_IDS.worsened,
      FIXTURE_IDS.standing,
      FIXTURE_IDS.unreadable,
      FIXTURE_IDS.changed,
      FIXTURE_IDS.recovered,
    ]);
  });

  it("gives each of them the movement the studio's records imply", () => {
    expect(DIGEST.entries.map((entry) => entry.movement)).toEqual([
      "raised",
      "worsened",
      "standing",
      "unreadable",
      "changed",
      "recovered",
    ]);
  });

  it("leads with the first warning, not with the biggest overspend", () => {
    // `prj_standing` has consumed more of its contract than `prj_raised`, and
    // it has been reported six times since September. The surprise goes first.
    const [first] = DIGEST.entries;
    expect(first.projectId).toBe(FIXTURE_IDS.raised);
    expect(first.consumedShare).toBeLessThan(1.25);
  });

  it("keeps an unreadable record among the projects over scope", () => {
    const positions = DIGEST.entries.map((entry) => entry.projectId);
    expect(positions.indexOf(FIXTURE_IDS.unreadable)).toBeLessThan(
      positions.indexOf(FIXTURE_IDS.changed),
    );
  });

  it("ends with the good news", () => {
    const last = DIGEST.entries[DIGEST.entries.length - 1];
    expect(last.projectId).toBe(FIXTURE_IDS.recovered);
    expect(last.movement).toBe("recovered");
  });

  it("leaves out the healthy, the unvalued and the unbegun", () => {
    const listed = DIGEST.entries.map((entry) => entry.projectId);
    expect(listed).not.toContain(FIXTURE_IDS.healthy);
    expect(listed).not.toContain(FIXTURE_IDS.unvalued);
    expect(listed).not.toContain(FIXTURE_IDS.unstarted);
  });

  it("leaves out the record against a project that is no longer active", () => {
    const listed = DIGEST.entries.map((entry) => entry.projectId);
    expect(FIXTURE_RECORDS.has(FIXTURE_IDS.closed)).toBe(true);
    expect(listed).not.toContain(FIXTURE_IDS.closed);
  });

  it("lists every entry where there are fewer than the cap", () => {
    expect(DIGEST.omittedEntries).toBe(0);
    expect(DIGEST.entries).toHaveLength(
      digestEntries(FIXTURE_ROWS, FIXTURE_RECORDS, DIGEST.week).length,
    );
  });
});

describe("buildWeeklyDigest counts", () => {
  it("counts one of each movement in this studio", () => {
    expect(DIGEST.movements).toEqual({
      raised: 1,
      worsened: 1,
      changed: 1,
      standing: 1,
      unreadable: 1,
      recovered: 1,
    });
  });

  it("counts five findings, leaving the recovery out", () => {
    expect(DIGEST.findings).toBe(5);
  });

  it("counts five pieces of news, leaving the standing warning out", () => {
    expect(DIGEST.news).toBe(5);
  });

  it("counts the one warning first given inside the week", () => {
    expect(DIGEST.firstReportedInWeek).toBe(1);
  });
});
