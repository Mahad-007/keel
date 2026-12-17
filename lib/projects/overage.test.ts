import { describe, expect, it } from "vitest";

import type { OverageLine } from "@/lib/overage/lines";
import { UNRATED, type EffectiveRate } from "@/lib/rates";

import { BURN_NOT_VALUED_LABEL } from "./burn-summary";
import {
  describeOverageShare,
  describeOverBy,
  describeOverrunCost,
  describeOverrunWorking,
  describeStanding,
  overageRow,
  WHOLE_OVERRUN_LABEL,
} from "./overage";

/** A rate set on the project itself, which is the common case in these tests. */
const AT_150: EffectiveRate = { cents: 15_000, source: "project" };

/** A ranked line, with the figures a test cares about overridable. */
function ranked(fields: Partial<OverageLine> = {}): OverageLine {
  return {
    deliverableId: "dlv_build",
    title: "Homepage build",
    delivered: false,
    estimatedMinutes: 240,
    loggedMinutes: 900,
    overrunMinutes: 660,
    overrunCents: 165_000,
    share: 0.625,
    ...fields,
  };
}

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

describe("describeOverageShare", () => {
  it("reads a share as a rounded percentage", () => {
    expect(describeOverageShare(0.625)).toBe("63%");
  });

  it("names the whole of it rather than printing 100%", () => {
    expect(describeOverageShare(1)).toBe(WHOLE_OVERRUN_LABEL);
  });

  it("does not round a small contribution away to nothing", () => {
    expect(describeOverageShare(0.004)).toBe("less than 1%");
  });

  it("stops short of calling a near-total share the whole of it", () => {
    expect(describeOverageShare(0.999)).toBe("more than 99%");
  });

  it("leaves the cell empty where there is no overrun to share out", () => {
    expect(describeOverageShare(null)).toBeNull();
  });
});

describe("describeOverrunWorking", () => {
  it("shows the estimate and the logged total the overrun came from", () => {
    expect(
      describeOverrunWorking({ estimatedMinutes: 300, loggedMinutes: 780 }),
    ).toBe("5h · 13h");
  });

  it("calls an unsized line what the scope list calls it", () => {
    expect(
      describeOverrunWorking({ estimatedMinutes: 0, loggedMinutes: 780 }),
    ).toBe("Not estimated · 13h");
  });

  it("calls a line with nothing logged what the rollup calls it", () => {
    expect(
      describeOverrunWorking({ estimatedMinutes: 300, loggedMinutes: 0 }),
    ).toBe("5h · None yet");
  });
});

describe("describeStanding", () => {
  it("warns that an open line's overrun is not final", () => {
    expect(describeStanding(false)).toBe("Still open, so this can grow");
  });

  it("adds nothing to a line that has been handed over", () => {
    expect(describeStanding(true)).toBeNull();
  });
});

describe("overageRow", () => {
  it("names the line and shows the working behind its overrun", () => {
    expect(overageRow(ranked(), AT_150)).toMatchObject({
      deliverableId: "dlv_build",
      title: "Homepage build",
      working: "4h · 15h",
    });
  });

  it("fills the three figure cells from the line and the rate", () => {
    expect(overageRow(ranked(), AT_150)).toMatchObject({
      over: "11h",
      cost: "$1,650.00",
      share: "63%",
    });
  });

  it("marks a line that is still open", () => {
    expect(overageRow(ranked(), AT_150).standing).toBe(
      "Still open, so this can grow",
    );
  });

  it("adds no standing note to a delivered line", () => {
    expect(overageRow(ranked({ delivered: true }), AT_150).standing).toBeNull();
  });

  it("says the overrun could not be priced on an unrated project", () => {
    expect(overageRow(ranked({ overrunCents: 0 }), UNRATED).cost).toBe(
      BURN_NOT_VALUED_LABEL,
    );
  });

  it("names a line that is the whole overrun as such", () => {
    expect(overageRow(ranked({ share: 1 }), AT_150).share).toBe(
      WHOLE_OVERRUN_LABEL,
    );
  });
});
