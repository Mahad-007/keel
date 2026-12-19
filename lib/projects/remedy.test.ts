import { describe, expect, it } from "vitest";

import type { Remedies } from "@/lib/remedy/remedies";

import { describeRemedyLead, reachableRemedyCount } from "./remedy";

/** A set of answers with every lever reachable, overridable one at a time. */
function remedies(fields: Partial<Remedies> = {}): Remedies {
  return {
    health: "watch",
    price: { contractedCents: 2_000_001, additionalCents: 1_000_001 },
    rate: { rateCents: 7_999, reductionCents: 7_001 },
    scope: { deliveredMinutes: 540, additionalMinutes: 240 },
    ...fields,
  };
}

/** The pair a lever with no answer comes back as. */
const NO_PRICE = { contractedCents: null, additionalCents: null };
const NO_RATE = { rateCents: null, reductionCents: null };
const NO_SCOPE = { deliveredMinutes: null, additionalMinutes: null };

describe("reachableRemedyCount", () => {
  it("counts all three when every lever has an answer", () => {
    expect(reachableRemedyCount(remedies())).toBe(3);
  });

  it("drops a lever with no target", () => {
    expect(reachableRemedyCount(remedies({ scope: NO_SCOPE }))).toBe(2);
  });

  it("counts nothing when no lever applies", () => {
    expect(
      reachableRemedyCount(
        remedies({ price: NO_PRICE, rate: NO_RATE, scope: NO_SCOPE }),
      ),
    ).toBe(0);
  });

  it("counts a target of nothing an hour, which is a grim answer not an absence", () => {
    expect(
      reachableRemedyCount(
        remedies({ rate: { rateCents: 0, reductionCents: 15_000 } }),
      ),
    ).toBe(1 + 2);
  });
});

describe("describeRemedyLead", () => {
  it("offers any of the three when all three would do it", () => {
    expect(describeRemedyLead(remedies())).toContain("Any one of these three");
  });

  it("says two when one lever has nothing to offer", () => {
    expect(describeRemedyLead(remedies({ scope: NO_SCOPE }))).toContain(
      "Two of these three",
    );
  });

  it("says one when only one lever is left", () => {
    expect(
      describeRemedyLead(remedies({ scope: NO_SCOPE, rate: NO_RATE })),
    ).toContain("One of these three");
  });

  it("says plainly that nothing would do it when nothing would", () => {
    const lead = describeRemedyLead(
      remedies({ price: NO_PRICE, rate: NO_RATE, scope: NO_SCOPE }),
    );
    expect(lead).toContain("Nothing below would bring this project back");
    expect(lead).not.toContain("alternatives");
  });

  it("says the figures are alternatives rather than a plan", () => {
    expect(describeRemedyLead(remedies())).toContain("alternatives rather than");
  });

  it("says each figure is the least that would do it", () => {
    expect(describeRemedyLead(remedies())).toContain("the least that would do");
  });
});
