import { describe, expect, it } from "vitest";

import {
  countByMovement,
  countDigestFindings,
  countDigestNews,
  countFirstReportedInWeek,
} from "./counts";
import type { DigestEntry } from "./entry";
import { fixtureEntry } from "./fixtures";
import { DIGEST_MOVEMENTS, type DigestMovement } from "./movement";

/** An entry whose movement and week are the only fields the counts read. */
function entry(
  movement: DigestMovement,
  firstReportedInWeek = false,
): DigestEntry {
  return fixtureEntry({ movement, firstReportedInWeek });
}

describe("countByMovement", () => {
  it("counts every movement, including the ones at nought", () => {
    const counts = countByMovement([entry("raised"), entry("raised")]);

    expect(counts.raised).toBe(2);
    expect(counts.standing).toBe(0);
    expect(Object.keys(counts).sort()).toEqual([...DIGEST_MOVEMENTS].sort());
  });

  it("counts an empty digest as nought of everything", () => {
    const counts = countByMovement([]);

    for (const movement of DIGEST_MOVEMENTS) {
      expect(counts[movement]).toBe(0);
    }
  });

  it("files each entry under its own movement", () => {
    const counts = countByMovement([
      entry("raised"),
      entry("worsened"),
      entry("standing"),
      entry("standing"),
      entry("recovered"),
    ]);

    expect(counts.raised).toBe(1);
    expect(counts.worsened).toBe(1);
    expect(counts.changed).toBe(0);
    expect(counts.standing).toBe(2);
    expect(counts.unreadable).toBe(0);
    expect(counts.recovered).toBe(1);
  });
});

describe("countDigestFindings", () => {
  it("leaves the recoveries out, so the figure matches the problems", () => {
    const entries = [entry("raised"), entry("standing"), entry("recovered")];
    expect(countDigestFindings(entries)).toBe(2);
    expect(entries).toHaveLength(3);
  });

  it("counts a record whose figures went missing as a problem", () => {
    expect(countDigestFindings([entry("unreadable")])).toBe(1);
  });

  it("counts nothing in an empty digest", () => {
    expect(countDigestFindings([])).toBe(0);
  });
});

describe("countDigestNews", () => {
  it("leaves the standing warnings out", () => {
    const entries = [entry("raised"), entry("standing"), entry("standing")];
    expect(countDigestNews(entries)).toBe(1);
  });

  it("counts a recovery as news", () => {
    expect(countDigestNews([entry("recovered")])).toBe(1);
  });

  it("reports nothing new in a week of standing warnings", () => {
    expect(countDigestNews([entry("standing"), entry("standing")])).toBe(0);
  });
});

describe("countFirstReportedInWeek", () => {
  it("counts the entries whose warning started inside the week", () => {
    const entries = [
      entry("standing", true),
      entry("worsened", true),
      entry("standing", false),
      entry("raised", false),
    ];
    expect(countFirstReportedInWeek(entries)).toBe(2);
  });

  it("does not count a first warning, which has never been reported", () => {
    expect(countFirstReportedInWeek([entry("raised")])).toBe(0);
  });

  it("does not count a project that was flagged and fixed in the same week", () => {
    // Otherwise a digest could say "nothing at risk, 1 first reported this
    // week" and leave the reader unable to reconcile the two figures.
    const entries = [entry("recovered", true), entry("standing", true)];

    expect(countFirstReportedInWeek(entries)).toBe(1);
    expect(countFirstReportedInWeek(entries)).toBeLessThanOrEqual(
      countDigestFindings(entries),
    );
  });
});
