import { describe, expect, it } from "vitest";

import type { OverageLine } from "./lines";
import { compareOverage, consumedOverage, rankOverage } from "./rank";

/** A ranked line, with the figures a test cares about overridable. */
function over(fields: Partial<OverageLine> = {}): OverageLine {
  return {
    deliverableId: "dlv_a",
    title: "Homepage build",
    delivered: false,
    estimatedMinutes: 240,
    loggedMinutes: 900,
    overrunMinutes: 660,
    overrunCents: 165_000,
    share: 0.5,
    ...fields,
  };
}

describe("consumedOverage", () => {
  it("keeps a line that ran past its estimate", () => {
    expect(consumedOverage(over())).toBe(true);
  });

  it("keeps a line that is over by a single minute", () => {
    expect(consumedOverage(over({ overrunMinutes: 1 }))).toBe(true);
  });

  it("drops a line sitting exactly on its estimate", () => {
    expect(consumedOverage(over({ overrunMinutes: 0 }))).toBe(false);
  });

  it("drops an unsized line, which has no overrun to rank", () => {
    expect(
      consumedOverage(
        over({ estimatedMinutes: 0, overrunMinutes: 0, overrunCents: 0 }),
      ),
    ).toBe(false);
  });
});

describe("compareOverage", () => {
  it("puts the line further over its estimate first", () => {
    expect(
      compareOverage(over({ overrunMinutes: 60 }), over({ overrunMinutes: 660 })),
    ).toBeGreaterThan(0);
  });

  it("ranks on minutes rather than on what they were valued at", () => {
    const cheaper = over({ overrunMinutes: 660, overrunCents: 0 });
    const dearer = over({ overrunMinutes: 60, overrunCents: 900_000 });
    expect(compareOverage(cheaper, dearer)).toBeLessThan(0);
  });

  it("breaks a tie on the line with more of the project in it", () => {
    const small = over({ overrunMinutes: 180, loggedMinutes: 420 });
    const large = over({ overrunMinutes: 180, loggedMinutes: 2_580 });
    expect(compareOverage(large, small)).toBeLessThan(0);
  });

  it("falls back to the title when both figures match", () => {
    const copy = over({ title: "Copy deck" });
    const homepage = over({ title: "Homepage build" });
    expect(compareOverage(homepage, copy)).toBeGreaterThan(0);
  });

  it("ignores case in the title, as every other list does", () => {
    const upper = over({ title: "Zephyr pass" });
    const lower = over({ title: "acme pass" });
    expect(compareOverage(lower, upper)).toBeLessThan(0);
  });

  it("falls back to the id when two lines share a title", () => {
    const first = over({ deliverableId: "dlv_a" });
    const second = over({ deliverableId: "dlv_b" });
    expect(compareOverage(first, second)).toBeLessThan(0);
    expect(compareOverage(second, first)).toBeGreaterThan(0);
  });

  it("calls one line equal to itself", () => {
    expect(compareOverage(over(), over())).toBe(0);
  });

  it("does not sort a finished line below an open one", () => {
    const done = over({ delivered: true });
    const open = over({ delivered: false });
    expect(compareOverage(done, open)).toBe(0);
  });
});

describe("rankOverage", () => {
  const copy = over({
    deliverableId: "dlv_copy",
    title: "Copy deck",
    overrunMinutes: 120,
  });
  const build = over({
    deliverableId: "dlv_build",
    title: "Homepage build",
    overrunMinutes: 660,
  });
  const inside = over({
    deliverableId: "dlv_inside",
    title: "Wireframes",
    overrunMinutes: 0,
  });

  it("puts the worst line at the top", () => {
    expect(rankOverage([copy, build]).map((line) => line.title)).toEqual([
      "Homepage build",
      "Copy deck",
    ]);
  });

  it("leaves out the lines that consumed none of it", () => {
    expect(rankOverage([copy, inside, build])).toHaveLength(2);
  });

  it("is empty when no line went over at all", () => {
    expect(rankOverage([inside])).toEqual([]);
  });

  it("is empty for a project with no scope list", () => {
    expect(rankOverage([])).toEqual([]);
  });

  it("does not reorder the list it was given", () => {
    const lines = [copy, build];
    rankOverage(lines);
    expect(lines.map((line) => line.title)).toEqual([
      "Copy deck",
      "Homepage build",
    ]);
  });
});
