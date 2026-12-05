import { describe, expect, it } from "vitest";

import { buildWeeklyDigest } from "./digest";
import {
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
} from "./fixtures";
import {
  DIGEST_HTML_STYLES,
  figureHtml,
  figuresHtml,
  paragraphHtml,
} from "./html";
import { digestReading, type DigestEntryReading } from "./reading";

/** The fixture studio's digest, read, which the markup below is built from. */
const READING = digestReading(
  buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY),
);

/** One read line of it, by the project it is about. */
function lineFor(projectName: string): DigestEntryReading {
  const line = READING.entries.find((entry) => entry.project === projectName);
  if (line === undefined) throw new Error(`no digest line for ${projectName}`);
  return line;
}

describe("paragraphHtml", () => {
  it("carries the style inline, where a mail client cannot strip it", () => {
    expect(paragraphHtml(DIGEST_HTML_STYLES.clause, "Over scope.")).toBe(
      `<p style="${DIGEST_HTML_STYLES.clause}">Over scope.</p>`,
    );
  });

  it("takes markup, so a paragraph can hold a link", () => {
    expect(paragraphHtml("", '<a href="/x">x</a>')).toContain("<a href=");
  });
});

describe("figureHtml", () => {
  it("writes the label beside its value", () => {
    expect(figureHtml({ label: "Burned", value: "$12,000.00" })).toBe(
      "Burned $12,000.00",
    );
  });

  it("escapes both, because a figure is a value", () => {
    expect(figureHtml({ label: "A & B", value: "<b>" })).toBe(
      "A &amp; B &lt;b&gt;",
    );
  });
});

describe("figuresHtml", () => {
  const MARKUP = figuresHtml(lineFor("Site rebuild").figures);

  it("puts all six on one wrapping line, for a client to break", () => {
    expect(MARKUP.match(/&middot;/g)).toHaveLength(5);
    expect(MARKUP.startsWith("<p ")).toBe(true);
  });

  it("names every figure, because a message has no column headings", () => {
    expect(MARKUP).toContain("Contracted $10,000.00");
    expect(MARKUP).toContain("Gap 95 points");
  });

  it("keeps the dash where a figure could not be read", () => {
    expect(figuresHtml(lineFor("Security audit").figures)).toContain(
      "Consumed –",
    );
  });
});
