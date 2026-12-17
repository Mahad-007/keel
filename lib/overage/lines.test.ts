import { describe, expect, it } from "vitest";

import {
  absorbedMinutes,
  overageShare,
  overrunMinutes,
  unsizedMinutes,
} from "./lines";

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
