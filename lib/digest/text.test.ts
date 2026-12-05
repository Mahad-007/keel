import { describe, expect, it } from "vitest";

import type { DigestFigure } from "./reading";
import { figuresLine, figuresLines, FIGURES_PER_LINE } from "./text";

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
