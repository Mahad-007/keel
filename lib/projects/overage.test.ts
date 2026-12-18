import { describe, expect, it } from "vitest";

import type { OverageAttribution } from "@/lib/overage/attribution";
import type { OverageLine } from "@/lib/overage/lines";
import { UNRATED, type EffectiveRate } from "@/lib/rates";

import { BURN_NOT_VALUED_LABEL } from "./burn-summary";
import {
  describeOverageShare,
  describeOverrunCost,
  describeOverrunWorking,
  describeStanding,
  absorbedFigure,
  describeBackwardsEstimates,
  describeInvertedRate,
  describeStrayTime,
  describeOverageTable,
  describeOverallStanding,
  overageFigures,
  overageProblems,
  overageRow,
  overageRows,
  overrunFigure,
  unattributedFigure,
  unsizedFigure,
  WHOLE_OVERRUN_LABEL,
} from "./overage";

/** A rate set on the project itself, which is the common case in these tests. */
const AT_150: EffectiveRate = { cents: 15_000, source: "project" };

/** An attribution with the buckets a test cares about overridable. */
function attributed(
  fields: Partial<OverageAttribution> = {},
): OverageAttribution {
  return {
    rate: AT_150,
    ranked: [ranked()],
    overrunMinutes: 660,
    overrunCents: 165_000,
    absorbedMinutes: 0,
    unsizedMinutes: 0,
    unattributedMinutes: 0,
    unmatchedMinutes: 0,
    lineCount: 3,
    unestimatedCount: 0,
    negativeEstimateCount: 0,
    ...fields,
  };
}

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

  /*
    The row the caveat above the table is about. A line sized below nothing
    reads as over before a minute is logged against it, and the working shows
    the estimate that did it rather than hiding the comparison — the caveat
    sends a reader to the scope list, and this cell is the evidence they came
    for.
  */
  it("shows the backwards estimate that put a line in the ranking", () => {
    expect(
      describeOverrunWorking({ estimatedMinutes: -120, loggedMinutes: 0 }),
    ).toBe("-2h · None yet");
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

describe("overrunFigure", () => {
  it("leads with the hours the ranked lines went over by", () => {
    expect(overrunFigure(attributed())).toMatchObject({
      label: "Over the estimates",
      value: "11h",
    });
  });

  it("shows the rate, its authority and what the hours came to", () => {
    expect(overrunFigure(attributed()).note).toContain(
      "Across 1 deliverable, at $150.00/hr, the rate set on this project — $1,650.00.",
    );
  });

  it("says plainly when the ranking accounts for all of it", () => {
    expect(overrunFigure(attributed()).note).toContain(
      "Every hour this project spent beyond its estimates is on a line that had one.",
    );
  });

  it("says what share it accounts for when hours sit outside the lines", () => {
    const note = overrunFigure(
      attributed({ unattributedMinutes: 660 }),
    ).note;
    expect(note).toContain("That is 50% of the time this project spent");
  });

  it("stops short of an amount with no rate anywhere", () => {
    const note = overrunFigure(
      attributed({ rate: UNRATED, overrunCents: 0 }),
    ).note;
    expect(note).toContain("the hours are recorded, what they came to is not");
    expect(note).not.toContain("$0.00");
  });
});

describe("describeOverallStanding", () => {
  it("reads a project over its estimates as over", () => {
    expect(describeOverallStanding(attributed())).toBe("11h over its estimates");
  });

  it("reads a project the savings carried as inside them", () => {
    expect(
      describeOverallStanding(attributed({ absorbedMinutes: 780 })),
    ).toBe("2h inside its estimates");
  });

  it("names the project that lands exactly on them", () => {
    expect(
      describeOverallStanding(attributed({ absorbedMinutes: 660 })),
    ).toBe("exactly on its estimates");
  });

  it("counts the unsized and unattributed hours into the net", () => {
    expect(
      describeOverallStanding(
        attributed({ absorbedMinutes: 660, unsizedMinutes: 120 }),
      ),
    ).toBe("2h over its estimates");
  });
});

describe("absorbedFigure", () => {
  it("reports the estimate the other lines did not need", () => {
    expect(absorbedFigure(attributed({ absorbedMinutes: 300 }))).toMatchObject({
      label: "Unspent on other lines",
      value: "5h",
    });
  });

  it("says where the project stands once it is set against the overrun", () => {
    expect(absorbedFigure(attributed({ absorbedMinutes: 780 })).note).toContain(
      "Overall this project is 2h inside its estimates.",
    );
  });
});

describe("unsizedFigure", () => {
  it("reports the hours against lines nobody sized", () => {
    expect(
      unsizedFigure(attributed({ unsizedMinutes: 450, unestimatedCount: 1 })),
    ).toMatchObject({ label: "Against unsized lines", value: "7h 30m" });
  });

  it("counts the lines, in the words the scope tab uses", () => {
    expect(
      unsizedFigure(attributed({ unsizedMinutes: 450, unestimatedCount: 1 }))
        .note,
    ).toContain("One deliverable has no estimate");
  });

  it("moves the verb with the count above one", () => {
    expect(
      unsizedFigure(attributed({ unsizedMinutes: 450, unestimatedCount: 4 }))
        .note,
    ).toContain("4 deliverables have no estimate");
  });
});

describe("unattributedFigure", () => {
  it("reports the hours against the project itself", () => {
    expect(
      unattributedFigure(attributed({ unattributedMinutes: 120 })),
    ).toMatchObject({ label: "Against no deliverable", value: "2h" });
  });
});

describe("overageFigures", () => {
  it("is the headline alone on a project the ranking explains whole", () => {
    expect(overageFigures(attributed()).map((figure) => figure.label)).toEqual([
      "Over the estimates",
    ]);
  });

  it("adds a figure for each bucket that holds something", () => {
    const figures = overageFigures(
      attributed({
        absorbedMinutes: 300,
        unsizedMinutes: 450,
        unattributedMinutes: 120,
      }),
    );
    expect(figures.map((figure) => figure.label)).toEqual([
      "Over the estimates",
      "Unspent on other lines",
      "Against unsized lines",
      "Against no deliverable",
    ]);
  });

  it("leaves out the buckets that are empty", () => {
    const figures = overageFigures(attributed({ unattributedMinutes: 120 }));
    expect(figures.map((figure) => figure.label)).toEqual([
      "Over the estimates",
      "Against no deliverable",
    ]);
  });
});

describe("overageRows", () => {
  it("is one row per ranked line, in the order the ranking left them", () => {
    const rows = overageRows(
      attributed({
        ranked: [
          ranked({ deliverableId: "dlv_build", title: "Homepage build" }),
          ranked({
            deliverableId: "dlv_discovery",
            title: "Discovery",
            overrunMinutes: 180,
            overrunCents: 45_000,
            share: 0.375,
          }),
        ],
      }),
    );
    expect(rows.map((row) => [row.title, row.over])).toEqual([
      ["Homepage build", "11h"],
      ["Discovery", "3h"],
    ]);
  });

  /*
    The reason it takes the attribution rather than the lines and a rate
    separately: the rate the rows are priced at is the rate the lines were
    valued at, and no caller can pair them wrongly.
  */
  it("prices every row at the rate the lines were valued at", () => {
    expect(overageRows(attributed({ rate: UNRATED }))[0].cost).toBe(
      BURN_NOT_VALUED_LABEL,
    );
    expect(overageRows(attributed())[0].cost).toBe("$1,650.00");
  });

  it("is empty on an attribution with nothing ranked", () => {
    expect(overageRows(attributed({ ranked: [] }))).toEqual([]);
  });
});

describe("describeOverageTable", () => {
  it("counts the lines that went over against the whole list", () => {
    expect(
      describeOverageTable(
        attributed({ ranked: [ranked(), ranked()], lineCount: 9 }),
      ),
    ).toContain(
      "2 of the 9 deliverables on the scope list have gone past what they were sized at.",
    );
  });

  it("moves the verb for the single line that went over", () => {
    expect(describeOverageTable(attributed({ lineCount: 9 }))).toContain(
      "One of the 9 deliverables on the scope list has gone past what it was sized at.",
    );
  });

  it("does not say one of the one for a scope list of a single line", () => {
    const sentence = describeOverageTable(attributed({ lineCount: 1 }));
    expect(sentence).toContain("The only deliverable on the scope list");
    expect(sentence).not.toContain("1 deliverables");
  });

  it("says the table is sorted, and on which figure", () => {
    expect(describeOverageTable(attributed({ lineCount: 9 }))).toContain(
      "Worst first, by how far each line ran past its estimate",
    );
  });
});

describe("describeBackwardsEstimates", () => {
  it("warns that the ranking may be led by a line nobody touched", () => {
    const warning = describeBackwardsEstimates(
      attributed({ negativeEstimateCount: 1 }),
    );
    expect(warning).toContain("One deliverable has an estimate below zero");
    expect(warning).toContain("may be led by a line nobody has worked on");
  });

  it("counts more than one of them, with the verb moved", () => {
    expect(
      describeBackwardsEstimates(attributed({ negativeEstimateCount: 2 })),
    ).toContain("2 deliverables have an estimate below zero");
  });

  it("says nothing about a scope list with no such row", () => {
    expect(describeBackwardsEstimates(attributed())).toBeNull();
  });
});

describe("describeStrayTime", () => {
  it("names the hours the page has no row for, and says to reload", () => {
    const warning = describeStrayTime(attributed({ unmatchedMinutes: 45 }));
    expect(warning).toContain("45m is attributed to a deliverable this page");
    expect(warning).toContain("reloading should settle it");
  });

  it("does not claim a figure on this panel holds them", () => {
    const warning = describeStrayTime(attributed({ unmatchedMinutes: 45 }));
    expect(warning).toContain("no figure above holds it");
    expect(warning).toContain("no row below accounts for it");
  });

  /*
    Both of the rollup's totals are taken over every entry, so both still carry
    the stray minutes. A reader told only about the logged total would trust
    the variance figure as stray-free and find this panel short by the same
    amount they were just warned about.
  */
  it("names both of the rollup figures that still carry them", () => {
    const warning = describeStrayTime(attributed({ unmatchedMinutes: 45 }));
    expect(warning).toContain("rollup's logged total still includes it");
    expect(warning).toContain("the rollup's figure against the estimate");
  });

  /*
    The hours against no deliverable sit outside the rows for the same reason
    and are usually the larger half. Pinning the stray minutes as the whole of
    that gap would be wrong on every project with both, and wrong in the
    direction that sends a reader hunting an arithmetic error.
  */
  it("does not claim the stray minutes are the whole of that gap", () => {
    expect(describeStrayTime(attributed({ unmatchedMinutes: 45 }))).toContain(
      "the hours against no deliverable",
    );
  });

  it("says nothing on the ordinary project, where there are none", () => {
    expect(describeStrayTime(attributed())).toBeNull();
  });
});

describe("overageProblems", () => {
  it("is empty on a project with nothing wrong with its figures", () => {
    expect(overageProblems(attributed())).toEqual([]);
  });

  it("orders them by what each one damages", () => {
    const problems = overageProblems(
      attributed({
        negativeEstimateCount: 1,
        rate: { cents: -20_000, source: "project" },
        unmatchedMinutes: 45,
      }),
    );
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain("an estimate below zero");
    expect(problems[1]).toContain("prices as a credit");
    expect(problems[2]).toContain("45m");
  });
});

describe("describeInvertedRate", () => {
  it("says the amounts are inverted and the durations are not", () => {
    const warning = describeInvertedRate(
      attributed({ rate: { cents: -20_000, source: "project" } }),
    );
    expect(warning).toContain("-$200.00/hr, the rate set on this project");
    expect(warning).toContain("an overrun prices as a credit");
  });

  it("names the client's row when the bad rate is the client's default", () => {
    expect(
      describeInvertedRate(
        attributed({ rate: { cents: -20_000, source: "client" } }),
      ),
    ).toContain("the client's default rate");
  });

  it("says nothing about a project with no rate at all", () => {
    expect(describeInvertedRate(attributed({ rate: UNRATED }))).toBeNull();
  });

  it("says nothing about an ordinary rate", () => {
    expect(describeInvertedRate(attributed())).toBeNull();
  });
});
