import { describe, expect, it } from "vitest";

import type { DigestEntry } from "./entry";
import {
  compareDigestEntries,
  digestEntryBand,
  rankDigestEntries,
} from "./rank";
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

describe("compareDigestEntries", () => {
  it("puts an over-scope project above a watched one", () => {
    const over = stub({ band: "over" });
    const watched = stub({ band: "watch", consumedShare: 0.85 });
    expect(compareDigestEntries(over, watched)).toBeLessThan(0);
  });

  it("puts a first warning above one already given, inside a band", () => {
    const raised = stub({ movement: "raised", recordedBand: null });
    const standing = stub({ movement: "standing" });
    expect(compareDigestEntries(raised, standing)).toBeLessThan(0);
  });

  it("puts a deterioration above a warning that says the same thing", () => {
    expect(
      compareDigestEntries(stub({ movement: "worsened" }), stub()),
    ).toBeLessThan(0);
  });

  it("puts every finding above a recovery", () => {
    const recovered = stub({
      movement: "recovered",
      band: "healthy",
      consumedShare: 0.1,
    });
    const watched = stub({ band: "watch", consumedShare: 0.85 });
    expect(compareDigestEntries(watched, recovered)).toBeLessThan(0);
  });

  it("ranks an unreadable record among the band it was last reported at", () => {
    const unreadable = stub({
      movement: "unreadable",
      band: "unassessed",
      recordedBand: "over",
      consumedShare: null,
      gap: null,
    });
    const watched = stub({ band: "watch", consumedShare: 0.85 });
    expect(compareDigestEntries(unreadable, watched)).toBeLessThan(0);
  });

  it("puts the bigger overspend first where the movement is the same", () => {
    const worse = stub({ consumedShare: 1.6 });
    const bad = stub({ consumedShare: 1.1 });
    expect(compareDigestEntries(worse, bad)).toBeLessThan(0);
  });

  it("puts the wider gap first where the consumed shares match", () => {
    const wider = stub({ gap: 0.6 });
    const narrower = stub({ gap: 0.2 });
    expect(compareDigestEntries(wider, narrower)).toBeLessThan(0);
  });

  it("sorts a figure that could not be read last within its band", () => {
    const unread = stub({ consumedShare: null });
    const read = stub({ consumedShare: 1.2 });
    expect(compareDigestEntries(unread, read)).toBeGreaterThan(0);
  });

  it("falls back to hours where neither share can be read", () => {
    const many = stub({ consumedShare: null, gap: null, loggedMinutes: 4_800 });
    const few = stub({ consumedShare: null, gap: null, loggedMinutes: 600 });
    expect(compareDigestEntries(many, few)).toBeLessThan(0);
  });

  it("reads alphabetically where every figure matches", () => {
    const harbour = stub({ clientName: "Harbour Co" });
    const lantern = stub({ clientName: "Lantern Studio" });
    expect(compareDigestEntries(harbour, lantern)).toBeLessThan(0);

    const alpha = stub({ projectName: "Alpha" });
    const beta = stub({ projectName: "Beta" });
    expect(compareDigestEntries(alpha, beta)).toBeLessThan(0);
  });

  it("gives two identically named projects a fixed order", () => {
    const first = stub({ projectId: "prj_a" });
    const second = stub({ projectId: "prj_b" });
    expect(compareDigestEntries(first, second)).toBeLessThan(0);
    expect(compareDigestEntries(second, first)).toBeGreaterThan(0);
  });

  it("calls an entry equal to itself", () => {
    expect(compareDigestEntries(stub(), stub())).toBe(0);
  });
});

describe("rankDigestEntries", () => {
  it("does not rearrange the list it was given", () => {
    const entries = [stub({ projectId: "prj_b" }), stub({ projectId: "prj_a" })];
    const ranked = rankDigestEntries(entries);

    expect(ranked.map((one) => one.projectId)).toEqual(["prj_a", "prj_b"]);
    expect(entries.map((one) => one.projectId)).toEqual(["prj_b", "prj_a"]);
  });

  it("ranks an empty list as an empty list", () => {
    expect(rankDigestEntries([])).toEqual([]);
  });
});
