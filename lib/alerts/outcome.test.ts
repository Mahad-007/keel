import { describe, expect, it } from "vitest";

import { ALERT_OUTCOMES, isWarningOutcome } from "./outcome";

describe("isWarningOutcome", () => {
  it("reports the first warning about a project", () => {
    expect(isWarningOutcome("raise")).toBe(true);
  });

  it("reports a warning that now says something else", () => {
    expect(isWarningOutcome("restate")).toBe(true);
  });

  it("reports a warning the record has gone stale on", () => {
    expect(isWarningOutcome("remind")).toBe(true);
  });

  it("stays quiet about a flag that has already been reported", () => {
    expect(isWarningOutcome("suppress")).toBe(false);
  });

  it("stays quiet about a record coming down", () => {
    expect(isWarningOutcome("withdraw")).toBe(false);
  });

  it("stays quiet about a project nobody has ever flagged", () => {
    expect(isWarningOutcome("none")).toBe(false);
  });

  it("has an answer for every outcome", () => {
    for (const outcome of ALERT_OUTCOMES) {
      expect(typeof isWarningOutcome(outcome)).toBe("boolean");
    }
  });

  it("counts three of the six outcomes as warnings", () => {
    expect(ALERT_OUTCOMES.filter(isWarningOutcome)).toEqual([
      "raise",
      "restate",
      "remind",
    ]);
  });
});
