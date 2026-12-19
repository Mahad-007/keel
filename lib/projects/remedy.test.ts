import { describe, expect, it } from "vitest";

import type { Remedies } from "@/lib/remedy/remedies";
import type { RemedySubject } from "@/lib/remedy/subject";

import {
  describePriceRemedy,
  describeRateRemedy,
  describeRemedyLead,
  NO_REMEDY_VALUE,
  priceRemedyFigure,
  rateRemedyFigure,
  reachableRemedyCount,
  describeScopeRemedy,
  remedyFigures,
  REMEDY_IS_AGAINST_LOGGED_HOURS,
  scopeRemedyFigure,
} from "./remedy";

/** A 20-hour list with five hours signed off. */
const HALF_SIZED = {
  deliveredMinutes: 300,
  totalMinutes: 1_200,
  unestimatedUndeliveredCount: 0,
};

/** A rate set on the project itself, $150 an hour. */
const AT_150 = { cents: 15_000, source: "project" } as const;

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

/**
 * The subject the figures are read from: $10,000 agreed, 100 hours at $150/hr
 * burned against it, a quarter of a 20-hour list signed off.
 */
function subject(fields: {
  readings?: Partial<RemedySubject["readings"]>;
  progress?: Partial<RemedySubject["progress"]>;
} = {}): RemedySubject {
  return {
    readings: {
      consumedShare: 1.5,
      deliveredShare: 0.25,
      lineCount: 4,
      unestimatedCount: 0,
      unestimatedDeliveredCount: 0,
      negativeEstimateCount: 0,
      burnValued: true,
      scopeDelivered: false,
      ...fields.readings,
    },
    thresholds: {
      nearlySpentShare: 0.8,
      aheadOfDeliveryGap: 0.25,
      farAheadOfDeliveryGap: 0.5,
    },
    contractedCents: 1_000_000,
    burnedCents: 1_500_000,
    loggedMinutes: 6_000,
    rate: AT_150,
    progress: { ...HALF_SIZED, ...fields.progress },
  };
}

/** The same project still inside its contract: 70% spent, not overspent. */
function watched(fields: {
  readings?: Partial<RemedySubject["readings"]>;
  progress?: Partial<RemedySubject["progress"]>;
} = {}): RemedySubject {
  return subject({
    readings: { consumedShare: 0.7, ...fields.readings },
    progress: fields.progress,
  });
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

describe("describePriceRemedy", () => {
  it("carries the difference and the price it is a difference from", () => {
    const note = describePriceRemedy(remedies().price, 1_000_000);
    expect(note).toContain("$10,000.01 more than the $10,000.00 agreed");
  });

  it("says what raising the price does not change", () => {
    expect(describePriceRemedy(remedies().price, 1_000_000)).toContain(
      "The hours already logged do not change",
    );
  });

  it("reads an unpriced project as having no figure rather than a rise", () => {
    const note = describePriceRemedy(
      { contractedCents: 300_001, additionalCents: 300_001 },
      0,
    );
    expect(note).toContain("No price has been agreed");
    expect(note).not.toContain("$0.00");
  });

  it("explains an unreachable price instead of dropping the row", () => {
    expect(describePriceRemedy(NO_PRICE, 1_000_000)).toContain(
      "No contract value would clear this",
    );
  });

  it("says so when the agreed price already covers the hours", () => {
    expect(
      describePriceRemedy(
        { contractedCents: 1_000_000, additionalCents: 0 },
        1_000_000,
      ),
    ).toContain("already covers the hours");
  });
});

describe("priceRemedyFigure", () => {
  it("puts the target in the value and the rise in the note", () => {
    const figure = priceRemedyFigure(remedies().price, 1_000_000);
    expect(figure.label).toBe("Contract value");
    expect(figure.value).toBe("$20,000.01");
    expect(figure.note).toContain("$10,000.01 more");
  });

  it("keeps the row with words in place of a figure when none would do", () => {
    const figure = priceRemedyFigure(NO_PRICE, 1_000_000);
    expect(figure.value).toBe(NO_REMEDY_VALUE);
    expect(figure.note).not.toBeNull();
  });
});

describe("describeRateRemedy", () => {
  it("names the reduction, the rate today and the hours it applies to", () => {
    const note = describeRateRemedy(remedies().rate, AT_150, 6_000);
    expect(note).toContain("$70.01/hr less than the $150.00/hr");
    expect(note).toContain("100h");
  });

  it("names the choice between absorbing and asking", () => {
    expect(describeRateRemedy(remedies().rate, AT_150, 6_000)).toContain(
      "given up rather than asked for",
    );
  });

  it("calls a target of nothing an hour a write-off, not a rate", () => {
    const note = describeRateRemedy(
      { rateCents: 0, reductionCents: 15_000 },
      AT_150,
      6_000,
    );
    expect(note).toContain("write-off rather than a rate");
    expect(note).not.toContain("$0.00/hr less");
  });

  it("sends a project with no rate anywhere to the field, not to a figure", () => {
    expect(
      describeRateRemedy(NO_RATE, { cents: 0, source: "none" }, 6_000),
    ).toContain("No rate is set");
  });

  it("reads a rate overridden to nothing as a decision already made", () => {
    expect(
      describeRateRemedy(NO_RATE, { cents: 0, source: "project" }, 6_000),
    ).toContain("not to bill by the hour");
  });

  it("reads a rate below zero as a row to repair", () => {
    expect(
      describeRateRemedy(NO_RATE, { cents: -15_000, source: "project" }, 6_000),
    ).toContain("row to repair");
  });

  it("says so when the rate today already fits the hours inside the price", () => {
    expect(
      describeRateRemedy(
        { rateCents: 15_000, reductionCents: 0 },
        AT_150,
        600,
      ),
    ).toContain("already fits them inside");
  });
});

describe("rateRemedyFigure", () => {
  it("puts the target rate in the value column with its unit", () => {
    const figure = rateRemedyFigure(remedies().rate, AT_150, 6_000);
    expect(figure.label).toBe("Hourly rate");
    expect(figure.value).toBe("$79.99/hr");
  });

  it("keeps the row when there is no rate to lower", () => {
    const figure = rateRemedyFigure(
      NO_RATE,
      { cents: 0, source: "none" },
      6_000,
    );
    expect(figure.value).toBe(NO_REMEDY_VALUE);
  });
});

describe("describeScopeRemedy", () => {
  it("names the work to sign off against the work outstanding", () => {
    const note = describeScopeRemedy(remedies().scope, subject());
    expect(note).toContain("Another 4h of the agreed estimate");
    expect(note).toContain("out of the 15h still outstanding");
  });

  it("warns that the work itself burns while it is being done", () => {
    expect(describeScopeRemedy(remedies().scope, subject())).toContain(
      "burn at the same rate as every other hour",
    );
  });

  it("reads a target at the whole list as finishing it", () => {
    const note = describeScopeRemedy(
      { deliveredMinutes: 1_200, additionalMinutes: 900 },
      subject(),
    );
    expect(note).toContain("The whole of the 15h still outstanding");
    expect(note).toContain("the price rather than the pace");
  });

  it("says plainly that work does not bring back spent money", () => {
    expect(describeScopeRemedy(NO_SCOPE, subject())).toContain(
      "does not bring it back",
    );
  });

  it("says the money has gone even when a line is left unsized", () => {
    // The unsized line is why the search came back empty, and on an overspent
    // project it is not why the lever cannot help — sizing it changes nothing.
    const note = describeScopeRemedy(
      NO_SCOPE,
      subject({ progress: { unestimatedUndeliveredCount: 1 } }),
    );
    expect(note).toContain("does not bring it back");
    expect(note).not.toContain("still not finish the list");
  });

  it("names the open unsized lines on a project still inside its price", () => {
    expect(
      describeScopeRemedy(
        NO_SCOPE,
        watched({ progress: { unestimatedUndeliveredCount: 1 } }),
      ),
    ).toContain("still not finish the list");
  });

  it("sends an unsized list to the estimate field", () => {
    expect(
      describeScopeRemedy(
        NO_SCOPE,
        watched({
          readings: { deliveredShare: null },
          progress: { deliveredMinutes: 0, totalMinutes: 0 },
        }),
      ),
    ).toContain("Sizing the list");
  });

  it("names an empty scope list as empty rather than as unestimated", () => {
    const note = describeScopeRemedy(
      NO_SCOPE,
      watched({
        readings: { deliveredShare: null, lineCount: 0 },
        progress: { deliveredMinutes: 0, totalMinutes: 0 },
      }),
    );
    expect(note).toContain("Nothing has been agreed as a deliverable");
    expect(note).not.toContain("carries an estimate");
  });

  it("says so when the delivery already signed off is enough", () => {
    expect(
      describeScopeRemedy(
        { deliveredMinutes: 300, additionalMinutes: 0 },
        subject(),
      ),
    ).toContain("already signed off is enough");
  });
});

describe("scopeRemedyFigure", () => {
  it("puts the delivered total in the value, not the difference", () => {
    const figure = scopeRemedyFigure(remedies().scope, subject());
    expect(figure.label).toBe("Delivered estimate");
    expect(figure.value).toBe("9h");
  });

  it("keeps the row when no amount of delivery would do it", () => {
    expect(scopeRemedyFigure(NO_SCOPE, subject()).value).toBe(NO_REMEDY_VALUE);
  });
});

describe("remedyFigures", () => {
  it("puts the price first, the rate second and the delivery last", () => {
    expect(remedyFigures(remedies(), subject()).map((f) => f.label)).toEqual([
      "Contract value",
      "Hourly rate",
      "Delivered estimate",
    ]);
  });

  it("reads every row from the same project", () => {
    const figures = remedyFigures(remedies(), subject());
    expect(figures[0]?.note).toContain("$10,000.00 agreed");
    expect(figures[1]?.note).toContain("$150.00/hr");
    expect(figures[2]?.note).toContain("15h still outstanding");
  });

  it("keeps all three rows even where a lever has no answer", () => {
    const figures = remedyFigures(
      remedies({ price: NO_PRICE, rate: NO_RATE, scope: NO_SCOPE }),
      subject(),
    );
    expect(figures).toHaveLength(3);
    expect(figures.every((f) => f.value === NO_REMEDY_VALUE)).toBe(true);
    expect(figures.every((f) => f.note !== null)).toBe(true);
  });
});

describe("REMEDY_IS_AGAINST_LOGGED_HOURS", () => {
  it("names both of the things the figures are measured against", () => {
    expect(REMEDY_IS_AGAINST_LOGGED_HOURS).toContain("thresholds");
    expect(REMEDY_IS_AGAINST_LOGGED_HOURS).toContain("hours logged so far");
  });
});
