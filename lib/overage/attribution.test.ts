import { describe, expect, it } from "vitest";

import { UNRATED, type EffectiveRate } from "@/lib/rates";
import {
  compareToEstimate,
  NO_TIME_LOGGED,
  type DeliverableRollup,
  type LoggedTotals,
  type ProjectRollup,
} from "@/lib/time/rollup";

import {
  absorbedTotalMinutes,
  accountedShare,
  attributeOverage,
  hasOverage,
  overrunTotalMinutes,
  reconciledVarianceMinutes,
  unaccountedMinutes,
  unsizedTotalMinutes,
} from "./attribution";

/** A rate set on the project itself, which is the common case in these tests. */
const AT_150: EffectiveRate = { cents: 15_000, source: "project" };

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

/**
 * A whole project rollup, with the project's own totals derived from its lines
 * unless a test says otherwise — the arrangement `rollUpProject` produces, so
 * the reconciliation below is being asserted against reachable states.
 */
function rolledUp(
  lines: readonly DeliverableRollup[],
  fields: Partial<ProjectRollup> = {},
): ProjectRollup {
  const unattributed: LoggedTotals = fields.unattributed ?? NO_TIME_LOGGED;
  const loggedMinutes =
    fields.loggedMinutes ??
    lines.reduce((total, line) => total + line.loggedMinutes, 0) +
      unattributed.loggedMinutes;
  const estimatedMinutes =
    fields.estimatedMinutes ??
    lines.reduce((total, line) => total + line.estimatedMinutes, 0);

  return {
    lines,
    unattributed,
    unmatchedMinutes: 0,
    scopeDelivered: false,
    entryCount: lines.length,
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

describe("attributeOverage", () => {
  const build = rolled({
    deliverableId: "dlv_build",
    title: "Homepage build",
    loggedMinutes: 900,
    estimatedMinutes: 240,
  });
  const copy = rolled({
    deliverableId: "dlv_copy",
    title: "Copy deck",
    loggedMinutes: 300,
    estimatedMinutes: 240,
  });
  const wireframes = rolled({
    deliverableId: "dlv_wire",
    title: "Wireframes",
    loggedMinutes: 60,
    estimatedMinutes: 240,
  });

  it("ranks the lines that consumed it, worst first", () => {
    const attributed = attributeOverage(
      rolledUp([copy, build, wireframes]),
      AT_150,
    );
    expect(attributed.ranked.map((line) => line.title)).toEqual([
      "Homepage build",
      "Copy deck",
    ]);
  });

  it("totals the overrun gross and values it at the rate", () => {
    const attributed = attributeOverage(rolledUp([build, copy]), AT_150);
    expect(attributed.overrunMinutes).toBe(720);
    expect(attributed.overrunCents).toBe(180_000);
  });

  it("gives every row its share of the one total", () => {
    const attributed = attributeOverage(rolledUp([build, copy]), AT_150);
    expect(attributed.ranked.map((line) => line.share)).toEqual([
      660 / 720,
      60 / 720,
    ]);
  });

  it("reports the estimate the lines under it did not need", () => {
    expect(
      attributeOverage(rolledUp([build, wireframes]), AT_150).absorbedMinutes,
    ).toBe(180);
  });

  it("reports the hours against lines nobody sized", () => {
    const unsized = rolled({ loggedMinutes: 450, estimatedMinutes: 0 });
    expect(
      attributeOverage(rolledUp([build, unsized]), AT_150).unsizedMinutes,
    ).toBe(450);
  });

  it("reports the hours against the project itself", () => {
    const attributed = attributeOverage(
      rolledUp([build], {
        unattributed: { entryCount: 2, loggedMinutes: 330, billableMinutes: 330 },
      }),
      AT_150,
    );
    expect(attributed.unattributedMinutes).toBe(330);
  });

  it("carries the unmatched minutes the rollup could not place", () => {
    expect(
      attributeOverage(rolledUp([build], { unmatchedMinutes: 45 }), AT_150)
        .unmatchedMinutes,
    ).toBe(45);
  });

  it("counts how much of the scope list the account speaks for", () => {
    const unsized = rolled({ loggedMinutes: 450, estimatedMinutes: 0 });
    const backwards = rolled({ loggedMinutes: 60, estimatedMinutes: -120 });
    const attributed = attributeOverage(
      rolledUp([build, unsized, backwards]),
      AT_150,
    );
    expect(attributed).toMatchObject({
      lineCount: 3,
      unestimatedCount: 1,
      negativeEstimateCount: 1,
    });
  });

  it("carries the rate so the words can tell nought from unpriced", () => {
    const attributed = attributeOverage(rolledUp([build]), UNRATED);
    expect(attributed.rate).toBe(UNRATED);
    expect(attributed.overrunMinutes).toBe(660);
    expect(attributed.overrunCents).toBe(0);
  });

  it("has nothing to rank on a project inside every estimate", () => {
    const attributed = attributeOverage(rolledUp([wireframes]), AT_150);
    expect(attributed.ranked).toEqual([]);
    expect(attributed.overrunMinutes).toBe(0);
  });

  it("has nothing to rank on a project with no scope list", () => {
    const attributed = attributeOverage(rolledUp([]), AT_150);
    expect(attributed.ranked).toEqual([]);
    expect(attributed.lineCount).toBe(0);
  });
});

describe("hasOverage", () => {
  const over = rolled({ loggedMinutes: 900, estimatedMinutes: 240 });
  const under = rolled({ loggedMinutes: 60, estimatedMinutes: 240 });

  it("is true once one line has gone past its estimate", () => {
    expect(hasOverage(attributeOverage(rolledUp([over, under]), AT_150))).toBe(
      true,
    );
  });

  it("is false on a project inside every estimate it holds", () => {
    expect(hasOverage(attributeOverage(rolledUp([under]), AT_150))).toBe(false);
  });

  it("is false when the only time logged is against no line", () => {
    const attributed = attributeOverage(
      rolledUp([], {
        unattributed: { entryCount: 1, loggedMinutes: 330, billableMinutes: 330 },
      }),
      AT_150,
    );
    expect(hasOverage(attributed)).toBe(false);
  });

  it("is true on an unrated project, which still overran its estimates", () => {
    expect(hasOverage(attributeOverage(rolledUp([over]), UNRATED))).toBe(true);
  });
});

describe("unaccountedMinutes", () => {
  const over = rolled({ loggedMinutes: 900, estimatedMinutes: 240 });
  const unsized = rolled({ loggedMinutes: 450, estimatedMinutes: 0 });

  it("adds the unsized lines to the time against no line at all", () => {
    const attributed = attributeOverage(
      rolledUp([over, unsized], {
        unattributed: { entryCount: 1, loggedMinutes: 120, billableMinutes: 120 },
      }),
      AT_150,
    );
    expect(unaccountedMinutes(attributed)).toBe(570);
  });

  it("counts the minutes the rollup could not place against a line", () => {
    const attributed = attributeOverage(
      rolledUp([over], { unmatchedMinutes: 45 }),
      AT_150,
    );
    expect(unaccountedMinutes(attributed)).toBe(45);
  });

  it("is nothing when every line is sized and every entry attributed", () => {
    expect(unaccountedMinutes(attributeOverage(rolledUp([over]), AT_150))).toBe(
      0,
    );
  });
});

describe("accountedShare", () => {
  const over = rolled({ loggedMinutes: 900, estimatedMinutes: 240 });

  it("is all of it when the ranking explains the whole overrun", () => {
    expect(accountedShare(attributeOverage(rolledUp([over]), AT_150))).toBe(1);
  });

  it("falls as the unsized hours grow", () => {
    const unsized = rolled({ loggedMinutes: 660, estimatedMinutes: 0 });
    expect(
      accountedShare(attributeOverage(rolledUp([over, unsized]), AT_150)),
    ).toBe(0.5);
  });

  it("does not count the estimate a line saved as something explained", () => {
    const under = rolled({ loggedMinutes: 0, estimatedMinutes: 660 });
    expect(
      accountedShare(attributeOverage(rolledUp([over, under]), AT_150)),
    ).toBe(1);
  });

  it("is nothing explained when the whole of it is unattributed", () => {
    const attributed = attributeOverage(
      rolledUp([], {
        unattributed: { entryCount: 1, loggedMinutes: 330, billableMinutes: 330 },
      }),
      AT_150,
    );
    expect(accountedShare(attributed)).toBe(0);
  });

  it("is withheld when nothing went beyond the estimates", () => {
    const under = rolled({ loggedMinutes: 60, estimatedMinutes: 240 });
    expect(
      accountedShare(attributeOverage(rolledUp([under]), AT_150)),
    ).toBeNull();
  });
});

describe("reconciledVarianceMinutes", () => {
  it("matches the rollup's own variance on a project that went over", () => {
    const rollup = rolledUp([
      rolled({ loggedMinutes: 900, estimatedMinutes: 240 }),
      rolled({ loggedMinutes: 300, estimatedMinutes: 240 }),
    ]);
    expect(reconciledVarianceMinutes(attributeOverage(rollup, AT_150))).toBe(
      rollup.varianceMinutes,
    );
  });

  it("matches it where the lines that saved cancel the lines that overran", () => {
    const rollup = rolledUp([
      rolled({ loggedMinutes: 900, estimatedMinutes: 240 }),
      rolled({ loggedMinutes: 0, estimatedMinutes: 660 }),
    ]);
    expect(rollup.varianceMinutes).toBe(0);
    expect(reconciledVarianceMinutes(attributeOverage(rollup, AT_150))).toBe(0);
  });

  it("matches it with unsized lines and unattributed time in the mix", () => {
    const rollup = rolledUp(
      [
        rolled({ loggedMinutes: 900, estimatedMinutes: 240 }),
        rolled({ loggedMinutes: 450, estimatedMinutes: 0 }),
        rolled({ loggedMinutes: 60, estimatedMinutes: 240 }),
      ],
      {
        unattributed: { entryCount: 2, loggedMinutes: 120, billableMinutes: 90 },
      },
    );
    expect(reconciledVarianceMinutes(attributeOverage(rollup, AT_150))).toBe(
      rollup.varianceMinutes,
    );
  });

  it("matches it on a project under every estimate it holds", () => {
    const rollup = rolledUp([
      rolled({ loggedMinutes: 60, estimatedMinutes: 240 }),
    ]);
    expect(rollup.varianceMinutes).toBe(-180);
    expect(reconciledVarianceMinutes(attributeOverage(rollup, AT_150))).toBe(
      -180,
    );
  });

  it("counts the unmatched minutes the project total already holds", () => {
    const rollup = rolledUp(
      [rolled({ loggedMinutes: 900, estimatedMinutes: 240 })],
      { loggedMinutes: 945, unmatchedMinutes: 45 },
    );
    expect(reconciledVarianceMinutes(attributeOverage(rollup, AT_150))).toBe(
      rollup.varianceMinutes,
    );
  });

  it("is what has been spent against nothing when no line is estimated", () => {
    const rollup = rolledUp([rolled({ loggedMinutes: 450, estimatedMinutes: 0 })]);
    expect(rollup.varianceMinutes).toBeNull();
    expect(reconciledVarianceMinutes(attributeOverage(rollup, AT_150))).toBe(
      450,
    );
  });
});
