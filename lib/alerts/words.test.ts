import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";

import { ALERT_OUTCOMES } from "./outcome";
import { ALERT_OUTCOME_LABELS, alertOutcomeLabel } from "./words";

describe("alertOutcomeLabel", () => {
  it("calls a first warning new", () => {
    expect(alertOutcomeLabel("raise")).toBe("New");
  });

  it("calls a project already on record reported", () => {
    expect(alertOutcomeLabel("suppress")).toBe("Reported");
  });

  it("leaves a dash for a project nobody has ever flagged", () => {
    expect(alertOutcomeLabel("none")).toBe(NO_FIGURE);
  });

  it("has a label for every outcome", () => {
    for (const outcome of ALERT_OUTCOMES) {
      expect(alertOutcomeLabel(outcome)).not.toBe("");
    }
  });

  it("gives each outcome a label of its own", () => {
    const labels = ALERT_OUTCOMES.map(alertOutcomeLabel);

    expect(new Set(labels).size).toBe(labels.length);
  });

  it("covers the outcomes and nothing else", () => {
    expect(Object.keys(ALERT_OUTCOME_LABELS).sort()).toEqual(
      [...ALERT_OUTCOMES].sort(),
    );
  });
});
