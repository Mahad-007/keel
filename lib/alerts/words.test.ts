import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";

import { ALERT_OUTCOMES } from "./outcome";
import {
  ALERT_OUTCOME_LABELS,
  alertOutcomeLabel,
  daysAgoPhrase,
} from "./words";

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

describe("daysAgoPhrase", () => {
  it("calls the day it happened today", () => {
    expect(daysAgoPhrase(0, "2026-12-02")).toBe("today");
  });

  it("calls the day before yesterday", () => {
    expect(daysAgoPhrase(1, "2026-12-01")).toBe("yesterday");
  });

  it("counts the days beyond that", () => {
    expect(daysAgoPhrase(2, "2026-11-30")).toBe("2 days ago");
    expect(daysAgoPhrase(23, "2026-11-09")).toBe("23 days ago");
  });

  it("gives the date for a day that has not happened", () => {
    expect(daysAgoPhrase(-3, "2026-12-05")).toBe("on Dec 5, 2026");
  });
});
