import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";

import { ALERT_OUTCOMES } from "./outcome";
import type { AlertReading } from "./reading";
import { decideAlert } from "./rules";
import type { StandingAlert } from "./standing";
import {
  ALERT_OUTCOME_LABELS,
  alertCell,
  alertOutcomeLabel,
  alertSentence,
  daysAgoPhrase,
  FIRST_WARNING_CLAUSE,
  NO_RECORD_CLAUSE,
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

/** An over-scope warning given on 25 November and never repeated. */
const RECORD: StandingAlert = {
  band: "over",
  reason: "contract-overspent",
  firstWarnedOn: "2026-11-25",
  lastWarnedOn: "2026-11-25",
  warnedCount: 1,
};

/** The reading that produced it. */
const READING: AlertReading = { band: "over", reason: "contract-overspent" };

describe("alertSentence", () => {
  it("says nothing about a project nobody has ever flagged", () => {
    expect(alertSentence(decideAlert(null, null, "2026-12-02"))).toBeNull();
  });

  it("says a first warning has nothing behind it", () => {
    expect(alertSentence(decideAlert(READING, null, "2026-12-02"))).toBe(
      FIRST_WARNING_CLAUSE,
    );
  });

  it("says when a suppressed warning was reported", () => {
    expect(alertSentence(decideAlert(READING, RECORD, "2026-11-27"))).toBe(
      "Already reported 2 days ago.",
    );
  });

  it("counts the repeats of a warning given more than once", () => {
    const repeated = { ...RECORD, lastWarnedOn: "2026-12-01", warnedCount: 3 };

    expect(alertSentence(decideAlert(READING, repeated, "2026-12-02"))).toBe(
      "Reported 3 times, most recently yesterday.",
    );
  });

  it("says a repeat is due and how long it has been", () => {
    expect(alertSentence(decideAlert(READING, RECORD, "2026-12-09"))).toBe(
      "Last reported 14 days ago and still flagged, so it is due again.",
    );
  });

  it("says a restated warning has got worse", () => {
    const watched: StandingAlert = {
      ...RECORD,
      band: "watch",
      reason: "contract-nearly-spent",
    };

    expect(alertSentence(decideAlert(READING, watched, "2026-11-26"))).toBe(
      "Worse than the warning on record, given yesterday.",
    );
  });

  it("says a restated warning no longer says what it said", () => {
    expect(
      alertSentence(
        decideAlert(
          { band: "watch", reason: "contract-nearly-spent" },
          RECORD,
          "2026-11-26",
        ),
      ),
    ).toBe("No longer what the warning on record said, given yesterday.");
  });

  it("says how long a withdrawn warning had stood", () => {
    expect(alertSentence(decideAlert(null, RECORD, "2026-12-02"))).toBe(
      "Flagged since Nov 25, 2026 and no longer, so the record comes down.",
    );
  });

  it("falls back rather than leaving a label with nothing under it", () => {
    const decision = { ...decideAlert(READING, RECORD, "2026-12-02") };

    expect(alertSentence({ ...decision, record: null })).toBe(
      NO_RECORD_CLAUSE,
    );
  });

  it("has a sentence for every outcome but the quiet one", () => {
    const decisions = [
      decideAlert(READING, null, "2026-12-02"),
      decideAlert(READING, RECORD, "2026-11-27"),
      decideAlert(READING, RECORD, "2026-12-09"),
      decideAlert({ band: "watch", reason: null }, RECORD, "2026-11-26"),
      decideAlert(null, RECORD, "2026-12-02"),
    ];

    for (const decision of decisions) {
      expect(alertSentence(decision)).not.toBeNull();
    }
  });
});

describe("alertCell", () => {
  it("reads a first warning as something new to say", () => {
    const cell = alertCell(decideAlert(READING, null, "2026-12-02"));

    expect(cell).toEqual({
      outcome: "raise",
      label: "New",
      sentence: FIRST_WARNING_CLAUSE,
      warning: true,
    });
  });

  it("reads a reported project as nothing new to say", () => {
    const cell = alertCell(decideAlert(READING, RECORD, "2026-11-27"));

    expect(cell.label).toBe("Reported");
    expect(cell.warning).toBe(false);
    expect(cell.sentence).not.toBeNull();
  });

  it("reads an unflagged project as a dash with nothing under it", () => {
    const cell = alertCell(decideAlert(null, null, "2026-12-02"));

    expect(cell.label).toBe(NO_FIGURE);
    expect(cell.sentence).toBeNull();
    expect(cell.warning).toBe(false);
  });

  it("reads a recovery as news that is not a warning", () => {
    const cell = alertCell(decideAlert(null, RECORD, "2026-12-02"));

    expect(cell.label).toBe("Recovered");
    expect(cell.warning).toBe(false);
  });

  it("carries the outcome the cell was read from", () => {
    expect(alertCell(decideAlert(READING, RECORD, "2026-12-09")).outcome).toBe(
      "remind",
    );
  });
});
