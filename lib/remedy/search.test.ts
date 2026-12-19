import { describe, expect, it } from "vitest";

import { BRACKET_LIMIT, bracketUp } from "./search";

/** A test that holds from `at` upwards, counting how often it was asked. */
function atLeast(at: number) {
  const asked: number[] = [];
  return {
    asked,
    holds(value: number) {
      asked.push(value);
      return value >= at;
    },
  };
}

describe("bracketUp", () => {
  it("answers the start when the test already holds there", () => {
    expect(bracketUp(10, (n) => n >= 5)).toBe(10);
  });

  it("asks the start before it asks anything else", () => {
    const test = atLeast(10);
    bracketUp(3, test.holds);
    expect(test.asked[0]).toBe(3);
  });

  it("finds a value one step away", () => {
    expect(bracketUp(4, (n) => n >= 5)).toBe(5);
  });

  it("doubles its offset rather than its value", () => {
    const test = atLeast(1000);
    bracketUp(0, test.holds);
    expect(test.asked.slice(0, 5)).toEqual([0, 1, 2, 4, 8]);
  });

  it("walks outwards from a negative start without drifting", () => {
    const test = atLeast(-6);
    expect(bracketUp(-8, test.holds)).toBe(-6);
    expect(test.asked).toEqual([-8, -7, -6]);
  });

  it("returns a bracket at or past the crossing, not the crossing", () => {
    // 1025 is the first offset-doubling to clear 1000, and the answer the
    // bisection narrows from — this function is not meant to find 1000.
    expect(bracketUp(1, (n) => n >= 1000)).toBe(1025);
  });

  it("gives up rather than looping when nothing holds", () => {
    expect(bracketUp(0, () => false, 4)).toBeNull();
  });

  it("asks one more value than the limit allows doublings", () => {
    const test = atLeast(Number.POSITIVE_INFINITY);
    bracketUp(0, test.holds, 3);
    expect(test.asked).toEqual([0, 1, 2, 4]);
  });

  it("reaches past every amount of money in sixty-four doublings", () => {
    expect(bracketUp(1, (n) => n >= 1e15, BRACKET_LIMIT)).not.toBeNull();
  });
});
