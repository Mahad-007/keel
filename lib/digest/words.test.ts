import { describe, expect, it } from "vitest";

import { DIGEST_MOVEMENTS } from "./movement";
import {
  DIGEST_MOVEMENT_CLAUSE,
  DIGEST_MOVEMENT_LABELS,
  DIGEST_MOVEMENT_PHRASES,
  digestMovementClause,
  digestMovementLabel,
} from "./words";

describe("DIGEST_MOVEMENT_LABELS", () => {
  it("names every movement and nothing else", () => {
    expect(Object.keys(DIGEST_MOVEMENT_LABELS).sort()).toEqual(
      [...DIGEST_MOVEMENTS].sort(),
    );
  });

  it("gives each movement a different name", () => {
    const labels = Object.values(DIGEST_MOVEMENT_LABELS);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("reads from the reader's side rather than the record's", () => {
    expect(digestMovementLabel("raised")).toBe("Newly flagged");
    expect(digestMovementLabel("standing")).toBe("Already reported");
  });

  it("keeps a recovery from reading like a finding", () => {
    expect(digestMovementLabel("recovered")).toBe("Recovered");
  });
});

describe("DIGEST_MOVEMENT_CLAUSE", () => {
  it("has a clause for every movement", () => {
    expect(Object.keys(DIGEST_MOVEMENT_CLAUSE).sort()).toEqual(
      [...DIGEST_MOVEMENTS].sort(),
    );
  });

  it("says something different about each one", () => {
    const clauses = Object.values(DIGEST_MOVEMENT_CLAUSE);
    expect(new Set(clauses).size).toBe(clauses.length);
  });

  it("writes every clause as a sentence", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      const clause = digestMovementClause(movement);
      expect(clause).toMatch(/^[A-Z]/);
      expect(clause.endsWith(".")).toBe(true);
    }
  });

  it("quotes no figures, which the renderer prints beside it", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(digestMovementClause(movement)).not.toMatch(/\d|%|\$/);
    }
  });

  it("says why an unreadable week is not a recovery", () => {
    expect(digestMovementClause("unreadable")).toContain("could not be read");
    expect(digestMovementClause("recovered")).toContain("No longer flagged");
  });
});

describe("DIGEST_MOVEMENT_PHRASES", () => {
  it("has a phrase for every movement", () => {
    expect(Object.keys(DIGEST_MOVEMENT_PHRASES).sort()).toEqual(
      [...DIGEST_MOVEMENTS].sort(),
    );
  });

  it("reads as a predicate rather than as a heading", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(DIGEST_MOVEMENT_PHRASES[movement]).toMatch(/^[a-z]/);
    }
  });

  it("uses the same words the headings use", () => {
    for (const movement of DIGEST_MOVEMENTS) {
      expect(DIGEST_MOVEMENT_PHRASES[movement].toLowerCase()).toBe(
        DIGEST_MOVEMENT_LABELS[movement].toLowerCase(),
      );
    }
  });
});
