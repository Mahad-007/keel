import { describe, expect, it } from "vitest";

import type { DigestEntry } from "./entry";
import { digestEntryBand } from "./rank";
import type { DigestMovement } from "./movement";

/** An entry with only the fields the ranking reads filled in. */
export function stub(fields: Partial<DigestEntry> = {}): DigestEntry {
  return {
    projectId: "prj_1",
    projectName: "Site rebuild",
    clientName: "Harbour Co",
    movement: "standing" as DigestMovement,
    band: "over",
    reason: "contract-overspent",
    blindSpot: null,
    contractValueCents: 1_000_000,
    burnedCents: 1_200_000,
    loggedMinutes: 7_200,
    consumedShare: 1.2,
    deliveredShare: 0.25,
    gap: 0.95,
    recordedBand: "over",
    recordedReason: "contract-overspent",
    firstReportedOn: "2026-10-12",
    lastReportedOn: "2026-11-30",
    reportedCount: 4,
    firstReportedInWeek: false,
    ...fields,
  };
}

describe("digestEntryBand", () => {
  it("uses this week's verdict where there is one", () => {
    expect(digestEntryBand(stub({ band: "watch", recordedBand: "over" }))).toBe(
      "watch",
    );
  });

  it("uses the record where this week has no verdict", () => {
    const unreadable = stub({
      movement: "unreadable",
      band: "unassessed",
      recordedBand: "over",
    });
    expect(digestEntryBand(unreadable)).toBe("over");
  });

  it("keeps a recovery on its healthy verdict rather than its record", () => {
    const recovered = stub({
      movement: "recovered",
      band: "healthy",
      recordedBand: "over",
    });
    expect(digestEntryBand(recovered)).toBe("healthy");
  });

  it("falls back to the live band where there is no record", () => {
    const orphan = stub({ band: "unstarted", recordedBand: null });
    expect(digestEntryBand(orphan)).toBe("unstarted");
  });
});
