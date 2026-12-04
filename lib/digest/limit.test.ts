import { describe, expect, it } from "vitest";

import type { DigestEntry } from "./entry";
import { fixtureEntry } from "./fixtures";
import { DIGEST_ENTRY_LIMIT, limitDigestEntries } from "./limit";

/** A list of entries distinguishable only by id, already in order. */
function ranked(count: number): DigestEntry[] {
  return Array.from({ length: count }, (_unused, index) =>
    fixtureEntry({ projectId: `prj_${index}` }),
  );
}

describe("limitDigestEntries", () => {
  it("lists a short digest whole and omits nothing", () => {
    const entries = ranked(3);
    const limited = limitDigestEntries(entries, 12);

    expect(limited.listed).toEqual(entries);
    expect(limited.omitted).toBe(0);
  });

  it("lists exactly the limit without omitting anything", () => {
    const limited = limitDigestEntries(ranked(4), 4);

    expect(limited.listed).toHaveLength(4);
    expect(limited.omitted).toBe(0);
  });

  it("keeps the worst and counts the rest", () => {
    const limited = limitDigestEntries(ranked(10), 4);

    expect(limited.listed.map((one) => one.projectId)).toEqual([
      "prj_0",
      "prj_1",
      "prj_2",
      "prj_3",
    ]);
    expect(limited.omitted).toBe(6);
  });

  it("does not rearrange or shorten the list it was given", () => {
    const entries = ranked(5);
    limitDigestEntries(entries, 2);

    expect(entries).toHaveLength(5);
  });

  it("lists nothing out of an empty digest", () => {
    const limited = limitDigestEntries([], 12);

    expect(limited.listed).toEqual([]);
    expect(limited.omitted).toBe(0);
  });

  it("lists nothing and omits everything at a limit of nought", () => {
    const limited = limitDigestEntries(ranked(3), 0);

    expect(limited.listed).toEqual([]);
    expect(limited.omitted).toBe(3);
  });

  it("does not send the best news at a mistyped negative limit", () => {
    // `slice(0, -1)` would drop the worst entry and keep the rest, which is
    // the opposite of what a cap is for.
    const limited = limitDigestEntries(ranked(3), -1);

    expect(limited.listed).toEqual([]);
    expect(limited.omitted).toBe(3);
  });

  it("defaults to a dozen lines", () => {
    expect(DIGEST_ENTRY_LIMIT).toBe(12);
    expect(limitDigestEntries(ranked(20)).listed).toHaveLength(12);
    expect(limitDigestEntries(ranked(20)).omitted).toBe(8);
  });
});

describe("limitDigestEntries at a limit that is not a count of lines", () => {
  it("lists nothing rather than omitting half a project", () => {
    const limited = limitDigestEntries(ranked(6), 2.5);

    expect(limited.listed).toEqual([]);
    expect(limited.omitted).toBe(6);
  });

  it("lists nothing at a limit that is not a number", () => {
    // `NaN` is neither below one nor above it, so a guard written the other
    // way round would have let it through and omitted `NaN` projects — which
    // is a figure the digest would have printed in its own message.
    const limited = limitDigestEntries(ranked(3), Number.NaN);

    expect(limited.listed).toEqual([]);
    expect(limited.omitted).toBe(3);
  });

  it("never omits a count that is not what it left out", () => {
    for (const limit of [-1, 0, 1, 3, 12, 100]) {
      const limited = limitDigestEntries(ranked(6), limit);
      expect(limited.omitted).toBe(6 - limited.listed.length);
    }
  });
});
