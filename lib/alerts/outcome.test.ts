import { describe, expect, it } from "vitest";

import {
  ALERT_OUTCOMES,
  clearsTheRecord,
  isWarningOutcome,
  recordsTheWarning,
} from "./outcome";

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

  it("stays quiet about a record held because the figures stopped reading", () => {
    expect(isWarningOutcome("hold")).toBe(false);
  });

  it("counts three of the seven outcomes as warnings", () => {
    expect(ALERT_OUTCOMES.filter(isWarningOutcome)).toEqual([
      "raise",
      "restate",
      "remind",
    ]);
  });
});

describe("clearsTheRecord", () => {
  it("takes down the record of a project that recovered", () => {
    expect(clearsTheRecord("withdraw")).toBe(true);
  });

  it("leaves nothing to take down for a project never flagged", () => {
    expect(clearsTheRecord("none")).toBe(false);
  });

  it("leaves the record standing while the project is still flagged", () => {
    for (const outcome of ["raise", "restate", "remind", "suppress"] as const) {
      expect(clearsTheRecord(outcome)).toBe(false);
    }
  });
});

describe("recordsTheWarning", () => {
  it("writes a record for each of the three warnings", () => {
    for (const outcome of ["raise", "restate", "remind"] as const) {
      expect(recordsTheWarning(outcome)).toBe(true);
    }
  });

  it("leaves the record untouched when the warning is suppressed", () => {
    expect(recordsTheWarning("suppress")).toBe(false);
  });

  it("never both writes and clears the same record", () => {
    for (const outcome of ALERT_OUTCOMES) {
      expect(recordsTheWarning(outcome) && clearsTheRecord(outcome)).toBe(
        false,
      );
    }
  });
});
