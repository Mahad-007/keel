import { describe, expect, it } from "vitest";

import { absorbedMinutes, overrunMinutes } from "./lines";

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
