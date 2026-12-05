import { describe, expect, it } from "vitest";

import {
  BLIND_SPOT_CLAUSE,
  NO_FIGURE,
  REASON_CLAUSE,
} from "@/lib/health/words";
import { NO_CONTRACT_VALUE_LABEL } from "@/lib/projects/detail";

import { fixtureEntry } from "./fixtures";
import {
  describeRecordedWarning,
  DIGEST_FIGURE_LABELS,
} from "./words";
import {
  digestBurned,
  digestCaveat,
  digestContracted,
  digestFigures,
  digestReasonClause,
  digestRecordClause,
} from "./reading";

describe("digestBurned", () => {
  it("prints the money the hours came to", () => {
    expect(digestBurned(fixtureEntry({ burnedCents: 1_200_000 }))).toBe(
      "$12,000.00",
    );
  });

  it("prints a dash where no rate valued the hours", () => {
    // Not "$0.00", which is what the arithmetic says and the most reassuring
    // thing this message could get wrong about eighty logged hours.
    const entry = fixtureEntry({ burnedCents: null, loggedMinutes: 4800 });
    expect(digestBurned(entry)).toBe(NO_FIGURE);
  });

  it("prints a valued nought as nought, which is a measurement", () => {
    const entry = fixtureEntry({ burnedCents: 0, loggedMinutes: 0 });
    expect(digestBurned(entry)).toBe("$0.00");
  });
});

describe("digestContracted", () => {
  it("prints the price the engagement was agreed for", () => {
    expect(
      digestContracted(fixtureEntry({ contractValueCents: 800_000 })),
    ).toBe("$8,000.00");
  });

  it("says the price is not set rather than printing a dash", () => {
    // A dash means a figure could not be read. This is a field somebody has
    // not filled in, which is the whole explanation of an unreadable line.
    expect(digestContracted(fixtureEntry({ contractValueCents: 0 }))).toBe(
      NO_CONTRACT_VALUE_LABEL,
    );
  });

  it("prints a negative price, which is a row somebody should see", () => {
    expect(
      digestContracted(fixtureEntry({ contractValueCents: -100 })),
    ).toBe("-$1.00");
  });
});

describe("digestFigures", () => {
  const FIGURES = digestFigures(
    fixtureEntry({
      contractValueCents: 1_000_000,
      burnedCents: 1_200_000,
      loggedMinutes: 7200,
      consumedShare: 1.2,
      deliveredShare: 0.25,
      gap: 0.95,
    }),
  );

  it("names the six figures in the order a reader asks for them", () => {
    expect(FIGURES.map((figure) => figure.label)).toEqual([
      DIGEST_FIGURE_LABELS.contracted,
      DIGEST_FIGURE_LABELS.burned,
      DIGEST_FIGURE_LABELS.logged,
      DIGEST_FIGURE_LABELS.consumed,
      DIGEST_FIGURE_LABELS.delivered,
      DIGEST_FIGURE_LABELS.gap,
    ]);
  });

  it("writes the money, the hours, the shares and the gap", () => {
    expect(FIGURES.map((figure) => figure.value)).toEqual([
      "$10,000.00",
      "$12,000.00",
      "120h",
      "120%",
      "25%",
      "95 points",
    ]);
  });

  it("still carries six figures when none of them can be read", () => {
    // A line with five figures where every other line has six makes a reader
    // count rather than read.
    const unreadable = digestFigures(
      fixtureEntry({
        contractValueCents: 0,
        burnedCents: null,
        loggedMinutes: 3600,
        consumedShare: null,
        deliveredShare: null,
        gap: null,
      }),
    );

    expect(unreadable).toHaveLength(6);
    expect(unreadable.map((figure) => figure.value)).toEqual([
      NO_CONTRACT_VALUE_LABEL,
      NO_FIGURE,
      "60h",
      NO_FIGURE,
      NO_FIGURE,
      NO_FIGURE,
    ]);
  });
});

describe("digestReasonClause", () => {
  it("names this week's comparison where there is one", () => {
    const entry = fixtureEntry({
      movement: "raised",
      reason: "burn-far-ahead-of-delivery",
      recordedReason: null,
    });

    expect(digestReasonClause(entry)).toBe(
      REASON_CLAUSE["burn-far-ahead-of-delivery"],
    );
  });

  it("prefers this week's comparison over the record's", () => {
    const entry = fixtureEntry({
      movement: "worsened",
      reason: "contract-overspent",
      recordedReason: "contract-nearly-spent",
    });

    expect(digestReasonClause(entry)).toBe(
      REASON_CLAUSE["contract-overspent"],
    );
  });

  it("falls back to the record when the figures could not be read", () => {
    // The verdict on such a line is the record's too, so the clause under it
    // has to be, or the reader is shown a warning they cannot account for.
    const entry = fixtureEntry({
      movement: "unreadable",
      reason: null,
      recordedReason: "contract-overspent",
    });

    expect(digestReasonClause(entry)).toBe(
      REASON_CLAUSE["contract-overspent"],
    );
  });

  it("names nothing on a recovery, whose verdict is not a finding", () => {
    // "Burn has passed the contract value" under an on-track verdict would be
    // the one good-news line in the message reading as an alarm.
    const entry = fixtureEntry({
      movement: "recovered",
      band: "healthy",
      reason: null,
      recordedReason: "contract-nearly-spent",
    });

    expect(digestReasonClause(entry)).toBeNull();
  });

  it("names nothing where neither this week nor the record has a reason", () => {
    const entry = fixtureEntry({
      movement: "standing",
      reason: null,
      recordedReason: null,
    });

    expect(digestReasonClause(entry)).toBeNull();
  });
});

describe("digestRecordClause", () => {
  const RECORDED = {
    recordedBand: "watch",
    recordedReason: "contract-nearly-spent",
  } as const;

  it("says what a deteriorating project was flagged as before", () => {
    const entry = fixtureEntry({ movement: "worsened", ...RECORDED });

    expect(digestRecordClause(entry)).toBe(
      describeRecordedWarning("watch", "contract-nearly-spent"),
    );
  });

  it("says what a recovered project came back from", () => {
    // The only thing on a good-news line a reader could act on.
    const entry = fixtureEntry({ movement: "recovered", ...RECORDED });

    expect(digestRecordClause(entry)).toContain("worth watching");
  });

  it("says nothing on a standing warning, which the line already says", () => {
    const entry = fixtureEntry({ movement: "standing", ...RECORDED });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("says nothing on an unreadable line, which shows the record above", () => {
    const entry = fixtureEntry({ movement: "unreadable", ...RECORDED });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("says nothing on a first warning, which has no record", () => {
    const entry = fixtureEntry({
      movement: "raised",
      recordedBand: null,
      recordedReason: null,
    });

    expect(digestRecordClause(entry)).toBeNull();
  });

  it("refuses half a record rather than writing half a sentence", () => {
    const entry = fixtureEntry({
      movement: "changed",
      recordedBand: "over",
      recordedReason: null,
    });

    expect(digestRecordClause(entry)).toBeNull();
  });
});

describe("digestCaveat", () => {
  it("says what the verdict could not see", () => {
    const entry = fixtureEntry({ blindSpot: "no-contract-value" });

    expect(digestCaveat(entry)).toBe(BLIND_SPOT_CLAUSE["no-contract-value"]);
  });

  it("says nothing where the verdict saw everything", () => {
    expect(digestCaveat(fixtureEntry({ blindSpot: null }))).toBeNull();
  });

  it("stays one sentence, because a message has twelve of these", () => {
    const entry = fixtureEntry({ blindSpot: "scope-partly-estimated" });
    const clause = digestCaveat(entry) ?? "";

    expect(clause.split(". ")).toHaveLength(1);
  });
});
