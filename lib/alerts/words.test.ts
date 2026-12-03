import { describe, expect, it } from "vitest";

import { NO_FIGURE } from "@/lib/health/words";

import { ALERT_OUTCOMES } from "./outcome";
import {
  UNREADABLE,
  type AlertReading,
  type TodaysReading,
} from "./reading";
import { decideAlert } from "./rules";
import type { StandingAlert } from "./standing";
import type { ProjectAlertDecision } from "./sweep";
import {
  ALERT_OUTCOME_LABELS,
  alertCell,
  alertCellsByProject,
  alertOutcomeLabel,
  alertSentence,
  daysAgoPhrase,
  describeAlerts,
  describeRecording,
  FIRST_WARNING_CLAUSE,
  NO_ALERT_CELL,
  NO_RECORD_CLAUSE,
  NOTHING_NEW_TO_STORE,
  NOTHING_TO_REPORT,
  RECORDING_CLEARS,
  RECORDING_STORES_FLAGS,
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

  it("says a held record stands and when it was last reported", () => {
    expect(alertSentence(decideAlert(UNREADABLE, RECORD, "2026-11-27"))).toBe(
      "Flagged since Nov 25, 2026 and last reported 2 days ago, so the record stands until the figures can be read again.",
    );
  });

  it("does not read a held record as a warning already reported", () => {
    // Both are quiet outcomes and they say opposite things about today: one
    // compared a reading against the record, the other could not take one.
    const held = alertSentence(decideAlert(UNREADABLE, RECORD, "2026-11-27"));

    expect(held).not.toBe(
      alertSentence(decideAlert(READING, RECORD, "2026-11-27")),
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
      decideAlert(UNREADABLE, RECORD, "2026-12-02"),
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

  it("reads a held record as nothing new to say", () => {
    const cell = alertCell(decideAlert(UNREADABLE, RECORD, "2026-11-27"));

    expect(cell.label).toBe("Held");
    expect(cell.warning).toBe(false);
    expect(cell.sentence).not.toBeNull();
  });

  it("carries the outcome the cell was read from", () => {
    expect(alertCell(decideAlert(READING, RECORD, "2026-12-09")).outcome).toBe(
      "remind",
    );
  });
});

/** A decision with the given outcome, as a sweep would hand one over. */
function swept(
  projectId: string,
  reading: TodaysReading,
  record: StandingAlert | null,
  today = "2026-11-27",
): ProjectAlertDecision {
  return { projectId, decision: decideAlert(reading, record, today) };
}

describe("describeAlerts", () => {
  it("says there is nothing to report on an empty sweep", () => {
    expect(describeAlerts([])).toBe(NOTHING_TO_REPORT);
  });

  it("says there is nothing to report when nothing is flagged", () => {
    expect(describeAlerts([swept("prj_1", null, null)])).toBe(
      NOTHING_TO_REPORT,
    );
  });

  it("counts a single warning in the singular", () => {
    expect(describeAlerts([swept("prj_1", READING, null)])).toBe(
      "1 warning to report.",
    );
  });

  it("counts several warnings in the plural", () => {
    expect(
      describeAlerts([
        swept("prj_1", READING, null),
        swept("prj_2", READING, null),
      ]),
    ).toBe("2 warnings to report.");
  });

  it("reports the flags that have already been said", () => {
    expect(describeAlerts([swept("prj_1", READING, RECORD)])).toBe(
      "1 already reported.",
    );
  });

  it("puts the warnings before what has already been said", () => {
    expect(
      describeAlerts([
        swept("prj_1", READING, RECORD),
        swept("prj_2", READING, null),
      ]),
    ).toBe("1 warning to report, 1 already reported.");
  });

  it("puts the recoveries last", () => {
    expect(
      describeAlerts([
        swept("prj_1", READING, null),
        swept("prj_2", READING, RECORD),
        swept("prj_3", null, RECORD),
      ]),
    ).toBe("1 warning to report, 1 already reported, 1 recovered.");
  });

  it("counts several recoveries in the plural", () => {
    expect(
      describeAlerts([
        swept("prj_1", null, RECORD),
        swept("prj_2", null, RECORD),
      ]),
    ).toBe("2 recovered.");
  });

  it("counts a held record in the singular", () => {
    expect(describeAlerts([swept("prj_1", UNREADABLE, RECORD)])).toBe(
      "1 record held.",
    );
  });

  it("counts several held records in the plural", () => {
    expect(
      describeAlerts([
        swept("prj_1", UNREADABLE, RECORD),
        swept("prj_2", UNREADABLE, RECORD),
      ]),
    ).toBe("2 records held.");
  });

  it("holds its clause between what was reported and what recovered", () => {
    expect(
      describeAlerts([
        swept("prj_1", READING, null),
        swept("prj_2", READING, RECORD),
        swept("prj_3", UNREADABLE, RECORD),
        swept("prj_4", null, RECORD),
      ]),
    ).toBe(
      "1 warning to report, 1 already reported, 1 record held, 1 recovered.",
    );
  });

  it("does not count a held record as one already reported", () => {
    // Nothing was compared against it today, so saying it was reported would
    // claim a reading agreed with the record when none could be taken.
    expect(describeAlerts([swept("prj_1", UNREADABLE, RECORD)])).not.toBe(
      "1 already reported.",
    );
  });

  it("leaves an unreadable project with no record out of every count", () => {
    expect(describeAlerts([swept("prj_1", UNREADABLE, null)])).toBe(
      NOTHING_TO_REPORT,
    );
  });

  it("leaves unflagged projects out of every count", () => {
    expect(
      describeAlerts([
        swept("prj_1", READING, null),
        swept("prj_2", null, null),
        swept("prj_3", null, null),
      ]),
    ).toBe("1 warning to report.");
  });
});

describe("NO_ALERT_CELL", () => {
  it("reads as nothing to report", () => {
    expect(NO_ALERT_CELL).toEqual(alertCell(decideAlert(null, null, "2026-12-02")));
  });

  it("cannot be rewritten by whatever renders it", () => {
    expect(Object.isFrozen(NO_ALERT_CELL)).toBe(true);
  });
});

describe("alertCellsByProject", () => {
  it("is empty for an empty sweep", () => {
    expect(alertCellsByProject([]).size).toBe(0);
  });

  it("files each cell under the project it is about", () => {
    const cells = alertCellsByProject([
      swept("prj_1", READING, null),
      swept("prj_2", READING, RECORD),
    ]);

    expect(cells.get("prj_1")?.label).toBe("New");
    expect(cells.get("prj_2")?.label).toBe("Reported");
  });

  it("has nothing under a project the sweep did not cover", () => {
    expect(
      alertCellsByProject([swept("prj_1", READING, null)]).get("prj_2"),
    ).toBeUndefined();
  });
});

describe("describeRecording", () => {
  it("says what a press would store when something is flagged anew", () => {
    expect(describeRecording([swept("prj_1", READING, null)])).toContain(
      "not reported again tomorrow",
    );
  });

  it("says there is nothing to store when every flag is on record", () => {
    expect(describeRecording([swept("prj_1", READING, RECORD)])).toContain(
      "nothing new to store",
    );
  });

  it("says there is nothing to store for a studio with nothing flagged", () => {
    expect(describeRecording([swept("prj_1", null, null)])).toContain(
      "nothing new to store",
    );
  });

  it("says a record is about to come down after a recovery", () => {
    // Not the sentence about storing today's flags: nothing is flagged, so
    // the only write this press would make is the recovery.
    expect(describeRecording([swept("prj_1", null, RECORD)])).toBe(
      RECORDING_CLEARS,
    );
  });

  it("says what it would store when a warning and a recovery are both due", () => {
    expect(
      describeRecording([
        swept("prj_1", READING, null),
        swept("prj_2", null, RECORD),
      ]),
    ).toBe(RECORDING_STORES_FLAGS);
  });

  it("offers nothing to store for a held record on its own", () => {
    // A press would neither write it nor take it down, so there is nothing to
    // offer: the record stands either way.
    expect(describeRecording([swept("prj_1", UNREADABLE, RECORD)])).toBe(
      NOTHING_NEW_TO_STORE,
    );
  });
});
