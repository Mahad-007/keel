import { describe, expect, it } from "vitest";

import { fixtureEntry } from "./fixtures";
import { compareDigestEntries, rankDigestEntries } from "./rank";

describe("compareDigestEntries", () => {
  it("puts an over-scope project above a watched one", () => {
    const over = fixtureEntry({ band: "over" });
    const watched = fixtureEntry({ band: "watch", consumedShare: 0.85 });
    expect(compareDigestEntries(over, watched)).toBeLessThan(0);
  });

  it("puts a first warning above one already given, inside a band", () => {
    const raised = fixtureEntry({ movement: "raised", recordedBand: null });
    const standing = fixtureEntry({ movement: "standing" });
    expect(compareDigestEntries(raised, standing)).toBeLessThan(0);
  });

  it("puts a deterioration above a warning that says the same thing", () => {
    expect(
      compareDigestEntries(
        fixtureEntry({ movement: "worsened" }),
        fixtureEntry(),
      ),
    ).toBeLessThan(0);
  });

  it("puts every finding above a recovery", () => {
    const recovered = fixtureEntry({
      movement: "recovered",
      band: "healthy",
      consumedShare: 0.1,
    });
    const watched = fixtureEntry({ band: "watch", consumedShare: 0.85 });
    expect(compareDigestEntries(watched, recovered)).toBeLessThan(0);
  });

  it("ranks an unreadable record among the band it was last reported at", () => {
    const unreadable = fixtureEntry({
      movement: "unreadable",
      band: "unassessed",
      recordedBand: "over",
      consumedShare: null,
      gap: null,
    });
    const watched = fixtureEntry({ band: "watch", consumedShare: 0.85 });
    expect(compareDigestEntries(unreadable, watched)).toBeLessThan(0);
  });

  it("puts the bigger overspend first where the movement is the same", () => {
    const worse = fixtureEntry({ consumedShare: 1.6 });
    const bad = fixtureEntry({ consumedShare: 1.1 });
    expect(compareDigestEntries(worse, bad)).toBeLessThan(0);
  });

  it("puts the wider gap first where the consumed shares match", () => {
    const wider = fixtureEntry({ gap: 0.6 });
    const narrower = fixtureEntry({ gap: 0.2 });
    expect(compareDigestEntries(wider, narrower)).toBeLessThan(0);
  });

  it("sorts a figure that could not be read last within its band", () => {
    const unread = fixtureEntry({ consumedShare: null });
    const read = fixtureEntry({ consumedShare: 1.2 });
    expect(compareDigestEntries(unread, read)).toBeGreaterThan(0);
  });

  it("falls back to hours where neither share can be read", () => {
    const many = fixtureEntry({
      consumedShare: null,
      gap: null,
      loggedMinutes: 4_800,
    });
    const few = fixtureEntry({
      consumedShare: null,
      gap: null,
      loggedMinutes: 600,
    });
    expect(compareDigestEntries(many, few)).toBeLessThan(0);
  });

  it("reads alphabetically where every figure matches", () => {
    const harbour = fixtureEntry({ clientName: "Harbour Co" });
    const lantern = fixtureEntry({ clientName: "Lantern Studio" });
    expect(compareDigestEntries(harbour, lantern)).toBeLessThan(0);

    const alpha = fixtureEntry({ projectName: "Alpha" });
    const beta = fixtureEntry({ projectName: "Beta" });
    expect(compareDigestEntries(alpha, beta)).toBeLessThan(0);
  });

  it("gives two identically named projects a fixed order", () => {
    const first = fixtureEntry({ projectId: "prj_a" });
    const second = fixtureEntry({ projectId: "prj_b" });
    expect(compareDigestEntries(first, second)).toBeLessThan(0);
    expect(compareDigestEntries(second, first)).toBeGreaterThan(0);
  });

  it("calls an entry equal to itself", () => {
    expect(compareDigestEntries(fixtureEntry(), fixtureEntry())).toBe(0);
  });
});

describe("rankDigestEntries", () => {
  it("does not rearrange the list it was given", () => {
    const entries = [
      fixtureEntry({ projectId: "prj_b" }),
      fixtureEntry({ projectId: "prj_a" }),
    ];
    const ranked = rankDigestEntries(entries);

    expect(ranked.map((one) => one.projectId)).toEqual(["prj_a", "prj_b"]);
    expect(entries.map((one) => one.projectId)).toEqual(["prj_b", "prj_a"]);
  });

  it("ranks an empty list as an empty list", () => {
    expect(rankDigestEntries([])).toEqual([]);
  });
});
