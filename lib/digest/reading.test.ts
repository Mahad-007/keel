import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";
import { NO_CONTRACT_VALUE_LABEL } from "@/lib/projects/detail";

import { fixtureEntry } from "./fixtures";
import { digestBurned, digestContracted } from "./reading";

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
