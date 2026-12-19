import { describe, expect, it } from "vitest";

import { summariseBurn, type BurnSummary } from "@/lib/burn";
import { UNRATED, type EffectiveRate } from "@/lib/rates";
import type { ScopeLine } from "@/lib/scope";
import { DEFAULT_CREEP_THRESHOLDS } from "@/lib/scope-creep";

import {
  projectRemedySubject,
  projectScopeProgress,
} from "./remedy-subject";

/** The common case: a rate set on the project itself, $200 an hour. */
const AT_200: EffectiveRate = { cents: 20_000, source: "project" };

/** A burn summary built the way the overview panel builds one. */
function burn(
  loggedMinutes: number,
  contractedCents: number,
  rate: EffectiveRate = AT_200,
): BurnSummary {
  return summariseBurn(
    {
      entryCount: loggedMinutes === 0 ? 0 : 1,
      loggedMinutes,
      billableMinutes: loggedMinutes,
    },
    contractedCents,
    rate,
  );
}

/** One line of scope: an estimate in minutes and where it stands. */
function line(estimatedMinutes: number, delivered = false): ScopeLine {
  return { estimatedMinutes, status: delivered ? "done" : "pending" };
}

describe("projectScopeProgress", () => {
  it("splits the estimate into what is done and what the list comes to", () => {
    expect(
      projectScopeProgress([line(120, true), line(240), line(60)]),
    ).toEqual({
      deliveredMinutes: 120,
      totalMinutes: 420,
      unestimatedUndeliveredCount: 0,
    });
  });

  it("counts the open lines nobody has sized", () => {
    expect(
      projectScopeProgress([line(120, true), line(0), line(0)])
        .unestimatedUndeliveredCount,
    ).toBe(2);
  });

  it("does not count an unsized line that is already signed off", () => {
    expect(
      projectScopeProgress([line(0, true), line(120)])
        .unestimatedUndeliveredCount,
    ).toBe(0);
  });

  it("reads an empty list as nothing agreed and nothing done", () => {
    expect(projectScopeProgress([])).toEqual({
      deliveredMinutes: 0,
      totalMinutes: 0,
      unestimatedUndeliveredCount: 0,
    });
  });
});

describe("projectRemedySubject", () => {
  it("takes the money figures off the summary rather than dividing again", () => {
    const summary = burn(600, 1_000_000);
    const subject = projectRemedySubject(
      summary,
      [line(120, true), line(240)],
      DEFAULT_CREEP_THRESHOLDS,
    );

    expect(subject.contractedCents).toBe(1_000_000);
    expect(subject.burnedCents).toBe(summary.burnedCents);
    expect(subject.loggedMinutes).toBe(600);
    expect(subject.rate).toBe(summary.rate);
  });

  it("reads the project the way the banner's verdict reads it", () => {
    const summary = burn(600, 1_000_000);
    const subject = projectRemedySubject(
      summary,
      [line(120, true), line(240)],
      DEFAULT_CREEP_THRESHOLDS,
    );

    expect(subject.readings.consumedShare).toBe(summary.consumedShare);
    expect(subject.readings.deliveredShare).toBe(120 / 360);
    expect(subject.readings.burnValued).toBe(true);
  });

  it("carries a burn nobody could value as unvalued, not as nought", () => {
    const subject = projectRemedySubject(
      burn(600, 1_000_000, UNRATED),
      [line(120, true), line(240)],
      DEFAULT_CREEP_THRESHOLDS,
    );

    expect(subject.readings.burnValued).toBe(false);
    expect(subject.rate.source).toBe("none");
  });

  it("carries the thresholds it was handed rather than resolving its own", () => {
    const thresholds = {
      ...DEFAULT_CREEP_THRESHOLDS,
      nearlySpentShare: 0.65,
    };
    const subject = projectRemedySubject(burn(600, 1_000_000), [], thresholds);
    expect(subject.thresholds).toBe(thresholds);
  });

  it("carries the scope list as minutes", () => {
    const subject = projectRemedySubject(
      burn(600, 1_000_000),
      [line(120, true), line(240), line(0)],
      DEFAULT_CREEP_THRESHOLDS,
    );

    expect(subject.progress).toEqual({
      deliveredMinutes: 120,
      totalMinutes: 360,
      unestimatedUndeliveredCount: 1,
    });
  });
});
