import { describe, expect, it } from "vitest";

import { buildWeeklyDigest } from "./digest";
import {
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
} from "./fixtures";
import {
  digestReading,
  type DigestEntryReading,
  type DigestFigure,
} from "./reading";
import {
  entryHeading,
  figuresLine,
  figuresLines,
  FIGURES_PER_LINE,
  historyLine,
  verdictLine,
} from "./text";

/** The fixture studio's digest, read, which the lines below are taken off. */
const READING = digestReading(
  buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY),
);

/** One read line of it, by the project it is about. */
function lineFor(projectName: string): DigestEntryReading {
  const line = READING.entries.find((entry) => entry.project === projectName);
  if (line === undefined) throw new Error(`no digest line for ${projectName}`);
  return line;
}

/** Six figures, as one entry's reading produces them. */
const FIGURES: readonly DigestFigure[] = [
  { label: "Contracted", value: "$10,000.00" },
  { label: "Burned", value: "$12,000.00" },
  { label: "Logged", value: "120h" },
  { label: "Consumed", value: "120%" },
  { label: "Delivered", value: "25%" },
  { label: "Gap", value: "95 points" },
];

describe("figuresLine", () => {
  it("puts every label beside its own value", () => {
    // Three bare numbers would be three figures nobody can identify, and the
    // one that matters is the second.
    expect(figuresLine(FIGURES.slice(0, 3))).toBe(
      "Contracted $10,000.00 · Burned $12,000.00 · Logged 120h",
    );
  });

  it("writes one figure without a separator", () => {
    expect(figuresLine(FIGURES.slice(0, 1))).toBe("Contracted $10,000.00");
  });

  it("writes nothing for no figures", () => {
    expect(figuresLine([])).toBe("");
  });
});

describe("figuresLines", () => {
  it("breaks six figures over two lines, on the seam between them", () => {
    expect(figuresLines(FIGURES)).toEqual([
      "Contracted $10,000.00 · Burned $12,000.00 · Logged 120h",
      "Consumed 120% · Delivered 25% · Gap 95 points",
    ]);
  });

  it("keeps every line inside the width a plain-text mail wraps at", () => {
    for (const line of figuresLines(FIGURES)) {
      expect(line.length).toBeLessThan(78);
    }
  });

  it("puts no more than three on a line", () => {
    const seven = [...FIGURES, { label: "Left", value: "-$2,000.00" }];

    expect(figuresLines(seven)).toHaveLength(3);
    expect(FIGURES_PER_LINE).toBe(3);
  });

  it("writes no lines for no figures", () => {
    expect(figuresLines([])).toEqual([]);
  });
});

describe("entryHeading", () => {
  it("numbers the line and leads with what has happened to it", () => {
    expect(entryHeading(lineFor("Site rebuild"), 1)).toBe(
      "1. Newly flagged — Site rebuild · Harbour Co",
    );
  });

  it("numbers from whatever position it is given", () => {
    expect(entryHeading(lineFor("Data migration"), 12).startsWith("12. ")).toBe(
      true,
    );
  });
});

describe("verdictLine", () => {
  it("says where the project is and which comparison put it there", () => {
    expect(verdictLine(lineFor("Site rebuild"))).toBe(
      "Over scope. Burn has passed the contract value.",
    );
  });

  it("ends the verdict in a full stop where there is no reason", () => {
    // A recovery, which reads as on track and has nothing left to explain.
    expect(verdictLine(lineFor("Newsletter build"))).toBe("On track.");
  });

  it("gives an unreadable line the verdict its record carried", () => {
    expect(verdictLine(lineFor("Security audit"))).toBe(
      "Over scope. Burn has passed the contract value.",
    );
  });
});

describe("historyLine", () => {
  it("says what has been reported and when", () => {
    expect(historyLine(lineFor("Data migration"))).toBe(
      "Reported 6 times, Sep 14 – Nov 30, 2026.",
    );
  });

  it("says nothing is on record for a first warning", () => {
    expect(historyLine(lineFor("Site rebuild"))).toBe("Not reported before.");
  });

  it("adds the week mark to the one record that began inside it", () => {
    expect(historyLine(lineFor("Brand refresh"))).toBe(
      "Reported once, on Dec 2, 2026. First reported during the week above.",
    );
  });
});
