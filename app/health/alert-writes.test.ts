import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RECORD_ALERTS_FAILED } from "@/lib/alerts/form";
import type { AlertDecision } from "@/lib/alerts/rules";
import type { ProjectAlertDecision } from "@/lib/alerts/sweep";
import { sweepProjectAlerts } from "@/lib/data/project-alerts";
import { HEALTH_PATH } from "@/lib/health/route";

import { writeRecordedAlerts } from "./alert-writes";

/**
 * A mocked sweep rather than a database. What the sweep decides is tested in
 * `lib/alerts/sweep.ts` and what it writes in `lib/data/project-alerts.ts`;
 * what this write adds is the day it is taken as of, the counts it reports
 * back, and what the reader is told when the sweep cannot run at all.
 */
vi.mock("@/lib/data/project-alerts", () => ({
  sweepProjectAlerts: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const swept = vi.mocked(sweepProjectAlerts);

/** A decision with only the fields these counts are read from. */
function decided(
  projectId: string,
  outcome: AlertDecision["outcome"],
): ProjectAlertDecision {
  return {
    projectId,
    decision: { outcome, reading: null, record: null, daysSince: null },
  };
}

/** Two warnings, one flag already on record, and one project recovered. */
const MIXED: ProjectAlertDecision[] = [
  decided("prj_harbour", "raise"),
  decided("prj_atlas", "restate"),
  decided("prj_quay", "suppress"),
  decided("prj_mill", "withdraw"),
  decided("prj_fen", "none"),
];

beforeEach(() => {
  vi.clearAllMocks();
  swept.mockResolvedValue({ decisions: MIXED, on: "2026-12-02" });
});

describe("recording the studio's warnings", () => {
  it("reports how many warnings were written down", async () => {
    const state = await writeRecordedAlerts(
      { recorded: null, formError: null },
      new FormData(),
    );

    // The raise and the restate. The suppressed flag is not a warning given
    // today, which is the whole point of the record it was suppressed against.
    expect(state.recorded?.warnings).toBe(2);
    expect(state.formError).toBeNull();
  });

  it("reports how many records came down after a recovery", async () => {
    const state = await writeRecordedAlerts(
      { recorded: null, formError: null },
      new FormData(),
    );

    expect(state.recorded?.withdrawn).toBe(1);
  });

  it("reports the day the sweep decided, not a second reading of the clock", async () => {
    const state = await writeRecordedAlerts(
      { recorded: null, formError: null },
      new FormData(),
    );

    expect(state.recorded?.on).toBe("2026-12-02");
  });

  it("stamps the press with the moment it happened, not the day", async () => {
    const state = await writeRecordedAlerts(
      { recorded: null, formError: null },
      new FormData(),
    );
    const at = state.recorded?.at ?? "";

    // The key the live region is rendered under. A day would be the same
    // string on both presses of a morning, and the second press — which is
    // the one that reports nothing happened — would go unannounced.
    expect(new Date(at).toISOString()).toBe(at);
    expect(at).not.toBe(state.recorded?.on);
  });

  it("sweeps as of a calendar date", async () => {
    await writeRecordedAlerts({ recorded: null, formError: null }, new FormData());

    expect(swept).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });
});

describe("the page the press was made from", () => {
  it("is revalidated, so the alert column shows what was just recorded", async () => {
    await writeRecordedAlerts({ recorded: null, formError: null }, new FormData());

    expect(revalidatePath).toHaveBeenCalledWith(HEALTH_PATH);
  });
});

describe("a press with nothing left to record", () => {
  beforeEach(() => {
    // The second press of a morning: every flag on the table is on record
    // already, and the rest of the studio was never flagged.
    swept.mockResolvedValue({
      decisions: [
        decided("prj_quay", "suppress"),
        decided("prj_fen", "none"),
      ],
      on: "2026-12-02",
    });
  });

  it("reports both counts at nought rather than failing", async () => {
    const state = await writeRecordedAlerts(
      { recorded: null, formError: null },
      new FormData(),
    );

    expect(state.recorded).toMatchObject({ warnings: 0, withdrawn: 0 });
    expect(state.formError).toBeNull();
  });
});

describe("a sweep that could not be run at all", () => {
  beforeEach(() => {
    swept.mockRejectedValue(new Error("database is locked"));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("tells the reader nothing was recorded", async () => {
    const state = await writeRecordedAlerts(
      { recorded: null, formError: null },
      new FormData(),
    );

    expect(state.formError).toBe(RECORD_ALERTS_FAILED);
    expect(state.recorded).toBeNull();
  });

  it("re-reads the page anyway, because the sweep is not a transaction", async () => {
    // A sweep that fails halfway has recorded the warnings it got to. Leaving
    // the column showing "New" against them would invite a second press that
    // genuinely records nothing.
    await writeRecordedAlerts({ recorded: null, formError: null }, new FormData());

    expect(revalidatePath).toHaveBeenCalledWith(HEALTH_PATH);
  });

  it("keeps the driver's error in the log, where it can be acted on", async () => {
    await writeRecordedAlerts({ recorded: null, formError: null }, new FormData());

    expect(console.error).toHaveBeenCalled();
  });
});
