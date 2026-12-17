import { describe, expect, it } from "vitest";

import { UNRATED, type EffectiveRate } from "@/lib/rates";

import { BURN_NOT_VALUED_LABEL } from "./burn-summary";
import { describeOverBy, describeOverrunCost } from "./overage";

/** A rate set on the project itself, which is the common case in these tests. */
const AT_150: EffectiveRate = { cents: 15_000, source: "project" };

describe("describeOverBy", () => {
  it("reads an overrun as an exact duration", () => {
    expect(describeOverBy(660)).toBe("11h");
  });

  it("does not repeat the word the column heading already carries", () => {
    expect(describeOverBy(90)).not.toContain("over");
  });

  it("keeps the odd minutes a reader would check against the estimate", () => {
    expect(describeOverBy(95)).toBe("1h 35m");
  });
});

describe("describeOverrunCost", () => {
  it("prices the overrun at the project's rate", () => {
    expect(describeOverrunCost(165_000, AT_150)).toBe("$1,650.00");
  });

  it("says there is no rate rather than printing nothing owed", () => {
    expect(describeOverrunCost(0, UNRATED)).toBe(BURN_NOT_VALUED_LABEL);
  });

  it("prints an amount of nought where the rate really is nought", () => {
    expect(describeOverrunCost(0, { cents: 0, source: "project" })).toBe(
      "$0.00",
    );
  });

  it("prints what a client's default rate makes of it", () => {
    expect(describeOverrunCost(400_000, { cents: 20_000, source: "client" })).toBe(
      "$4,000.00",
    );
  });
});
