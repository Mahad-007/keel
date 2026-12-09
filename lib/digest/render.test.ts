import { describe, expect, it } from "vitest";

import { buildWeeklyDigest } from "./digest";
import {
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
} from "./fixtures";
import {
  HEADING_SEPARATOR_HTML,
  INLINE_SEPARATOR_HTML,
} from "./html";
import { renderDigest } from "./render";
import { HEADING_SEPARATOR, INLINE_SEPARATOR } from "./text";

/** The fixture studio's week, rendered both ways. */
const DIGEST = buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY);
const RENDERED = renderDigest(DIGEST);

describe("renderDigest", () => {
  it("names the message after the week it reports on", () => {
    expect(RENDERED.subject).toBe("Keel weekly digest · Nov 30 – Dec 6, 2026");
  });

  it("produces a whole HTML document and a whole text file", () => {
    expect(RENDERED.html.startsWith("<!doctype html>")).toBe(true);
    expect(RENDERED.text.endsWith("\n")).toBe(true);
  });

  it("says the same things in both parts", () => {
    // A client shows whichever part it can, and a reader forwards whichever
    // one they have. The two must not be two different messages.
    for (const project of DIGEST.entries.map((entry) => entry.projectName)) {
      expect(RENDERED.html).toContain(project);
      expect(RENDERED.text).toContain(project);
    }

    for (const claim of ["5 at risk", "1 newly flagged", "1 recovered"]) {
      expect(RENDERED.html).toContain(claim);
      expect(RENDERED.text).toContain(claim);
    }
  });

  it("names the same six figures in both parts", () => {
    for (const label of [
      "Contracted",
      "Burned",
      "Logged",
      "Consumed",
      "Delivered",
      "Gap",
    ]) {
      expect(RENDERED.html).toContain(label);
      expect(RENDERED.text).toContain(label);
    }
  });

  it("links both parts at the same addresses", () => {
    const absolute = renderDigest(DIGEST, "https://keel.example");

    expect(absolute.html).toContain(
      'href="https://keel.example/projects/prj_raised"',
    );
    expect(absolute.text).toContain(
      "https://keel.example/projects/prj_raised",
    );
  });

  it("links relatively when it is given no origin", () => {
    expect(RENDERED.html).toContain('href="/projects/prj_raised"');
    expect(RENDERED.text).toContain("/projects/prj_raised");
  });

  it("renders a studio with nothing to report in both parts", () => {
    const quiet = renderDigest(buildWeeklyDigest([], new Map(), FIXTURE_TODAY));

    expect(quiet.html).toContain("No project is flagged");
    expect(quiet.text).toContain("No project is flagged");
    expect(quiet.subject).toBe(RENDERED.subject);
  });
});

describe("the punctuation the two renderings share", () => {
  /** The entities `html.ts` writes, against the characters `text.ts` does. */
  const ENTITIES: Record<string, string> = {
    "·": "&middot;",
    "—": "&mdash;",
  };

  /** One renderer's separator spelled the way the other one spells it. */
  function asEntities(separator: string): string {
    return separator.replace(/[·—]/g, (character) => ENTITIES[character]);
  }

  it("separates a heading's parts with the same characters in both", () => {
    // The heading is the one line both renderings assemble from the same
    // three pieces, so it is the one that can be repunctuated in one of them.
    expect(asEntities(HEADING_SEPARATOR)).toBe(HEADING_SEPARATOR_HTML);
    expect(asEntities(INLINE_SEPARATOR)).toBe(INLINE_SEPARATOR_HTML);
  });

  it("puts the same punctuation around a real heading in both parts", () => {
    expect(RENDERED.text).toContain("Site rebuild · Harbour Co");
    expect(RENDERED.html).toContain("Site rebuild</a> &middot; Harbour Co");
  });
});
