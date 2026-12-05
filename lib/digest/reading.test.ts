import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";
import { NO_CONTRACT_VALUE_LABEL } from "@/lib/projects/detail";

import { fixtureEntry } from "./fixtures";
import { DIGEST_FIGURE_LABELS } from "./words";
import {
  digestBurned,
  digestContracted,
  digestFigures,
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
    expect(
      digestContracted(fixtureEntry({ contractValueCents: -100 })),
    ).toBe("-$1.00");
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
