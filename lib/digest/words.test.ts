import { describe, expect, it } from "vitest";

import {
  NO_ACTIVE_PROJECTS,
  REASON_CLAUSE,
  RISK_BAND_PHRASES,
} from "@/lib/health/words";

import { buildWeeklyDigest } from "./digest";
import {
  FIXTURE_IDS,
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
  fixtureEmptyDigest,
  fixtureEntry,
  fixtureQuietDigest,
} from "./fixtures";
import { DIGEST_MOVEMENTS } from "./movement";
import {
  DIGEST_MOVEMENT_CLAUSE,
  DIGEST_MOVEMENT_LABELS,
  DIGEST_MOVEMENT_PHRASES,
  describeDigest,
  describeDigestHistory,
  describeRecordedWarning,
  describeOmitted,
  NOT_REPORTED_BEFORE,
  NOTHING_AT_RISK,
  NOTHING_NEW,
  digestBasis,
  digestMovementClause,
  digestMovementLabel,
  digestSubject,
} from "./words";

/** The digest the fixture studio produces, which the prose is read off. */
const FIXTURE_DIGEST = buildWeeklyDigest(
  FIXTURE_ROWS,
  FIXTURE_RECORDS,
  FIXTURE_TODAY,
);

describe("DIGEST_MOVEMENT_LABELS", () => {
  it("names every movement and nothing else", () => {
    expect(Object.keys(DIGEST_MOVEMENT_LABELS).sort()).toEqual(
      [...DIGEST_MOVEMENTS].sort(),
    );
  });

  it("gives each movement a different name", () => {
    const labels = Object.values(DIGEST_MOVEMENT_LABELS);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("reads from the reader's side rather than the record's", () => {
    expect(digestMovementLabel("raised")).toBe("Newly flagged");
    expect(digestMovementLabel("standing")).toBe("Already reported");
  });

  it("keeps a recovery from reading like a finding", () => {
    expect(digestMovementLabel("recovered")).toBe("Recovered");
  });
});

describe("DIGEST_MOVEMENT_CLAUSE", () => {
  it("has a clause for every movement", () => {
    expect(Object.keys(DIGEST_MOVEMENT_CLAUSE).sort()).toEqual(
      [...DIGEST_MOVEMENTS].sort(),
    );
  });

  it("says something different about each one", () => {
    const clauses = Object.values(DIGEST_MOVEMENT_CLAUSE);
    expect(new Set(clauses).size).toBe(clauses.length);
  });

  it("writes every clause as a sentence", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      const clause = digestMovementClause(movement);
      expect(clause).toMatch(/^[A-Z]/);
      expect(clause.endsWith(".")).toBe(true);
    }
  });

  it("quotes no figures, which the renderer prints beside it", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(digestMovementClause(movement)).not.toMatch(/\d|%|\$/);
    }
  });

  it("says why an unreadable week is not a recovery", () => {
    expect(digestMovementClause("unreadable")).toContain("could not be read");
    expect(digestMovementClause("recovered")).toContain("No longer flagged");
  });
});

describe("DIGEST_MOVEMENT_PHRASES", () => {
  it("has a phrase for every movement", () => {
    expect(Object.keys(DIGEST_MOVEMENT_PHRASES).sort()).toEqual(
      [...DIGEST_MOVEMENTS].sort(),
    );
  });

  it("reads as a predicate rather than as a heading", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(DIGEST_MOVEMENT_PHRASES[movement]).toMatch(/^[a-z]/);
    }
  });

  it("says something different about each movement", () => {
    const phrases = Object.values(DIGEST_MOVEMENT_PHRASES);
    expect(new Set(phrases).size).toBe(phrases.length);
  });

  it("ends no phrase, because each one sits inside a sentence", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(DIGEST_MOVEMENT_PHRASES[movement].endsWith(".")).toBe(false);
    }
  });
});

describe("digestSubject", () => {
  it("names the app and the week it reports on", () => {
    expect(digestSubject(FIXTURE_DIGEST)).toBe(
      "Keel weekly digest · Nov 30 – Dec 6, 2026",
    );
  });

  it("says the month once where the week sits inside one", () => {
    const digest = buildWeeklyDigest([], new Map(), "2026-11-30");
    expect(digestSubject(digest)).toBe(
      "Keel weekly digest · Nov 23 – 29, 2026",
    );
  });

  it("carries no figure, so the subject reads the same every week", () => {
    const quiet = buildWeeklyDigest([], new Map(), FIXTURE_TODAY);
    expect(digestSubject(quiet)).toBe(digestSubject(FIXTURE_DIGEST));
  });
});

describe("describeDigest", () => {
  it("sums up the fixture studio in one line", () => {
    expect(describeDigest(FIXTURE_DIGEST)).toBe(
      "9 active projects: 5 at risk, 1 newly flagged, 1 worse than reported, " +
        "1 changed since reported, 1 no longer readable, 1 recovered.",
    );
  });

  it("says a studio with nothing wrong has nothing at risk", () => {
    const rows = FIXTURE_ROWS.filter(
      (row) => row.project.id === FIXTURE_IDS.healthy,
    );
    expect(describeDigest(buildWeeklyDigest(rows, new Map(), FIXTURE_TODAY))).toBe(
      `1 active project: ${NOTHING_AT_RISK}.`,
    );
  });

  it("says a studio with no projects at all in the portfolio's words", () => {
    const digest = buildWeeklyDigest([], new Map(), FIXTURE_TODAY);
    expect(describeDigest(digest)).toBe(NO_ACTIVE_PROJECTS);
  });

  it("says nothing new where every finding was already reported", () => {
    const rows = FIXTURE_ROWS.filter(
      (row) => row.project.id === FIXTURE_IDS.standing,
    );
    const records = new Map([
      [FIXTURE_IDS.standing, FIXTURE_RECORDS.get(FIXTURE_IDS.standing)!],
    ]);
    expect(describeDigest(buildWeeklyDigest(rows, records, FIXTURE_TODAY))).toBe(
      `1 active project: 1 at risk, ${NOTHING_NEW}.`,
    );
  });

  it("does not count the warnings already reported, which are the remainder", () => {
    expect(describeDigest(FIXTURE_DIGEST)).not.toContain("already reported");
  });

  it("puts the recoveries last, so the bad news is read first", () => {
    const line = describeDigest(FIXTURE_DIGEST);
    expect(line.indexOf("recovered")).toBeGreaterThan(line.indexOf("at risk"));
    expect(line.endsWith("1 recovered.")).toBe(true);
  });

  it("reports a recovery in a week with nothing else wrong", () => {
    const rows = FIXTURE_ROWS.filter(
      (row) => row.project.id === FIXTURE_IDS.recovered,
    );
    const records = new Map([
      [FIXTURE_IDS.recovered, FIXTURE_RECORDS.get(FIXTURE_IDS.recovered)!],
    ]);
    expect(describeDigest(buildWeeklyDigest(rows, records, FIXTURE_TODAY))).toBe(
      `1 active project: ${NOTHING_AT_RISK}, 1 recovered.`,
    );
  });
});

describe("describeOmitted", () => {
  it("says nothing where the digest listed everything", () => {
    expect(FIXTURE_DIGEST.omittedEntries).toBe(0);
    expect(describeOmitted(FIXTURE_DIGEST)).toBeNull();
  });

  it("counts what was left out and says where to find it", () => {
    const capped = buildWeeklyDigest(
      FIXTURE_ROWS,
      FIXTURE_RECORDS,
      FIXTURE_TODAY,
      2,
    );
    expect(describeOmitted(capped)).toBe(
      "4 more projects are not listed here. The health page ranks them all.",
    );
  });

  it("reads as one project where only one was left out", () => {
    const capped = buildWeeklyDigest(
      FIXTURE_ROWS,
      FIXTURE_RECORDS,
      FIXTURE_TODAY,
      5,
    );
    expect(describeOmitted(capped)).toBe(
      "1 more project is not listed here. The health page ranks them all.",
    );
  });
});

describe("digestBasis", () => {
  it("dates the figures to the day the digest was generated", () => {
    expect(digestBasis(FIXTURE_DIGEST)).toContain("as of Dec 7, 2026");
  });

  it("says the week is the period the changes are measured over", () => {
    expect(digestBasis(FIXTURE_DIGEST)).toContain(
      "not the end of the week above",
    );
    expect(digestBasis(FIXTURE_DIGEST)).toContain("changes are measured over");
  });

  it("says nothing to a studio with no figures to caveat", () => {
    // The same judgement `describeDigest` makes about its counts: a message
    // whose whole body is "No active projects." has nothing for small print
    // about when the figures were taken to be about.
    expect(digestBasis(fixtureEmptyDigest())).toBeNull();
  });

  it("still caveats a quiet week, whose summary carries a count", () => {
    // "1 active projects: nothing at risk" is a figure read on a particular
    // morning, and the next Monday it can differ without anything having
    // gone wrong — which is exactly what the sentence is for.
    expect(digestBasis(fixtureQuietDigest())).toContain("as of Dec 7, 2026");
  });

  it("moves with the day rather than with the week", () => {
    const later = buildWeeklyDigest(
      FIXTURE_ROWS,
      FIXTURE_RECORDS,
      "2026-12-11",
    );
    expect(later.week).toEqual(FIXTURE_DIGEST.week);
    expect(digestBasis(later)).toContain("as of Dec 11, 2026");
  });
});

describe("describeDigest wording", () => {
  it("calls every movement what the phrases call it", () => {
    // Including the recoveries, which are pushed on the end of the sentence
    // separately. A literal there would have let Day 042 reword the phrase and
    // leave the opening line calling one movement two things.
    const line = describeDigest(FIXTURE_DIGEST);
    for (const movement of DIGEST_MOVEMENTS) {
      if (movement === "standing") continue;
      expect(line).toContain(`1 ${DIGEST_MOVEMENT_PHRASES[movement]}`);
    }
  });
});

describe("describeDigestHistory", () => {
  it("says nothing is on record where nothing is", () => {
    expect(describeDigestHistory(fixtureEntry({ reportedCount: 0 }))).toBe(
      NOT_REPORTED_BEFORE,
    );
  });

  it("gives the day of a single warning rather than a span of one", () => {
    const entry = fixtureEntry({
      reportedCount: 1,
      firstReportedOn: "2026-12-02",
      lastReportedOn: "2026-12-02",
    });

    expect(describeDigestHistory(entry)).toBe("Reported once, on Dec 2, 2026.");
  });

  it("counts the warnings and spans the days they were given over", () => {
    const entry = fixtureEntry({
      reportedCount: 6,
      firstReportedOn: "2026-09-14",
      lastReportedOn: "2026-11-30",
    });

    expect(describeDigestHistory(entry)).toBe(
      "Reported 6 times, Sep 14 – Nov 30, 2026.",
    );
  });

  it("says a repeatedly warned project's one day once", () => {
    const entry = fixtureEntry({
      reportedCount: 3,
      firstReportedOn: "2026-10-12",
      lastReportedOn: "2026-10-12",
    });

    expect(describeDigestHistory(entry)).toBe(
      "Reported 3 times, Oct 12, 2026.",
    );
  });

  it("keeps the count when there are no days to span", () => {
    const entry = fixtureEntry({
      reportedCount: 3,
      firstReportedOn: null,
      lastReportedOn: null,
    });

    expect(describeDigestHistory(entry)).toBe("Reported 3 times.");
  });

  it("keeps a single warning's count when its day is missing", () => {
    const entry = fixtureEntry({
      reportedCount: 1,
      firstReportedOn: null,
      lastReportedOn: null,
    });

    expect(describeDigestHistory(entry)).toBe("Reported once.");
  });

  it("never denies a record it has a count for", () => {
    for (const reportedCount of [1, 2, 9]) {
      for (const days of [
        { firstReportedOn: null, lastReportedOn: "2026-10-12" },
        { firstReportedOn: "2026-10-12", lastReportedOn: null },
        { firstReportedOn: null, lastReportedOn: null },
      ]) {
        const line = describeDigestHistory(
          fixtureEntry({ reportedCount, ...days }),
        );

        expect(line).not.toBe(NOT_REPORTED_BEFORE);
        expect(line).toContain("Reported");
      }
    }
  });
});

describe("describeRecordedWarning", () => {
  it("names the band and the comparison the record carried", () => {
    expect(describeRecordedWarning("watch", "contract-nearly-spent")).toBe(
      "The warning on record was worth watching: The contract is nearly spent.",
    );
  });

  it("uses the health page's own words for both halves", () => {
    const sentence = describeRecordedWarning("over", "contract-overspent");

    expect(sentence).toContain(RISK_BAND_PHRASES.over);
    expect(sentence).toContain(REASON_CLAUSE["contract-overspent"]);
  });

  it("is in the past tense, so it cannot be read as this week", () => {
    expect(describeRecordedWarning("over", "burn-ahead-of-delivery")).toContain(
      "was",
    );
  });
});
