import { describe, expect, it } from "vitest";

import type { AlertOutcome } from "@/lib/alerts/outcome";
import {
  UNREADABLE,
  type AlertReading,
  type TodaysReading,
} from "@/lib/alerts/reading";
import { decideAlert } from "@/lib/alerts/rules";
import type { StandingAlert } from "@/lib/alerts/standing";

import {
  classifyDigestMovement,
  DIGEST_MOVEMENTS,
  digestMovementRank,
  isDigestDevelopment,
  isDigestFinding,
  isDigestNews,
  type DigestMovement,
} from "./movement";

describe("DIGEST_MOVEMENTS", () => {
  it("names each movement once", () => {
    expect(new Set(DIGEST_MOVEMENTS).size).toBe(DIGEST_MOVEMENTS.length);
  });

  it("leads with the first warning and ends with the good news", () => {
    expect(DIGEST_MOVEMENTS[0]).toBe("raised");
    expect(DIGEST_MOVEMENTS[DIGEST_MOVEMENTS.length - 1]).toBe("recovered");
  });
});

describe("digestMovementRank", () => {
  it("ranks every movement, worst news first", () => {
    const ranks = DIGEST_MOVEMENTS.map(digestMovementRank);
    expect(ranks).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("puts a first warning above a warning already given", () => {
    expect(digestMovementRank("raised")).toBeLessThan(
      digestMovementRank("standing"),
    );
  });

  it("puts a deterioration above a change that is no worse", () => {
    expect(digestMovementRank("worsened")).toBeLessThan(
      digestMovementRank("changed"),
    );
  });

  it("puts every finding above a recovery", () => {
    const findings: DigestMovement[] = [
      "raised",
      "worsened",
      "changed",
      "standing",
      "unreadable",
    ];
    for (const movement of findings) {
      expect(digestMovementRank(movement)).toBeLessThan(
        digestMovementRank("recovered"),
      );
    }
  });

  it("never answers -1, which would sort above the first warning", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(digestMovementRank(movement)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("isDigestFinding", () => {
  it("counts every movement but a recovery as a project to worry about", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(isDigestFinding(movement)).toBe(movement !== "recovered");
    }
  });

  it("counts a warning already reported, which is still an overspend", () => {
    expect(isDigestFinding("standing")).toBe(true);
  });

  it("counts a record whose figures went missing", () => {
    expect(isDigestFinding("unreadable")).toBe(true);
  });
});

describe("isDigestNews", () => {
  it("treats a warning that says what the record says as nothing new", () => {
    expect(isDigestNews("standing")).toBe(false);
  });

  it("treats a recovery as news even though it is not a finding", () => {
    expect(isDigestNews("recovered")).toBe(true);
    expect(isDigestFinding("recovered")).toBe(false);
  });

  it("treats figures that stopped being readable as news", () => {
    expect(isDigestNews("unreadable")).toBe(true);
  });

  it("treats the three changes as news", () => {
    expect(isDigestNews("raised")).toBe(true);
    expect(isDigestNews("worsened")).toBe(true);
    expect(isDigestNews("changed")).toBe(true);
  });
});

/** A warning on record, with only the two compared fields that matter set. */
function record(fields: Partial<StandingAlert> = {}): StandingAlert {
  return {
    band: "watch",
    reason: "contract-nearly-spent",
    firstWarnedOn: "2026-11-02",
    lastWarnedOn: "2026-11-16",
    warnedCount: 3,
    ...fields,
  };
}

describe("classifyDigestMovement", () => {
  it("raises a flagged project with nothing on record", () => {
    const reading: AlertReading = {
      band: "over",
      reason: "contract-overspent",
    };
    expect(classifyDigestMovement(reading, null)).toBe("raised");
  });

  it("calls a project standing when the warning says what the record says", () => {
    const reading: AlertReading = {
      band: "watch",
      reason: "contract-nearly-spent",
    };
    expect(classifyDigestMovement(reading, record())).toBe("standing");
  });

  it("calls it worsened when the band has got worse", () => {
    const reading: AlertReading = {
      band: "over",
      reason: "contract-overspent",
    };
    expect(classifyDigestMovement(reading, record())).toBe("worsened");
  });

  it("calls it changed when the reason moved inside the band", () => {
    const reading: AlertReading = {
      band: "watch",
      reason: "burn-ahead-of-delivery",
    };
    expect(classifyDigestMovement(reading, record())).toBe("changed");
  });

  it("calls it changed when the verdict eased but is still a finding", () => {
    const reading: AlertReading = {
      band: "watch",
      reason: "contract-nearly-spent",
    };
    const wasOver = record({ band: "over", reason: "contract-overspent" });
    expect(classifyDigestMovement(reading, wasOver)).toBe("changed");
  });

  it("treats a reason appearing where the record had none as changed", () => {
    const reading: AlertReading = {
      band: "watch",
      reason: "contract-nearly-spent",
    };
    expect(classifyDigestMovement(reading, record({ reason: null }))).toBe(
      "changed",
    );
  });
});

describe("classifyDigestMovement without a finding", () => {
  it("reports a recovery when a record stands and nothing is flagged", () => {
    expect(classifyDigestMovement(null, record())).toBe("recovered");
  });

  it("has nothing to report about a healthy project nobody warned about", () => {
    expect(classifyDigestMovement(null, null)).toBeNull();
  });

  it("holds a record whose figures could not be read this week", () => {
    expect(classifyDigestMovement(UNREADABLE, record())).toBe("unreadable");
  });

  it("has nothing to report about an unreadable project with no record", () => {
    // A project with no contract value is a form to fill in rather than a
    // risk, and the digest counts those separately from its entries.
    expect(classifyDigestMovement(UNREADABLE, null)).toBeNull();
  });

  it("does not read an unreadable project as a recovery", () => {
    // The mistake worth naming: a project whose price was cleared overnight
    // has not come good, and reporting it as recovered would take a standing
    // warning off the digest on the week its figures stopped working.
    expect(classifyDigestMovement(UNREADABLE, record())).not.toBe("recovered");
  });
});

describe("isDigestDevelopment", () => {
  it("counts the four movements that are news and still findings", () => {
    expect(DIGEST_MOVEMENTS.filter(isDigestDevelopment)).toEqual([
      "raised",
      "worsened",
      "changed",
      "unreadable",
    ]);
  });

  it("leaves out a warning that says what the record says", () => {
    expect(isDigestDevelopment("standing")).toBe(false);
  });

  it("leaves out a recovery, which is news and not a finding", () => {
    expect(isDigestDevelopment("recovered")).toBe(false);
    expect(isDigestNews("recovered")).toBe(true);
  });

  it("is exactly news and finding together", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(isDigestDevelopment(movement)).toBe(
        isDigestNews(movement) && isDigestFinding(movement),
      );
    }
  });
});

/**
 * The digest's movements and the alert machinery's outcomes are two
 * classifications of the same pair, and neither is written in terms of the
 * other.
 *
 * They are kept apart deliberately. `decideAlert` splits `remind` from
 * `suppress`, which needs the day and a staleness setting the digest has no
 * use for; the digest splits `worsened` from `changed`, which `AlertOutcome`
 * does not distinguish. Mapping either onto the other would mean handing
 * `decideAlert` a date to discard and a "reminders off" setting as a
 * classification lever, which is a rule used as a switch.
 *
 * What the separation costs is that nothing stops the two ladders drifting —
 * and the digest claims outright that what it calls worse is what the health
 * page's alert column calls worse. So the agreement is pinned here instead of
 * in the code: every combination of reading and record is classified both
 * ways and checked against the one mapping between them.
 */
const MOVEMENT_FOR_OUTCOME: Record<
  AlertOutcome,
  readonly (DigestMovement | null)[]
> = {
  none: [null],
  hold: ["unreadable"],
  withdraw: ["recovered"],
  raise: ["raised"],
  remind: ["standing"],
  suppress: ["standing"],
  restate: ["worsened", "changed"],
};

describe("classifyDigestMovement agrees with decideAlert", () => {
  const readings: TodaysReading[] = [
    UNREADABLE,
    null,
    { band: "over", reason: "contract-overspent" },
    { band: "watch", reason: "contract-nearly-spent" },
    { band: "watch", reason: "burn-ahead-of-delivery" },
    { band: "over", reason: null },
  ];
  const records: (StandingAlert | null)[] = [
    null,
    record({ band: "over", reason: "contract-overspent" }),
    record({ band: "watch", reason: "contract-nearly-spent" }),
    record({ band: "watch", reason: "burn-ahead-of-delivery" }),
    record({ band: "over", reason: null }),
    // Dated inside the fortnight, so a matching warning is suppressed rather
    // than repeated. Both map to `standing`, which is the whole reason the
    // digest needs neither the day nor the staleness setting.
    record({
      band: "over",
      reason: "contract-overspent",
      lastWarnedOn: "2026-12-05",
    }),
  ];

  it("maps every combination onto the outcome the sweep reaches", () => {
    for (const reading of readings) {
      for (const standing of records) {
        const { outcome } = decideAlert(reading, standing, "2026-12-07");
        expect(MOVEMENT_FOR_OUTCOME[outcome]).toContain(
          classifyDigestMovement(reading, standing),
        );
      }
    }
  });

  it("covers both halves of the one outcome that splits in two", () => {
    const worse = classifyDigestMovement(
      { band: "over", reason: "contract-overspent" },
      record({ band: "watch", reason: "contract-nearly-spent" }),
    );
    const sideways = classifyDigestMovement(
      { band: "watch", reason: "burn-ahead-of-delivery" },
      record({ band: "watch", reason: "contract-nearly-spent" }),
    );

    expect(worse).toBe("worsened");
    expect(sideways).toBe("changed");
    expect(MOVEMENT_FOR_OUTCOME.restate).toEqual(["worsened", "changed"]);
  });

  it("reaches all seven outcomes, so none of the mapping is untested", () => {
    const reached = new Set<AlertOutcome>();
    for (const reading of readings) {
      for (const standing of records) {
        reached.add(decideAlert(reading, standing, "2026-12-07").outcome);
      }
    }

    expect([...reached].sort()).toEqual([
      "hold",
      "none",
      "raise",
      "remind",
      "restate",
      "suppress",
      "withdraw",
    ]);
  });
});
