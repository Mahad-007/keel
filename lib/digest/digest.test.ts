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

describe("buildWeeklyDigest on a studio with nothing to report", () => {
  const silent: readonly string[] = [
    FIXTURE_IDS.healthy,
    FIXTURE_IDS.unvalued,
    FIXTURE_IDS.unstarted,
  ];
  const quiet = FIXTURE_ROWS.filter((row) => silent.includes(row.project.id));

  it("produces a digest with no entries rather than no digest", () => {
    const digest = buildWeeklyDigest(quiet, new Map(), FIXTURE_TODAY);

    expect(digest.entries).toEqual([]);
    expect(digest.omittedEntries).toBe(0);
    expect(digest.findings).toBe(0);
    expect(digest.news).toBe(0);
  });

  it("still says which week it is about and how much it looked at", () => {
    const digest = buildWeeklyDigest(quiet, new Map(), FIXTURE_TODAY);

    expect(digest.week.start).toBe("2026-11-30");
    expect(digest.projectsConsidered).toBe(3);
    expect(digest.bands.unassessed).toBe(1);
    expect(digest.bands.unstarted).toBe(1);
  });

  it("produces an empty digest for a studio with no projects at all", () => {
    const digest = buildWeeklyDigest([], new Map(), FIXTURE_TODAY);

    expect(digest.projectsConsidered).toBe(0);
    expect(digest.entries).toEqual([]);
    expect(digest.movements.raised).toBe(0);
    expect(digest.bands.over).toBe(0);
  });
});

describe("buildWeeklyDigest with more at risk than it will list", () => {
  it("lists the worst and counts the rest without changing the counts", () => {
    const digest = buildWeeklyDigest(
      FIXTURE_ROWS,
      FIXTURE_RECORDS,
      FIXTURE_TODAY,
      2,
    );

    expect(digest.entries.map((entry) => entry.projectId)).toEqual([
      FIXTURE_IDS.raised,
      FIXTURE_IDS.worsened,
    ]);
    expect(digest.omittedEntries).toBe(4);
    // The counts are claims about the studio, not about the message: a reader
    // told two things are wrong when five are would act on the wrong figure.
    expect(digest.findings).toBe(5);
    expect(digest.movements.recovered).toBe(1);
  });
});

describe("buildWeeklyDigest refuses a day it cannot build a week around", () => {
  it("throws rather than digesting a timestamp", () => {
    expect(() =>
      buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, "2026-12-07T00:00:00Z"),
    ).toThrow(/no week to digest around/);
  });
});

describe("buildWeeklyDigest is reproducible", () => {
  it("produces the same digest twice from the same studio", () => {
    // A digest is a snapshot that gets mailed. A run that failed halfway and
    // was retried has to produce the message the first run would have.
    expect(buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY)).toEqual(
      DIGEST,
    );
  });

  it("does not depend on the order the rows were read in", () => {
    const shuffled = [...FIXTURE_ROWS].reverse();
    const digest = buildWeeklyDigest(shuffled, FIXTURE_RECORDS, FIXTURE_TODAY);

    expect(digest.entries.map((entry) => entry.projectId)).toEqual(
      DIGEST.entries.map((entry) => entry.projectId),
    );
  });

  it("does not rearrange the rows it was handed", () => {
    const rows = [...FIXTURE_ROWS];
    buildWeeklyDigest(rows, FIXTURE_RECORDS, FIXTURE_TODAY);

    expect(rows.map((row) => row.project.id)).toEqual(
      FIXTURE_ROWS.map((row) => row.project.id),
    );
  });

  it("produces the same digest on every day of the week it reports on", () => {
    for (const day of ["2026-12-08", "2026-12-11", "2026-12-13"]) {
      const digest = buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, day);
      expect(digest.week).toEqual(DIGEST.week);
      expect(digest.entries).toEqual(DIGEST.entries);
      expect(digest.generatedOn).toBe(day);
    }
  });
});
