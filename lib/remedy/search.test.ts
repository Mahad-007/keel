import { describe, expect, it } from "vitest";

import {
  BRACKET_LIMIT,
  bracketUp,
  largestHolding,
  smallestHolding,
} from "./search";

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

describe("smallestHolding", () => {
  it("finds the first integer the test holds at", () => {
    expect(smallestHolding(0, 100, (n) => n >= 37)).toBe(37);
  });

  it("answers the bottom of the range when the test holds throughout", () => {
    expect(smallestHolding(5, 100, () => true)).toBe(5);
  });

  it("answers the top when only the top holds", () => {
    expect(smallestHolding(0, 100, (n) => n >= 100)).toBe(100);
  });

  it("answers a single-value range the test holds at", () => {
    expect(smallestHolding(7, 7, (n) => n === 7)).toBe(7);
  });

  it("refuses a range nothing in it satisfies", () => {
    expect(smallestHolding(0, 100, (n) => n >= 101)).toBeNull();
  });

  it("refuses an empty range rather than guessing", () => {
    expect(smallestHolding(10, 9, () => true)).toBeNull();
  });

  it("tries the top before anything else, so a hopeless range is one call", () => {
    const asked: number[] = [];
    smallestHolding(0, 1000, (n) => {
      asked.push(n);
      return false;
    });
    expect(asked).toEqual([1000]);
  });

  it("narrows a cent range in a few dozen calls rather than a million", () => {
    let asked = 0;
    const found = smallestHolding(0, 1_000_000, (n) => {
      asked += 1;
      return n >= 999_999;
    });
    expect(found).toBe(999_999);
    expect(asked).toBeLessThan(40);
  });

  it("works over negative values, where the midpoint rounds downwards", () => {
    expect(smallestHolding(-50, 50, (n) => n >= -13)).toBe(-13);
  });
});

describe("largestHolding", () => {
  it("finds the last integer the test holds at", () => {
    expect(largestHolding(0, 100, (n) => n <= 37)).toBe(37);
  });

  it("answers the top of the range when the test holds throughout", () => {
    expect(largestHolding(0, 100, () => true)).toBe(100);
  });

  it("answers the bottom when only the bottom holds", () => {
    expect(largestHolding(0, 100, (n) => n <= 0)).toBe(0);
  });

  it("answers a single-value range the test holds at", () => {
    expect(largestHolding(7, 7, (n) => n === 7)).toBe(7);
  });

  it("refuses a range nothing in it satisfies", () => {
    expect(largestHolding(1, 100, (n) => n <= 0)).toBeNull();
  });

  it("refuses an empty range rather than guessing", () => {
    expect(largestHolding(10, 9, () => true)).toBeNull();
  });

  it("tries the bottom before anything else", () => {
    const asked: number[] = [];
    largestHolding(0, 1000, (n) => {
      asked.push(n);
      return false;
    });
    expect(asked).toEqual([0]);
  });

  it("narrows a two-value range rather than re-asking the one it has", () => {
    expect(largestHolding(0, 1, (n) => n <= 0)).toBe(0);
    expect(largestHolding(0, 1, () => true)).toBe(1);
  });

  it("narrows a rate range in a few dozen calls", () => {
    let asked = 0;
    const found = largestHolding(0, 1_000_000, (n) => {
      asked += 1;
      return n <= 1;
    });
    expect(found).toBe(1);
    expect(asked).toBeLessThan(40);
  });
});
