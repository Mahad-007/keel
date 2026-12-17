import { describe, expect, it } from "vitest";

import type { OverageLine } from "./lines";
import { consumedOverage } from "./rank";

/** A ranked line, with the figures a test cares about overridable. */
function over(fields: Partial<OverageLine> = {}): OverageLine {
  return {
    deliverableId: "dlv_a",
    title: "Homepage build",
    delivered: false,
    estimatedMinutes: 240,
    loggedMinutes: 900,
    overrunMinutes: 660,
    overrunCents: 165_000,
    share: 0.5,
    ...fields,
  };
}

describe("consumedOverage", () => {
  it("keeps a line that ran past its estimate", () => {
    expect(consumedOverage(over())).toBe(true);
  });

  it("keeps a line that is over by a single minute", () => {
    expect(consumedOverage(over({ overrunMinutes: 1 }))).toBe(true);
  });

  it("drops a line sitting exactly on its estimate", () => {
    expect(consumedOverage(over({ overrunMinutes: 0 }))).toBe(false);
  });

  it("drops an unsized line, which has no overrun to rank", () => {
    expect(
      consumedOverage(
        over({ estimatedMinutes: 0, overrunMinutes: 0, overrunCents: 0 }),
      ),
    ).toBe(false);
  });
});
