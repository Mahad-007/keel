import { describe, expect, it } from "vitest";

import { compareToEstimate, type DeliverableRollup } from "@/lib/time/rollup";

import {
  absorbedTotalMinutes,
  overrunTotalMinutes,
  unsizedTotalMinutes,
} from "./attribution";

/**
 * A rolled-up line with its comparison derived from its two minute figures,
 * so no fixture can hold a variance `rollUpProject` would never produce.
 */
function rolled(fields: Partial<DeliverableRollup> = {}): DeliverableRollup {
  const loggedMinutes = fields.loggedMinutes ?? 900;
  const estimatedMinutes = fields.estimatedMinutes ?? 240;
  return {
    deliverableId: "dlv_a",
    title: "Homepage build",
    delivered: false,
    entryCount: 3,
    loggedMinutes,
    billableMinutes: loggedMinutes,
    ...compareToEstimate(loggedMinutes, estimatedMinutes),
    ...fields,
  };
}

describe("overrunTotalMinutes", () => {
  it("adds up what every line went over by", () => {
    expect(
      overrunTotalMinutes([
        rolled({ loggedMinutes: 900, estimatedMinutes: 240 }),
        rolled({ loggedMinutes: 300, estimatedMinutes: 240 }),
      ]),
    ).toBe(720);
  });

  it("does not let a line that came in under pay for one that went over", () => {
    expect(
      overrunTotalMinutes([
        rolled({ loggedMinutes: 480, estimatedMinutes: 240 }),
        rolled({ loggedMinutes: 60, estimatedMinutes: 300 }),
      ]),
    ).toBe(240);
  });

  it("leaves out the hours against a line nobody sized", () => {
    expect(
      overrunTotalMinutes([rolled({ loggedMinutes: 900, estimatedMinutes: 0 })]),
    ).toBe(0);
  });

  it("is nothing when every line is inside its estimate", () => {
    expect(
      overrunTotalMinutes([rolled({ loggedMinutes: 60, estimatedMinutes: 240 })]),
    ).toBe(0);
  });

  it("is nothing for a project with no scope list", () => {
    expect(overrunTotalMinutes([])).toBe(0);
  });
});

describe("absorbedTotalMinutes", () => {
  it("adds up the estimate the lines under it did not need", () => {
    expect(
      absorbedTotalMinutes([
        rolled({ loggedMinutes: 60, estimatedMinutes: 240 }),
        rolled({ loggedMinutes: 120, estimatedMinutes: 300 }),
      ]),
    ).toBe(360);
  });

  it("leaves out the lines that went over", () => {
    expect(
      absorbedTotalMinutes([
        rolled({ loggedMinutes: 900, estimatedMinutes: 240 }),
        rolled({ loggedMinutes: 60, estimatedMinutes: 240 }),
      ]),
    ).toBe(180);
  });

  it("counts a line nobody has started as its whole estimate unspent", () => {
    expect(
      absorbedTotalMinutes([rolled({ loggedMinutes: 0, estimatedMinutes: 240 })]),
    ).toBe(240);
  });

  it("leaves out an unsized line, which has no estimate to have saved", () => {
    expect(
      absorbedTotalMinutes([rolled({ loggedMinutes: 0, estimatedMinutes: 0 })]),
    ).toBe(0);
  });

  it("is nothing for a project with no scope list", () => {
    expect(absorbedTotalMinutes([])).toBe(0);
  });
});

describe("unsizedTotalMinutes", () => {
  it("adds up the hours against every line nobody sized", () => {
    expect(
      unsizedTotalMinutes([
        rolled({ loggedMinutes: 900, estimatedMinutes: 0 }),
        rolled({ loggedMinutes: 300, estimatedMinutes: 0 }),
      ]),
    ).toBe(1_200);
  });

  it("leaves out every line that has an estimate", () => {
    expect(
      unsizedTotalMinutes([
        rolled({ loggedMinutes: 900, estimatedMinutes: 240 }),
        rolled({ loggedMinutes: 300, estimatedMinutes: 0 }),
      ]),
    ).toBe(300);
  });

  it("is nothing when the unsized lines have no time on them", () => {
    expect(
      unsizedTotalMinutes([rolled({ loggedMinutes: 0, estimatedMinutes: 0 })]),
    ).toBe(0);
  });

  it("is nothing for a project with no scope list", () => {
    expect(unsizedTotalMinutes([])).toBe(0);
  });
});
