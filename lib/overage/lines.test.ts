import { describe, expect, it } from "vitest";

import {
  absorbedMinutes,
  overageLine,
  overageShare,
  overrunMinutes,
  unsizedMinutes,
} from "./lines";

import { UNRATED, type EffectiveRate } from "@/lib/rates";
import { compareToEstimate, type DeliverableRollup } from "@/lib/time/rollup";

/** A rate set on the project itself, which is the common case in these tests. */
const AT_150: EffectiveRate = { cents: 15_000, source: "project" };

/**
 * A rolled-up line with its comparison derived rather than typed in, so a
 * fixture cannot hold a variance that does not follow from its two minute
 * figures — a state `rollUpProject` could never produce and one the split
 * would then be pinned against.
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

describe("overrunMinutes", () => {
  it("is the variance itself on a line that ran over", () => {
    expect(overrunMinutes(180)).toBe(180);
  });

  it("is nothing on a line that came in under its estimate", () => {
    expect(overrunMinutes(-180)).toBe(0);
  });

  it("is nothing on a line sitting exactly on its estimate", () => {
    expect(overrunMinutes(0)).toBe(0);
  });

  it("is nothing on a line with no estimate to have run past", () => {
    expect(overrunMinutes(null)).toBe(0);
  });

  it("does not round a minute away", () => {
    expect(overrunMinutes(1)).toBe(1);
  });
});

describe("absorbedMinutes", () => {
  it("is what a line under its estimate did not need", () => {
    expect(absorbedMinutes(-180)).toBe(180);
  });

  it("is nothing on a line that ran over", () => {
    expect(absorbedMinutes(180)).toBe(0);
  });

  it("is nothing on a line sitting exactly on its estimate", () => {
    expect(absorbedMinutes(0)).toBe(0);
  });

  it("is nothing on a line with no estimate to have come in under", () => {
    expect(absorbedMinutes(null)).toBe(0);
  });

  it("is never both halves of one variance at once", () => {
    for (const variance of [-180, -1, 0, 1, 180]) {
      expect(
        Math.min(overrunMinutes(variance), absorbedMinutes(variance)),
      ).toBe(0);
    }
  });

  it("recovers the variance when set against the overrun", () => {
    for (const variance of [-180, -1, 0, 1, 180]) {
      expect(overrunMinutes(variance) - absorbedMinutes(variance)).toBe(
        variance,
      );
    }
  });
});

describe("unsizedMinutes", () => {
  it("is every minute logged against a line with no estimate", () => {
    expect(
      unsizedMinutes({ loggedMinutes: 900, varianceMinutes: null }),
    ).toBe(900);
  });

  it("is nothing on a line that has an estimate to compare against", () => {
    expect(unsizedMinutes({ loggedMinutes: 900, varianceMinutes: 660 })).toBe(
      0,
    );
  });

  it("is nothing on an estimated line even when it is far over", () => {
    expect(
      unsizedMinutes({ loggedMinutes: 2_400, varianceMinutes: 2_340 }),
    ).toBe(0);
  });

  it("is nothing on an unsized line nobody has logged against", () => {
    expect(unsizedMinutes({ loggedMinutes: 0, varianceMinutes: null })).toBe(0);
  });
});

describe("overageShare", () => {
  it("divides one line's overrun by the whole of it", () => {
    expect(overageShare(180, 720)).toBe(0.25);
  });

  it("is all of it when one line is the entire overrun", () => {
    expect(overageShare(720, 720)).toBe(1);
  });

  it("is nothing for a line that is inside its estimate", () => {
    expect(overageShare(0, 720)).toBe(0);
  });

  it("refuses a whole of nothing rather than answering nought", () => {
    expect(overageShare(0, 0)).toBeNull();
  });

  it("refuses a whole below zero, which no overrun can be", () => {
    expect(overageShare(180, -720)).toBeNull();
  });

  it("is left unrounded for the formatter to read", () => {
    expect(overageShare(100, 300)).toBeCloseTo(1 / 3, 12);
  });
});

describe("overageLine", () => {
  it("carries the overrun in minutes and what it came to", () => {
    const line = overageLine(rolled(), AT_150, 660);
    expect(line.overrunMinutes).toBe(660);
    expect(line.overrunCents).toBe(165_000);
  });

  it("carries the estimate and the logged total as the working", () => {
    const line = overageLine(rolled(), AT_150, 660);
    expect(line.estimatedMinutes).toBe(240);
    expect(line.loggedMinutes).toBe(900);
  });

  it("takes its share against the whole project's overrun", () => {
    expect(overageLine(rolled(), AT_150, 1_320).share).toBe(0.5);
  });

  it("names the line it is about and whether it is finished", () => {
    const line = overageLine(
      rolled({ deliverableId: "dlv_b", title: "Copy", delivered: true }),
      AT_150,
      660,
    );
    expect(line).toMatchObject({
      deliverableId: "dlv_b",
      title: "Copy",
      delivered: true,
    });
  });

  it("reads a line inside its estimate as consuming none of it", () => {
    const line = overageLine(
      rolled({ loggedMinutes: 120, estimatedMinutes: 240 }),
      AT_150,
      660,
    );
    expect(line.overrunMinutes).toBe(0);
    expect(line.overrunCents).toBe(0);
    expect(line.share).toBe(0);
  });

  it("reads an unsized line as having no overrun to attribute", () => {
    const line = overageLine(
      rolled({ loggedMinutes: 900, estimatedMinutes: 0 }),
      AT_150,
      660,
    );
    expect(line.overrunMinutes).toBe(0);
    expect(line.loggedMinutes).toBe(900);
  });

  it("values nothing on a project with no rate anywhere", () => {
    const line = overageLine(rolled(), UNRATED, 660);
    expect(line.overrunMinutes).toBe(660);
    expect(line.overrunCents).toBe(0);
  });

  it("withholds the share when there is no overrun at all", () => {
    expect(
      overageLine(rolled({ loggedMinutes: 120 }), AT_150, 0).share,
    ).toBeNull();
  });

  it("rounds the money as an invoice line would", () => {
    const line = overageLine(
      rolled({ loggedMinutes: 241, estimatedMinutes: 240 }),
      { cents: 10_001, source: "project" },
      1,
    );
    expect(line.overrunCents).toBe(167);
  });
});
