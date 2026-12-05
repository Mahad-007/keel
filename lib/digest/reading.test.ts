import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";

import { fixtureEntry } from "./fixtures";
import { digestBurned } from "./reading";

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
