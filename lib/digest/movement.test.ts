import { describe, expect, it } from "vitest";

import {
  DIGEST_MOVEMENTS,
  digestMovementRank,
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
