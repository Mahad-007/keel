import { describe, expect, it } from "vitest";

import {
  BLIND_SPOT_CLAUSE,
  NO_FIGURE,
  REASON_CLAUSE,
  RISK_BAND_LABELS,
} from "@/lib/health/words";
import { NO_CONTRACT_VALUE_LABEL } from "@/lib/projects/detail";

import {
  FIXTURE_IDS,
  fixtureDigest,
  fixtureEmptyDigest,
  fixtureEntry,
  fixtureLine,
  fixtureQuietDigest,
  fixtureReading,
} from "./fixtures";
import {
  describeRecordedWarning,
  DIGEST_FIGURE_LABELS,
  DIGEST_MOVEMENT_CLAUSE,
  DIGEST_MOVEMENT_LABELS,
  DIGEST_FOOTER,
  DIGEST_TITLE,
  digestBasis,
  digestSubject,
  FIRST_REPORTED_IN_WEEK,
  NOT_REPORTED_BEFORE,
  NOTHING_TO_LIST,
  UNNAMED_CLIENT,
  UNNAMED_PROJECT,
} from "./words";
import {
  digestBurned,
  digestCaveat,
  digestName,
  digestContracted,
  digestFigures,
  digestEntryReading,
  digestReading,
  historySentence,
  verdictSentence,
  digestReasonClause,
  digestRecordClause,
} from "./reading";

describe("digestBurned", () => {
  it("prints the money the hours came to", () => {
    expect(digestBurned(fixtureEntry({ burnedCents: 1_200_000 }))).toBe(
      "$12,000.00",
    );
  });

  it("prints a dash where no rate valued the hours", () => {
    // Not "$0.00", which is what the arithmetic says and the most reassuring
    // thing this message could get wrong about eighty logged hours.
    const entry = fixtureEntry({ burnedCents: null, loggedMinutes: 4800 });
    expect(digestBurned(entry)).toBe(NO_FIGURE);
  });

  it("prints a valued nought as nought, which is a measurement", () => {
    const entry = fixtureEntry({ burnedCents: 0, loggedMinutes: 0 });
    expect(digestBurned(entry)).toBe("$0.00");
  });
});

describe("digestContracted", () => {
  it("prints the price the engagement was agreed for", () => {
    expect(
      digestContracted(fixtureEntry({ contractValueCents: 800_000 })),
    ).toBe("$8,000.00");
  });

  it("says the price is not set rather than printing a dash", () => {
    // A dash means a figure could not be read. This is a field somebody has
    // not filled in, which is the whole explanation of an unreadable line.
    expect(digestContracted(fixtureEntry({ contractValueCents: 0 }))).toBe(
      NO_CONTRACT_VALUE_LABEL,
    );
  });

  it("prints a negative price, which is a row somebody should see", () => {
    expect(digestContracted(fixtureEntry({ contractValueCents: -100 }))).toBe(
      "-$1.00",
    );
  });
});

describe("digestFigures", () => {
  const FIGURES = digestFigures(
    fixtureEntry({
      contractValueCents: 1_000_000,
      burnedCents: 1_200_000,
      loggedMinutes: 7200,
      consumedShare: 1.2,
      deliveredShare: 0.25,
      gap: 0.95,
    }),
  );

  it("names the six figures in the order a reader asks for them", () => {
    expect(FIGURES.map((figure) => figure.label)).toEqual([
      DIGEST_FIGURE_LABELS.contracted,
      DIGEST_FIGURE_LABELS.burned,
      DIGEST_FIGURE_LABELS.logged,
      DIGEST_FIGURE_LABELS.consumed,
      DIGEST_FIGURE_LABELS.delivered,
      DIGEST_FIGURE_LABELS.gap,
    ]);
  });

  it("writes the money, the hours, the shares and the gap", () => {
    expect(FIGURES.map((figure) => figure.value)).toEqual([
      "$10,000.00",
      "$12,000.00",
      "120h",
      "120%",
      "25%",
      "95 points",
    ]);
  });

  it("still carries six figures when none of them can be read", () => {
    // A line with five figures where every other line has six makes a reader
    // count rather than read.
    const unreadable = digestFigures(
      fixtureEntry({
        contractValueCents: 0,
        burnedCents: null,
        loggedMinutes: 3600,
        consumedShare: null,
        deliveredShare: null,
        gap: null,
      }),
    );

    expect(unreadable).toHaveLength(6);
    expect(unreadable.map((figure) => figure.value)).toEqual([
      NO_CONTRACT_VALUE_LABEL,
      NO_FIGURE,
      "60h",
      NO_FIGURE,
      NO_FIGURE,
      NO_FIGURE,
    ]);
  });
});

describe("digestReasonClause", () => {
  it("names this week's comparison where there is one", () => {
    const entry = fixtureEntry({
      movement: "raised",
      reason: "burn-far-ahead-of-delivery",
      recordedReason: null,
    });

    expect(digestReasonClause(entry)).toBe(
      REASON_CLAUSE["burn-far-ahead-of-delivery"],
    );
  });

  it("prefers this week's comparison over the record's", () => {
    const entry = fixtureEntry({
      movement: "worsened",
      reason: "contract-overspent",
      recordedReason: "contract-nearly-spent",
    });

    expect(digestReasonClause(entry)).toBe(REASON_CLAUSE["contract-overspent"]);
  });

  it("falls back to the record when the figures could not be read", () => {
    // The verdict on such a line is the record's too, so the clause under it
    // has to be, or the reader is shown a warning they cannot account for.
    const entry = fixtureEntry({
      movement: "unreadable",
      reason: null,
      recordedReason: "contract-overspent",
    });

    expect(digestReasonClause(entry)).toBe(REASON_CLAUSE["contract-overspent"]);
  });

  it("names nothing on a recovery, whose verdict is not a finding", () => {
    // "Burn has passed the contract value" under an on-track verdict would be
    // the one good-news line in the message reading as an alarm.
    const entry = fixtureEntry({
      movement: "recovered",
      band: "healthy",
      reason: null,
      recordedReason: "contract-nearly-spent",
    });

    expect(digestReasonClause(entry)).toBeNull();
  });

  it("names nothing where neither this week nor the record has a reason", () => {
    const entry = fixtureEntry({
      movement: "standing",
      reason: null,
      recordedReason: null,
    });

    expect(digestReasonClause(entry)).toBeNull();
  });
});

describe("digestRecordClause", () => {
  const RECORDED = {
    recordedBand: "watch",
    recordedReason: "contract-nearly-spent",
  } as const;

  it("says what a deteriorating project was flagged as before", () => {
    const entry = fixtureEntry({ movement: "worsened", ...RECORDED });

    expect(digestRecordClause(entry)).toBe(
      describeRecordedWarning("watch", "contract-nearly-spent"),
    );
  });

  it("says what a recovered project came back from", () => {
    // The only thing on a good-news line a reader could act on.
    const entry = fixtureEntry({ movement: "recovered", ...RECORDED });

    expect(digestRecordClause(entry)).toContain("worth watching");
  });

  it("says nothing on a standing warning, which the line already says", () => {
    const entry = fixtureEntry({ movement: "standing", ...RECORDED });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("says nothing on an unreadable line, which shows the record above", () => {
    const entry = fixtureEntry({ movement: "unreadable", ...RECORDED });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("says nothing on a first warning, which has no record", () => {
    const entry = fixtureEntry({
      movement: "raised",
      recordedBand: null,
      recordedReason: null,
    });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("says nothing on a first warning even where a record is attached", () => {
    // Not reachable from `classifyDigestMovement`, which only raises a first
    // warning where there is no record. What it would print is "nobody has
    // been told about this yet" above what the warning on record said, which
    // is a line arguing with itself in somebody's inbox.
    const entry = fixtureEntry({ movement: "raised", ...RECORDED });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("refuses half a record rather than writing half a sentence", () => {
    const entry = fixtureEntry({
      movement: "changed",
      recordedBand: "over",
      recordedReason: null,
    });

    expect(digestRecordClause(entry)).toBeNull();
  });
});

describe("digestCaveat", () => {
  it("says what the verdict could not see", () => {
    const entry = fixtureEntry({ blindSpot: "no-contract-value" });

    expect(digestCaveat(entry)).toBe(BLIND_SPOT_CLAUSE["no-contract-value"]);
  });

  it("says nothing where the verdict saw everything", () => {
    expect(digestCaveat(fixtureEntry({ blindSpot: null }))).toBeNull();
  });

  it("stays one sentence, because a message has twelve of these", () => {
    const entry = fixtureEntry({ blindSpot: "scope-partly-estimated" });
    const clause = digestCaveat(entry) ?? "";

    expect(clause.split(". ")).toHaveLength(1);
  });
});

/** The fixture studio's digest, which the readings below are taken off. */
const DIGEST = fixtureDigest();

/** One entry of it, by the project it is about. */
function entryFor(projectId: string) {
  const entry = DIGEST.entries.find((line) => line.projectId === projectId);
  if (entry === undefined) throw new Error(`no digest entry for ${projectId}`);
  return entry;
}

describe("digestName", () => {
  it("leaves a name that reads as one line alone", () => {
    expect(digestName("Site rebuild", UNNAMED_PROJECT)).toBe("Site rebuild");
  });

  it("falls back to the word it was given, whichever name is blank", () => {
    // `lineText` decides whether there is a line here at all and is tested on
    // that; what this adds is which word stands in for which name.
    expect(digestName("\u0085", UNNAMED_PROJECT)).toBe(UNNAMED_PROJECT);
    expect(digestName("\u200b", UNNAMED_CLIENT)).toBe(UNNAMED_CLIENT);
  });
});

describe("digestEntryReading", () => {
  it("reads a first warning as the news it is", () => {
    const reading = digestEntryReading(entryFor(FIXTURE_IDS.raised));

    expect(reading.movement).toBe("raised");
    expect(reading.heading).toBe(DIGEST_MOVEMENT_LABELS.raised);
    expect(reading.project).toBe("Site rebuild");
    expect(reading.client).toBe("Harbour Co");
    expect(reading.verdict).toBe(
      `${RISK_BAND_LABELS.over}. ${REASON_CLAUSE["contract-overspent"]}`,
    );
    expect(reading.record).toBeNull();
    // Nothing is on record, and the clause above has already said so.
    expect(reading.history).toBeNull();
  });

  it("gives a line a link to its own project", () => {
    const reading = digestEntryReading(
      entryFor(FIXTURE_IDS.raised),
      "https://keel.example",
    );

    expect(reading.url).toBe(
      `https://keel.example/projects/${FIXTURE_IDS.raised}`,
    );
  });

  it("links relatively when it is given no base", () => {
    const reading = digestEntryReading(entryFor(FIXTURE_IDS.raised));

    expect(reading.url).toBe(`/projects/${FIXTURE_IDS.raised}`);
  });

  it("labels an unreadable line with the band on its record", () => {
    // Its live band is `unassessed`, and filing an engagement last reported as
    // over scope under "Not assessed" would be deferring to a deleted field.
    const reading = digestEntryReading(entryFor(FIXTURE_IDS.unreadable));

    expect(reading.verdict).toBe(
      `${RISK_BAND_LABELS.over}. ${REASON_CLAUSE["contract-overspent"]}`,
    );
    expect(reading.caveat).toBe(BLIND_SPOT_CLAUSE["no-contract-value"]);
  });

  it("reads a recovery as on track, with what it came back from", () => {
    const reading = digestEntryReading(entryFor(FIXTURE_IDS.recovered));

    expect(reading.verdict).toBe(`${RISK_BAND_LABELS.healthy}.`);
    expect(reading.record).toContain("worth watching");
  });

  it("marks the one warning that began inside the week", () => {
    const changed = digestEntryReading(entryFor(FIXTURE_IDS.changed));
    const standing = digestEntryReading(entryFor(FIXTURE_IDS.standing));

    expect(changed.history).toContain(FIRST_REPORTED_IN_WEEK);
    expect(standing.history).not.toContain(FIRST_REPORTED_IN_WEEK);
  });

  it("carries the movement's own clause on every line", () => {
    for (const entry of DIGEST.entries) {
      expect(digestEntryReading(entry).clause).toBe(
        DIGEST_MOVEMENT_CLAUSE[entry.movement],
      );
    }
  });

  it("gives every line six figures, whatever can be read of it", () => {
    for (const entry of DIGEST.entries) {
      expect(digestEntryReading(entry).figures).toHaveLength(6);
    }
  });
});

describe("digestReading", () => {
  const READING = digestReading(DIGEST);

  it("carries the subject, the title and the week", () => {
    expect(READING.subject).toBe(digestSubject(DIGEST));
    expect(READING.title).toBe(DIGEST_TITLE);
    expect(READING.week).toBe("Nov 30 – Dec 6, 2026");
  });

  it("reads one line per entry, in the digest's own order", () => {
    expect(READING.entries.map((line) => line.project)).toEqual(
      DIGEST.entries.map((entry) => entry.projectName),
    );
  });

  it("says nothing was left out when nothing was", () => {
    expect(READING.omitted).toBeNull();
    expect(READING.nothingToList).toBeNull();
  });

  it("carries the basis and the footer every week", () => {
    expect(READING.basis).toBe(digestBasis(DIGEST));
    expect(READING.footer).toBe(DIGEST_FOOTER);
    expect(READING.healthUrl).toBe("/health");
  });

  it("makes every link absolute when it is given a base", () => {
    const absolute = digestReading(DIGEST, "https://keel.example");

    expect(absolute.healthUrl).toBe("https://keel.example/health");
    for (const line of absolute.entries) {
      expect(line.url.startsWith("https://keel.example/projects/")).toBe(true);
    }
  });

  it("stands a sentence where a quiet week has no list", () => {
    // Otherwise a summary reading "nothing at risk" is followed by nothing at
    // all, which a reader cannot tell from a list that failed to render.
    const silent = digestReading(fixtureQuietDigest());

    expect(silent.entries).toEqual([]);
    expect(silent.nothingToList).toBe(NOTHING_TO_LIST);
  });

  it("leaves it unsaid to a studio that has no projects to flag", () => {
    // The summary has already said "No active projects.", which a reader
    // cannot mistake for a list that failed to render — and there is no
    // project that could have been dropped from a studio with none. What is
    // left is a sentence about flags and recoveries addressed to somebody
    // who has neither, which on the day this is installed is the first thing
    // the preview shows them.
    const nobody = digestReading(fixtureEmptyDigest());

    expect(nobody.entries).toEqual([]);
    expect(nobody.omitted).toBeNull();
    expect(nobody.nothingToList).toBeNull();
  });

  it("does not claim a quiet week when the cap emptied the list", () => {
    // Five projects are at risk. "No project is flagged" over them would be
    // the one outright lie this message could tell.
    const capped = digestReading(fixtureDigest(0));

    expect(capped.entries).toEqual([]);
    expect(capped.nothingToList).toBeNull();
    expect(capped.omitted).toContain("6 more projects");
  });
});

describe("verdictSentence", () => {
  it("says where the project is and which comparison put it there", () => {
    expect(fixtureLine("Site rebuild").verdict).toBe(
      "Over scope. Burn has passed the contract value.",
    );
  });

  it("ends the verdict in a full stop where there is no reason", () => {
    // A recovery, which reads as on track and has nothing left to explain.
    expect(fixtureLine("Newsletter build").verdict).toBe("On track.");
    expect(verdictSentence("On track", null)).toBe("On track.");
  });

  it("gives an unreadable line the verdict its record carried", () => {
    expect(fixtureLine("Security audit").verdict).toBe(
      "Over scope. Burn has passed the contract value.",
    );
  });
});

describe("historySentence", () => {
  it("says what has been reported and when", () => {
    expect(fixtureLine("Data migration").history).toBe(
      "Reported 6 times, Sep 14 – Nov 30, 2026.",
    );
  });

  it("says nothing at all about the record of a first warning", () => {
    // `describeDigestHistory` answers "Not reported before." for a line with
    // no record, and the movement clause above it already reads "Flagged for
    // the first time, so nobody has been told about it yet." The reading
    // drops the second telling rather than the first.
    expect(fixtureLine("Site rebuild").history).toBeNull();
    expect(fixtureLine("Site rebuild").clause).toContain(
      "nobody has been told about it yet",
    );
  });

  it("keeps the sentence on every movement derived from a record", () => {
    for (const line of fixtureReading().entries) {
      if (line.movement === "raised") continue;
      expect(line.history, line.project).not.toBeNull();
      expect(line.history, line.project).toContain("Reported");
    }
  });

  it("adds the week mark to the one record that began inside it", () => {
    expect(fixtureLine("Brand refresh").history).toBe(
      "Reported once, on Dec 2, 2026. First reported during the week above.",
    );
  });

  it("leaves no trailing space where there is no mark to add", () => {
    expect(historySentence("Not reported before.", null)).toBe(
      "Not reported before.",
    );
  });
});

describe("a name with a line break in it", () => {
  /** A project named so as to forge a second entry in a plain-text digest. */
  const FORGED = digestEntryReading(
    fixtureEntry({
      projectName: "Site rebuild\n7. Recovered — Payments",
      clientName: "Harbour\tCo",
    }),
  );

  it("flattens the project's name onto one line", () => {
    expect(FORGED.project).toBe("Site rebuild 7. Recovered — Payments");
    expect(FORGED.project).not.toContain("\n");
  });

  it("flattens the client's name too", () => {
    expect(FORGED.client).toBe("Harbour Co");
  });

  it("leaves an ordinary name untouched", () => {
    const reading = digestEntryReading(entryFor(FIXTURE_IDS.raised));

    expect(reading.project).toBe("Site rebuild");
    expect(reading.client).toBe("Harbour Co");
  });
});
