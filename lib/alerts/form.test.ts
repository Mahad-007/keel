import { describe, expect, it } from "vitest";

import {
  failedRecordAlertsState,
  INITIAL_RECORD_ALERTS_STATE,
  NOTHING_RECORDED,
  RECORD_ALERTS_FAILED,
  recordedAlertsNotice,
  recordedAlertsState,
  type RecordedAlerts,
} from "./form";

/** A press that recorded one warning on the second of December. */
const RECORDED: RecordedAlerts = {
  on: "2026-12-02",
  warnings: 1,
  withdrawn: 0,
  at: "2026-12-02T09:00:00.000Z",
};

describe("INITIAL_RECORD_ALERTS_STATE", () => {
  it("has nothing recorded and nothing wrong", () => {
    expect(INITIAL_RECORD_ALERTS_STATE.recorded).toBeNull();
    expect(INITIAL_RECORD_ALERTS_STATE.formError).toBeNull();
  });

  it("cannot be rewritten by whatever renders it", () => {
    expect(Object.isFrozen(INITIAL_RECORD_ALERTS_STATE)).toBe(true);
  });
});

describe("recordedAlertsState", () => {
  it("carries what the press recorded and reports no problem", () => {
    const state = recordedAlertsState(RECORDED);

    expect(state.recorded).toEqual(RECORDED);
    expect(state.formError).toBeNull();
  });
});

describe("failedRecordAlertsState", () => {
  it("reports the problem and records nothing", () => {
    const state = failedRecordAlertsState(RECORD_ALERTS_FAILED);

    expect(state.recorded).toBeNull();
    expect(state.formError).toBe(RECORD_ALERTS_FAILED);
  });
});

describe("recordedAlertsNotice", () => {
  it("says nothing before the first press", () => {
    expect(recordedAlertsNotice(INITIAL_RECORD_ALERTS_STATE)).toBeNull();
  });

  it("says nothing was recorded when there was nothing to record", () => {
    expect(
      recordedAlertsNotice(
        recordedAlertsState({ ...RECORDED, warnings: 0, withdrawn: 0 }),
      ),
    ).toBe(NOTHING_RECORDED);
  });

  it("counts one warning in the singular", () => {
    expect(recordedAlertsNotice(recordedAlertsState(RECORDED))).toBe(
      "Recorded 1 warning.",
    );
  });

  it("counts several warnings in the plural", () => {
    expect(
      recordedAlertsNotice(recordedAlertsState({ ...RECORDED, warnings: 3 })),
    ).toBe("Recorded 3 warnings.");
  });

  it("starts the sentence when only records came down", () => {
    expect(
      recordedAlertsNotice(
        recordedAlertsState({ ...RECORDED, warnings: 0, withdrawn: 1 }),
      ),
    ).toBe("Took 1 record down.");
  });

  it("counts several records taken down in the plural", () => {
    expect(
      recordedAlertsNotice(
        recordedAlertsState({ ...RECORDED, warnings: 0, withdrawn: 2 }),
      ),
    ).toBe("Took 2 records down.");
  });

  it("reports both halves of a press that did both", () => {
    expect(
      recordedAlertsNotice(
        recordedAlertsState({ ...RECORDED, warnings: 2, withdrawn: 1 }),
      ),
    ).toBe("Recorded 2 warnings and took 1 record down.");
  });

  it("says nothing about a press that failed", () => {
    expect(
      recordedAlertsNotice(failedRecordAlertsState(RECORD_ALERTS_FAILED)),
    ).toBeNull();
  });
});
