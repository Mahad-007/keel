import { describe, expect, it } from "vitest";

import { wouldFinishScope, type ScopeProgress } from "./progress";

/** A half-delivered list of sized lines, overridable field by field. */
function progress(fields: Partial<ScopeProgress> = {}): ScopeProgress {
  return {
    deliveredMinutes: 600,
    totalMinutes: 1200,
    unweightedUndeliveredCount: 0,
    ...fields,
  };
}

describe("wouldFinishScope", () => {
  it("finishes the list when every estimated minute is signed off", () => {
    expect(wouldFinishScope(progress(), 1200)).toBe(true);
  });

  it("does not finish it a minute short", () => {
    expect(wouldFinishScope(progress(), 1199)).toBe(false);
  });

  it("finishes it past the total, which a negative line can produce", () => {
    expect(wouldFinishScope(progress(), 1500)).toBe(true);
  });

  it("refuses a list with an unsized line still open", () => {
    expect(
      wouldFinishScope(progress({ unweightedUndeliveredCount: 1 }), 1200),
    ).toBe(false);
  });

  it("refuses a list with a line estimated at nothing still open", () => {
    // The count covers both, because the minutes cannot see either of them.
    expect(
      wouldFinishScope(progress({ unweightedUndeliveredCount: 2 }), 5000),
    ).toBe(false);
  });

  it("refuses a list with nothing estimated on it at all", () => {
    expect(
      wouldFinishScope(
        progress({ deliveredMinutes: 0, totalMinutes: 0 }),
        0,
      ),
    ).toBe(false);
  });

  it("refuses an empty scope list, which has no agreement to finish", () => {
    expect(
      wouldFinishScope(
        progress({ deliveredMinutes: 0, totalMinutes: 0 }),
        100,
      ),
    ).toBe(false);
  });

  it("refuses a total below zero, which no form in the app writes", () => {
    expect(wouldFinishScope(progress({ totalMinutes: -60 }), 0)).toBe(false);
  });
});
