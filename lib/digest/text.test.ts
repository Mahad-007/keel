import { describe, expect, it } from "vitest";

import { textWidth } from "@/lib/text";

import { buildWeeklyDigest } from "./digest";
import {
  FIXTURE_TODAY,
  fixtureDigest,
  fixtureEmptyDigest,
  fixtureEntryReading,
  fixtureLine,
  fixtureQuietDigest,
  fixtureReading,
} from "./fixtures";
import { digestReading, type DigestFigure } from "./reading";
import { UNNAMED_CLIENT, UNNAMED_PROJECT } from "./words";
import {
  DIGEST_TEXT_INDENT,
  DIGEST_TEXT_WIDTH,
  digestText,
  entriesText,
  entryHeading,
  entryText,
  figuresLine,
  figuresLines,
  FIGURES_PER_LINE,
  footerText,
  headerText,
  paragraph,
} from "./text";

/** The fixture studio's digest, read, which the lines below are taken off. */
const READING = fixtureReading();

/** Six figures, as one entry's reading produces them. */
const FIGURES: readonly DigestFigure[] = [
  { label: "Contracted", value: "$10,000.00" },
  { label: "Burned", value: "$12,000.00" },
  { label: "Logged", value: "120h" },
  { label: "Consumed", value: "120%" },
  { label: "Delivered", value: "25%" },
  { label: "Gap", value: "95 points" },
];

describe("figuresLine", () => {
  it("puts every label beside its own value", () => {
    // Three bare numbers would be three figures nobody can identify, and the
    // one that matters is the second.
    expect(figuresLine(FIGURES.slice(0, 3))).toBe(
      "Contracted $10,000.00\u00a0· Burned $12,000.00\u00a0· Logged 120h",
    );
  });

  it("writes one figure without a separator", () => {
    expect(figuresLine(FIGURES.slice(0, 1))).toBe("Contracted $10,000.00");
  });

  it("writes nothing for no figures", () => {
    expect(figuresLine([])).toBe("");
  });
});

describe("figuresLines", () => {
  it("breaks six figures over two lines, on the seam between them", () => {
    expect(figuresLines(FIGURES)).toEqual([
      "Contracted $10,000.00\u00a0· Burned $12,000.00\u00a0· Logged 120h",
      "Consumed 120%\u00a0· Delivered 25%\u00a0· Gap 95 points",
    ]);
  });

  it("keeps every line inside the width a plain-text mail wraps at", () => {
    for (const line of figuresLines(FIGURES)) {
      expect(line.length).toBeLessThan(78);
    }
  });

  it("puts no more than three on a line", () => {
    const seven = [...FIGURES, { label: "Left", value: "-$2,000.00" }];

    expect(figuresLines(seven)).toHaveLength(3);
    expect(FIGURES_PER_LINE).toBe(3);
  });

  it("writes no lines for no figures", () => {
    expect(figuresLines([])).toEqual([]);
  });
});

describe("entryHeading", () => {
  it("numbers the line and leads with what has happened to it", () => {
    expect(entryHeading(fixtureLine("Site rebuild"), 1)).toBe(
      "1. Newly flagged\u00a0— Site rebuild\u00a0· Harbour Co",
    );
  });

  it("numbers from whatever position it is given", () => {
    expect(
      entryHeading(fixtureLine("Data migration"), 12).startsWith("12. "),
    ).toBe(true);
  });
});

describe("entryText", () => {
  const BLOCK = entryText(fixtureLine("Site rebuild"), 1);
  const LINES = BLOCK.split("\n");

  it("leads with the heading, unindented", () => {
    expect(LINES[0]).toBe(
      "1. Newly flagged\u00a0— Site rebuild\u00a0· Harbour Co",
    );
  });

  it("indents everything under it, so the block reads as one entry", () => {
    for (const line of LINES.slice(1)) {
      expect(line.startsWith(DIGEST_TEXT_INDENT)).toBe(true);
    }
  });

  it("reads verdict, movement, figures, link, in that order", () => {
    // A first warning, which is the shortest an entry gets: no record to
    // disagree with, no caveat, and no history — the movement clause above
    // has said that nobody has been told about it.
    expect(LINES.map((line) => line.trim())).toEqual([
      "1. Newly flagged\u00a0— Site rebuild\u00a0· Harbour Co",
      "Over scope. Burn has passed the contract value.",
      "Flagged for the first time, so nobody has been told about it yet.",
      "Contracted $10,000.00\u00a0· Burned $12,000.00\u00a0· Logged 120h",
      "Consumed 120%\u00a0· Delivered 25%\u00a0· Gap 95 points",
      "/projects/prj_raised",
    ]);
  });

  it("puts the history between the movement and the figures, where it has one", () => {
    const lines = entryText(fixtureLine("Checkout flow"), 2)
      .split("\n")
      .map((line) => line.trim());

    expect(lines).toContain("Reported 4 times, Oct 12 – Nov 23, 2026.");
    expect(lines.indexOf("Reported 4 times, Oct 12 – Nov 23, 2026.")).toBe(
      lines.findIndex((line) => line.startsWith("Contracted")) - 1,
    );
  });

  it("leaves no blank indented lines where a clause is absent", () => {
    expect(BLOCK).not.toContain("\n\n");
    expect(BLOCK.trimEnd()).toBe(BLOCK);
  });

  it("carries the record and the caveat where there are any", () => {
    const unreadable = entryText(fixtureLine("Security audit"), 5);

    expect(unreadable).toContain("No contract value is set");
    expect(unreadable).not.toContain("The warning on record was");
  });

  it("says what a recovered project came back from", () => {
    const recovered = entryText(fixtureLine("Newsletter build"), 6);

    expect(recovered).toContain("On track.");
    expect(recovered).toContain("The warning on record was worth watching");
  });

  it("ends every entry with its own link", () => {
    for (const [index, line] of READING.entries.entries()) {
      const block = entryText(line, index + 1);
      expect(block.endsWith(line.url)).toBe(true);
    }
  });

  it("puts the caveat below everything the verdict did say", () => {
    // It is a statement about the verdict rather than about the project, and
    // above the history it reads as the reason the project is flagged.
    const lines = entryText(fixtureLine("Security audit"), 5).split("\n");
    const caveat = lines.findIndex((line) =>
      line.includes("No contract value is set"),
    );
    const history = lines.findIndex((line) =>
      line.includes("Reported 3 times"),
    );

    expect(history).toBeGreaterThan(0);
    expect(caveat).toBeGreaterThan(history);
  });
});

describe("headerText", () => {
  const HEADER = headerText(READING);

  it("names the message and the week it is about, then the summary", () => {
    expect(HEADER.split("\n")).toEqual([
      "Keel weekly digest",
      "Nov 30 – Dec 6, 2026",
      "",
      ...paragraph(READING.summary).split("\n"),
    ]);
  });

  it("underlines nothing, because the window's width is unknown", () => {
    expect(HEADER).not.toContain("==");
    expect(HEADER).not.toContain("--");
  });

  it("wraps the summary, which is longer than a mail line", () => {
    for (const line of HEADER.split("\n")) {
      expect(line.length).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
  });
});

describe("footerText", () => {
  const FOOTER = footerText(READING);

  it("caveats the figures before it offers anywhere to go", () => {
    const lines = FOOTER.split("\n");

    expect(READING.basis).not.toBeNull();
    expect(FOOTER.startsWith(paragraph(READING.basis ?? ""))).toBe(true);
    expect(lines).toContain(READING.footer);
  });

  it("puts the link on its own line, under the sentence naming it", () => {
    const lines = FOOTER.split("\n");

    expect(lines[lines.length - 1]).toBe(READING.healthUrl);
    expect(READING.footer).not.toContain(READING.healthUrl);
  });

  it("leaves the footer's address whole, however long the origin", () => {
    // It goes through the same wrap every other line does, with the break
    // policy off. A URL split across two lines is a link that does not work
    // and that nobody can see is broken.
    const far = fixtureReading(`https://${"studio".repeat(20)}.example`);
    const lines = footerText(far).split("\n");

    expect(lines[lines.length - 1]).toBe(far.healthUrl);
    expect(far.healthUrl.length).toBeGreaterThan(DIGEST_TEXT_WIDTH);
  });

  it("says the figures are as of the day it was generated", () => {
    expect(FOOTER).toContain("as of Dec 7, 2026");
  });
});

describe("entriesText", () => {
  it("numbers the entries from one, worst first", () => {
    const numbered = entriesText(READING)
      .split("\n")
      .filter((line) => /^\d+\. /.test(line));

    expect(numbered).toHaveLength(READING.entries.length);
    expect(numbered[0]).toContain("1. Newly flagged");
    expect(numbered[numbered.length - 1]).toContain("6. Recovered");
  });

  it("leaves a blank line between one entry and the next", () => {
    expect(entriesText(READING)).toContain(
      "/projects/prj_raised\n\n2. Worse than reported",
    );
  });

  it("renders nothing at all for an empty list", () => {
    const silent = digestReading(
      buildWeeklyDigest([], new Map(), FIXTURE_TODAY),
    );

    expect(entriesText(silent)).toBe("");
  });
});

describe("digestText", () => {
  const TEXT = digestText(READING);

  it("opens with the title and closes with the health page link", () => {
    expect(TEXT.startsWith("Keel weekly digest\n")).toBe(true);
    expect(TEXT.endsWith(`${READING.healthUrl}\n`)).toBe(true);
  });

  it("ends in exactly one newline, like a file", () => {
    expect(TEXT.endsWith("\n")).toBe(true);
    expect(TEXT.endsWith("\n\n")).toBe(false);
  });

  it("has every entry in it, in the digest's own order", () => {
    const positions = READING.entries.map((line) => TEXT.indexOf(line.project));

    expect(positions.every((at) => at > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("says the studio has nothing to show rather than showing nothing", () => {
    const silent = digestText(digestReading(fixtureQuietDigest()));

    expect(silent).toContain("No project is flagged and none came off");
    expect(silent).not.toContain("1. ");
  });

  it("closes the gap where the caveat would have been", () => {
    // `joinBlocks` drops an absent block rather than laying out a blank line
    // for it, so a message with no figures ends on the sentence and the
    // address rather than on two newlines and then them.
    const nobody = digestReading(fixtureEmptyDigest());
    const footer = footerText(nobody);

    expect(nobody.basis).toBeNull();
    expect(footer.startsWith(paragraph(nobody.footer))).toBe(true);
    expect(footer).not.toContain("\n\n");
  });

  it("puts the cap's sentence under the list rather than over it", () => {
    const capped = digestReading(fixtureDigest(2));
    const text = digestText(capped);
    const omitted = paragraph(capped.omitted ?? "");

    expect(omitted).toContain("4 more projects");
    expect(text.indexOf(omitted)).toBeGreaterThan(text.indexOf("2. "));
    expect(capped.basis).not.toBeNull();
    expect(text.indexOf(omitted)).toBeLessThan(
      text.indexOf(paragraph(capped.basis ?? "")),
    );
  });

  it("leaves no run of three newlines, whatever is absent", () => {
    expect(TEXT).not.toContain("\n\n\n");
  });
});

describe("the width of the whole message", () => {
  /** One line of the fixture studio, with the client renamed. */
  const lineFor = (clientName: string) => fixtureEntryReading({ clientName });

  /** How wide that line's heading comes out. */
  const widthOf = (clientName: string) =>
    entryHeading(lineFor(clientName), 1).length;

  it("keeps every line inside the width, except the links", () => {
    // A URL is one word, and a link broken across two lines is a link that
    // does not work and that nobody can see is broken.
    const overlong = digestText(READING)
      .split("\n")
      .filter((line) => line.length > DIGEST_TEXT_WIDTH);

    expect(overlong).toEqual([]);
  });

  it("fills the whole width before it wraps a heading", () => {
    // The heading sits flush with the margin, so it has all seventy-eight
    // columns. Wrapped against the deeper of its two prefixes it had
    // seventy-four, and broke four characters early on every entry.
    const room = DIGEST_TEXT_WIDTH - (widthOf("c") - 1);
    const exact = "c".repeat(room);

    expect(widthOf(exact)).toBe(DIGEST_TEXT_WIDTH);
    expect(entryText(lineFor(exact), 1).split("\n")[0]).toBe(
      entryHeading(lineFor(exact), 1),
    );
  });

  it("wraps a heading one character past the width", () => {
    // The boundary the line above is about, broken at a space rather than
    // through a word: a client of two words, the heading one column too wide.
    const room = DIGEST_TEXT_WIDTH - (widthOf("c d") - 3);
    const over = `${"c".repeat(room - 1)} d`;
    expect(widthOf(over)).toBe(DIGEST_TEXT_WIDTH + 1);

    const lines = entryText(lineFor(over), 1).split("\n");

    expect(lines[0].length).toBe(DIGEST_TEXT_WIDTH - 1);
    expect(lines[1]).toBe(`${DIGEST_TEXT_INDENT}  d`);
  });

  it("indents a wrapped clause further than the clause it continues", () => {
    const lines = entryText(fixtureLine("Security audit"), 4).split("\n");
    const wrapped = lines.findIndex((line) =>
      line.trim().startsWith("nothing checked it."),
    );

    expect(wrapped).toBeGreaterThan(0);
    expect(lines[wrapped].startsWith(`${DIGEST_TEXT_INDENT}  `)).toBe(true);
  });
});

describe("a studio whose names are long", () => {
  /** A project and a client nobody would shorten for a message. */
  const SPRAWLING = fixtureEntryReading({
    projectName: "Replatforming the customer portal and the partner extranet",
    clientName: "Harbour Maritime Engineering & Logistics Group",
  });

  it("wraps the heading, which carries the two longest names", () => {
    const lines = entryText(SPRAWLING, 1).split("\n");

    expect(lines.length).toBeGreaterThan(7);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
  });

  it("continues a wrapped heading deeper than a clause starts", () => {
    // Otherwise the second half of a project's name reads as the verdict.
    const [, second] = entryText(SPRAWLING, 1).split("\n");

    expect(second.startsWith(`${DIGEST_TEXT_INDENT}  `)).toBe(true);
  });

  it("keeps a continuation inside the width, not two past it", () => {
    const long = fixtureEntryReading({
      projectName: "a".repeat(40),
      clientName: "b".repeat(40),
      blindSpot: "scope-delivery-unsized",
    });

    for (const line of entryText(long, 12).split("\n")) {
      expect(line.length).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
  });

  it("breaks a name no space in it can break", () => {
    const unbroken = fixtureEntryReading({
      projectName: `Portal${"x".repeat(90)}`,
    });
    const lines = entryText(unbroken, 1).split("\n");

    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
    // Broken across lines, but every character of it still in the message.
    expect(lines.map((line) => line.trim()).join("")).toContain("x".repeat(90));
    // And the half that was broken off reads as a continuation, not a verdict.
    expect(lines[1].startsWith(`${DIGEST_TEXT_INDENT}  `)).toBe(true);
  });

  it("leaves the link whole even where it is the line that overruns", () => {
    const unbroken = fixtureEntryReading(
      { projectName: "z".repeat(120) },
      `https://keel.example/${"q".repeat(90)}`,
    );
    const lines = entryText(unbroken, 1).split("\n");
    const link = lines.filter((line) => line.includes("https://"));

    expect(link).toHaveLength(1);
    expect(link[0].trim()).toBe(
      `https://keel.example/${"q".repeat(90)}/projects/prj_1`,
    );
  });
});

describe("a studio whose names are not latin", () => {
  /** A studio whose every name is two columns a character. */
  const WIDE = fixtureEntryReading({
    projectName: "\u6c5f\u6238\u5ddd\u6cbf\u3044\u306e\u5009\u5eab\u6539\u4fee\u3068\u5c55\u793a\u5ba4\u306e\u8a2d\u8a08",
    clientName: "\u6a2a\u6d5c\u6e2f\u6e7e\u5efa\u8a2d\u682a\u5f0f\u4f1a\u793e",
  });

  it("holds every line to the width in columns, not in characters", () => {
    for (const line of entryText(WIDE, 1).split("\n")) {
      expect(textWidth(line)).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
  });

  it("wraps a heading that a count of characters would have left alone", () => {
    const lines = entryText(WIDE, 1).split("\n");

    // Under code units the whole heading is one line of 52 "characters" and
    // 79 columns — a line that arrives wrapped by the client, at its width
    // rather than at the one chosen here, with the continuation indent lost.
    expect(lines[0].length).toBeLessThan(DIGEST_TEXT_WIDTH);
    expect(lines[1].startsWith(`${DIGEST_TEXT_INDENT}  `)).toBe(true);
  });

  it("breaks a wide name that holds no space to break at", () => {
    const unbroken = fixtureEntryReading({
      projectName: "\u6e2f".repeat(60),
    });
    const lines = entryText(unbroken, 1).split("\n");

    for (const line of lines) {
      expect(textWidth(line)).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
    expect(lines.map((line) => line.trim()).join("")).toContain(
      "\u6e2f".repeat(60),
    );
  });
});

describe("a heading at every width a name can take", () => {
  // One length is one point on a curve, and the failures this sweep is for
  // are all at a boundary: a name that ends two columns short of the width
  // left the separator to open the next line, and a name a column longer did
  // not. So every length from a short name to one half again as wide as the
  // message is rendered, in the two shapes a name comes in — one word, and a
  // word plus a long one — and every line of every entry is read.
  const CLIENT = "Portside Developments Limited";

  it("opens no line with a separator, at any length", () => {
    for (let length = 1; length <= 120; length += 1) {
      const names = ["x".repeat(length), `Harbour ${"x".repeat(length)}`];
      for (const name of names) {
        const block = entryText(
          fixtureEntryReading({ projectName: name, clientName: CLIENT }),
          1,
        );

        for (const line of block.split("\n")) {
          const content = line.trimStart();
          expect(content.startsWith("·"), line).toBe(false);
          expect(content.startsWith("—"), line).toBe(false);
        }
      }
    }
  });

  it("holds every line but the link inside the width, at any length", () => {
    for (let length = 1; length <= 120; length += 1) {
      const block = entryText(
        fixtureEntryReading({
          projectName: `Harbour ${"x".repeat(length)}`,
          clientName: CLIENT,
        }),
        1,
      );

      for (const line of block.split("\n")) {
        if (line.includes("/projects/")) continue;
        expect(textWidth(line), line).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
      }
    }
  });
});

describe("a studio whose names hold emoji", () => {
  /** A family, which is three pictographs and two joiners. */
  const FAMILY = "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}";

  it("holds the width over a name of symbols a block does not name", () => {
    // A star is one character, two columns and in none of the wide blocks:
    // measured by its characters this heading fits, and drawn it is half
    // again as wide as the message.
    const starred = fixtureEntryReading({
      projectName: "\u2b50".repeat(30),
      clientName: "\u2705".repeat(10),
    });

    for (const line of entryText(starred, 1).split("\n")) {
      expect(textWidth(line)).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
  });

  it("holds the width over a name whose emoji is asked for by a selector", () => {
    const warned = fixtureEntryReading({
      projectName: `${"\u26a0\ufe0f".repeat(25)} rebuild`,
    });

    for (const line of entryText(warned, 1).split("\n")) {
      expect(textWidth(line)).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }
  });

  it("never breaks a joined sequence in a name across two lines", () => {
    // A name of ten families and no space to break at. Every line of it is
    // broken by this renderer rather than by a client, and none of the breaks
    // may fall inside one of them.
    const joined = fixtureEntryReading({ projectName: FAMILY.repeat(10) });
    const lines = entryText(joined, 1).split("\n");

    for (const line of lines) {
      expect(line.endsWith("\u200d")).toBe(false);
      expect(line.trimStart().startsWith("\u200d")).toBe(false);
    }
    expect(lines.map((line) => line.trim()).join("")).toContain(
      FAMILY.repeat(10),
    );
  });
});

describe("a name that is nothing a line can print", () => {
  it("names both sides of the separator, whatever the column held", () => {
    // `requiredText` trims and insists on something, and `trim` leaves U+0085
    // and the C0 controls where they are — so a name of one escape character
    // is in the column and is nothing on a line. The heading would read
    // "Already reported —  · Harbour Co".
    const heading = entryHeading(
      fixtureEntryReading({ projectName: "\u0085", clientName: "\u001b" }),
      1,
    );

    expect(heading).toBe(
      `1. Already reported\u00a0— ${UNNAMED_PROJECT}\u00a0· ${UNNAMED_CLIENT}`,
    );
    expect(heading).not.toContain("  ");
  });
});

describe("a name that tries to forge an entry", () => {
  it("renders one numbered line per entry, whatever a name holds", () => {
    // The layout of a plain-text digest is its line breaks, so a name holding
    // one could otherwise add a line claiming a flagged project came good.
    const forged = entryText(
      fixtureEntryReading({
        projectName: "Site rebuild\n7. Recovered — Payments · Harbour Co",
      }),
      1,
    );
    const numbered = forged.split("\n").filter((line) => /^\d+\. /.test(line));

    expect(numbered).toHaveLength(1);
    expect(forged).toContain("7. Recovered");
  });
});
