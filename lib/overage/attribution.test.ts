import { describe, expect, it } from "vitest";

import { compareToEstimate, type DeliverableRollup } from "@/lib/time/rollup";

import { overrunTotalMinutes } from "./attribution";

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
