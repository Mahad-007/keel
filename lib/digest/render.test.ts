import { describe, expect, it } from "vitest";

import { escapeHtml } from "@/lib/html";
import { textWidth } from "@/lib/text";

import {
  fixtureDigest,
  fixtureEmptyDigest,
  fixtureEntry,
  fixtureQuietDigest,
  fixtureReading,
} from "./fixtures";
import {
  FIGURE_SPACE_HTML,
  HEADING_SEPARATOR_HTML,
  INLINE_SEPARATOR_HTML,
} from "./html";
import { digestReading } from "./reading";
import { renderDigest } from "./render";
import {
  DIGEST_TEXT_WIDTH,
  HEADING_SEPARATOR,
  INLINE_SEPARATOR,
} from "./text";

/** The fixture studio's week, rendered both ways. */
const DIGEST = fixtureDigest();
const RENDERED = renderDigest(DIGEST);

describe("renderDigest", () => {
  it("names the message after the week it reports on", () => {
    expect(RENDERED.subject).toBe("Keel weekly digest · Nov 30 – Dec 6, 2026");
  });

  it("produces a whole HTML document and a whole text file", () => {
    // Both parts are files: one opens with a doctype and both end in a
    // newline, which is the convention a reader saving either to disk or
    // printing it in a terminal is relying on without knowing it.
    expect(RENDERED.html.startsWith("<!doctype html>")).toBe(true);
    expect(RENDERED.html.endsWith("\n")).toBe(true);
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
    expect(absolute.text).toContain("https://keel.example/projects/prj_raised");
  });

  it("links relatively when it is given no origin", () => {
    expect(RENDERED.html).toContain('href="/projects/prj_raised"');
    expect(RENDERED.text).toContain("/projects/prj_raised");
  });

  it("renders a studio with nothing to report in both parts", () => {
    const quiet = renderDigest(fixtureQuietDigest());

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
    "\u00a0": "&nbsp;",
  };

  /** One renderer's separator spelled the way the other one spells it. */
  function asEntities(separator: string): string {
    return separator.replace(
      /[·—\u00a0]/g,
      (character) => ENTITIES[character],
    );
  }

  it("separates a heading's parts with the same characters in both", () => {
    // The heading is the one line both renderings assemble from the same
    // three pieces, so it is the one that can be repunctuated in one of them.
    expect(asEntities(HEADING_SEPARATOR)).toBe(HEADING_SEPARATOR_HTML);
    expect(asEntities(INLINE_SEPARATOR)).toBe(INLINE_SEPARATOR_HTML);
  });

  it("puts the same punctuation around a real heading in both parts", () => {
    expect(RENDERED.text).toContain("Site rebuild\u00a0· Harbour Co");
    expect(RENDERED.html).toContain(
      "Site rebuild</a>&nbsp;&middot; Harbour Co",
    );
  });

  it("leaves no line in either part opening with a separator", () => {
    // The space in front of a separator is the one that may not become a
    // break. In the text part the break is this renderer's, and a heading
    // whose project name ends two columns short of the width is where it used
    // to fall: "    · Portside Developments" — four spaces of indent and a
    // middot, which reads as an item of a list nobody wrote.
    const RUN = renderDigest({
      ...DIGEST,
      entries: [
        fixtureEntry({
          projectName: `Harbour ${"x".repeat(47)}`,
          clientName: "Portside Developments Limited",
        }),
      ],
    });

    for (const line of RUN.text.split("\n")) {
      expect(line.trimStart().startsWith("·")).toBe(false);
      expect(line.trimStart().startsWith("—")).toBe(false);
    }
  });

  it("binds a label to its figure in one part and writes it in the other", () => {
    // The one character the two parts deliberately differ on rather than
    // spell differently. The HTML part asks a client not to wrap inside a
    // figure, because a client is what lays that row out; the text part lays
    // its own row out and has nothing to ask.
    expect(RENDERED.html).toContain(`Logged${FIGURE_SPACE_HTML}120h`);
    expect(RENDERED.html).not.toContain("Logged 120h");
    expect(RENDERED.text).toContain("Logged 120h");
  });
});

describe("every claim a line makes", () => {
  /**
   * The text part with its layout taken back out: every run of whitespace,
   * which is what a wrap and an indent are made of, collapsed to one space.
   *
   * So a claim can be looked for as it was written rather than as it was laid
   * out. The alternative is a test that only asserts about the clauses short
   * enough to survive the width, which is the half of them least likely to be
   * got wrong.
   */
  function unwrapped(part: string): string {
    return part.replace(/\s+/g, " ");
  }

  /**
   * One string, asserted to be in both parts of the message.
   *
   * The assertion the parity tests above make three times over by hand, and
   * the reason it is worth a function is what it says when it fails: a claim
   * that is in the HTML and not in the text is a reader who was told less
   * because of the client they opened the message in, and the message
   * naming the half that is missing is the whole of the diagnosis.
   *
   * It takes the claim rather than a line, because every string on a line is
   * the same kind of thing here — a sentence `digestReading` chose, which
   * both renderers are supposed to lay out and neither is supposed to pick.
   *
   * Each part is searched as that part is written, which is the whole
   * difficulty of asserting parity and the reason it is done in one place:
   *
   *   - The HTML part holds the claim **escaped**. "this week's figures could
   *     not be read" goes out as `week&#39;s`, so a raw search would fail on
   *     the one clause in the fixture studio that has an apostrophe in it and
   *     pass on every clause that does not.
   *   - The text part holds the claim **wrapped**, at the width and under
   *     whichever indent its line carries. A clause over seventy-eight
   *     columns is a newline and two spaces somewhere in the middle of it, so
   *     the part is flattened before it is searched rather than the claim
   *     being shortened until it fits on one line.
   *
   * Both transformations are the renderer's own decisions read back — the
   * escaping through `escapeHtml` itself — so what is left being compared is
   * the claim, which is the thing the two parts must not disagree about.
   *
   * The rendering is an argument defaulting to the fixture studio's, so a
   * test about a week the fixtures do not describe — a capped list, an empty
   * one — asks the same question of its own message rather than a weaker one
   * written out by hand.
   */
  function bothParts(claim: string, rendered = RENDERED): void {
    expect(rendered.html, `missing from the HTML part: ${claim}`).toContain(
      escapeHtml(claim),
    );
    expect(
      unwrapped(rendered.text),
      `missing from the text part: ${claim}`,
    ).toContain(claim);
  }

  /** The fixture studio's six lines, read once, as both renderers read them. */
  const LINES = fixtureReading().entries;

  it("reaches both parts with its verdict and what has happened to it", () => {
    // The two sentences every line has. A renderer that dropped either would
    // still produce a plausible message — a heading, a history and six
    // figures — and the half of the audience reading the other part would be
    // the only one told why the project is on the list.
    expect(LINES).not.toHaveLength(0);

    for (const line of LINES) {
      bothParts(line.verdict);
      bothParts(line.clause);
    }
  });

  it("reaches both parts with the record and the caveat where it has one", () => {
    // The two nullable clauses, which are the ones a renderer can drop
    // without the output looking short: `clauseHtml` answers an absent one
    // with the empty string and `indented` filters it out, so a condition
    // written the wrong way round in either renderer produces a line that
    // reads perfectly well and is missing what the warning on record said.
    //
    // The counts are asserted so the loop cannot pass by finding nothing to
    // check. The fixture studio has three lines whose record disagrees with
    // the verdict above it, and one whose figures cannot be read.
    const records = LINES.map((line) => line.record).filter(
      (record) => record !== null,
    );
    const caveats = LINES.map((line) => line.caveat).filter(
      (caveat) => caveat !== null,
    );

    expect(records).toHaveLength(3);
    expect(caveats).toHaveLength(1);

    for (const record of records) bothParts(record);
    for (const caveat of caveats) bothParts(caveat);
  });

  it("frames both parts with the same headings and sentences", () => {
    // Everything around the list, which is what a reader of a quiet week
    // receives in full: what the message is, which week it is about, what it
    // adds up to, the caveat about what the figures are a reading of, and
    // where to go for the rest. The caveat is the one worth pinning — it is
    // what stops a reader subtracting two digests to get a week's burn, and
    // it is the sort of small print a layout loses quietly.
    const reading = fixtureReading();

    bothParts(reading.title);
    bothParts(reading.week);
    bothParts(reading.summary);
    expect(reading.basis).not.toBeNull();
    bothParts(reading.basis ?? "");
    bothParts(reading.footer);
  });

  it("puts each figure beside its own label in both parts", () => {
    // The parity test above names the six labels, which a renderer printing
    // a header row of them would satisfy. What a reader acts on is the pair:
    // the HTML lays the six out on one wrapping line and the text lays them
    // on two of three, and the failure neither layout would look odd for is
    // a value under the label beside it — "Burned $10,000.00" against a
    // project contracted for that and burning twelve.
    //
    // The space between the two is the one character of the pair the parts
    // spell differently: the HTML part binds them with `&nbsp;` so a client
    // cannot wrap between them, and the text part, which wraps here rather
    // than in a client, writes the space it means. `bothParts` would compare
    // the HTML's spelling against the text's, so each part is asked for its
    // own.
    for (const line of LINES) {
      expect(line.figures).toHaveLength(6);
      for (const figure of line.figures) {
        const label = escapeHtml(figure.label);
        const value = escapeHtml(figure.value);
        expect(RENDERED.html).toContain(`${label}${FIGURE_SPACE_HTML}${value}`);
        expect(unwrapped(RENDERED.text)).toContain(
          `${figure.label} ${figure.value}`,
        );
      }
    }
  });

  it("reaches both parts with how long it has been going on", () => {
    // The history is the one clause built out of figures rather than chosen
    // from a record: a count, two dates and a mark for a record that began
    // inside the week. Both renderings print the sentence the reading joined,
    // so neither can punctuate it for itself.
    //
    // Absent on a first warning, where the clause above it says the same
    // thing — the count is asserted so the loop cannot pass by finding
    // nothing to check. The fixture studio has one such line.
    const histories = LINES.map((line) => line.history).filter(
      (history) => history !== null,
    );

    expect(histories).toHaveLength(LINES.length - 1);

    for (const history of histories) bothParts(history);
  });

  it("drops the history from both parts on a first warning", () => {
    // The other absence the two parts have to agree about, and the one a
    // renderer could restore by accident: the HTML part prints the history
    // through the same nullable path as the record and the caveat, and a
    // renderer that printed it directly would put "Not reported before."
    // under a clause that has just said nobody has been told — in one part of
    // the message and not the other.
    const raised = LINES.filter((line) => line.movement === "raised");

    expect(raised).toHaveLength(1);
    for (const line of raised) expect(line.history).toBeNull();

    expect(RENDERED.html).not.toContain("Not reported before.");
    expect(RENDERED.text).not.toContain("Not reported before.");
    bothParts("nobody has been told about it yet");
  });

  it("drops the caveat from both parts where there are no figures", () => {
    // The absences have to match as exactly as the claims do. One part
    // caveating figures the other does not print is a message whose two
    // halves disagree about whether the studio has anything in it.
    const nobody = renderDigest(fixtureEmptyDigest());

    expect(nobody.html).not.toContain("Figures are as of");
    expect(nobody.text).not.toContain("Figures are as of");
    bothParts("No active projects.", nobody);
  });

  it("says what a capped list left out in both parts", () => {
    // The sentence that makes the cap honest, and the one claim in the
    // message that is absent from almost every week — which is exactly why
    // it is worth pinning in both parts rather than in whichever renderer's
    // tests happened to build a capped digest. A studio with twenty
    // engagements in trouble is the week it has to arrive, and a message
    // that listed two and said nothing is the one outright lie this thing
    // could tell.
    const digest = fixtureDigest(2);
    const { omitted } = digestReading(digest);

    expect(omitted).toBe(
      "4 more projects are not listed here. The health page ranks them all.",
    );
    bothParts(omitted ?? "", renderDigest(digest));
  });
});

describe("a name wider than the column it is read in", () => {
  // A project name may be 120 characters and nothing requires a space in one,
  // so both parts have to answer for a single word wider than their column.
  // The two answers differ because the media do: plain text has no reflow, so
  // the wrap breaks the word itself at a column it chose; HTML reflows, so the
  // break is a declaration and the client performs it.
  const NAME = "x".repeat(120);
  const RUN = renderDigest({
    ...DIGEST,
    entries: [fixtureEntry({ projectName: NAME })],
  });

  it("breaks it in the text part, and holds the width while doing so", () => {
    for (const line of RUN.text.split("\n")) {
      expect(textWidth(line)).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
    }

    // Broken, so the name is not on one line — and whole, so none of it was
    // dropped on the way.
    expect(RUN.text).not.toContain(NAME);
    expect(RUN.text.replace(/\s+/g, "")).toContain(NAME);
  });

  it("leaves it whole in the HTML part and declares the break instead", () => {
    // Breaking it here would be a renderer putting a line break inside a
    // name, in the half of the message a client is free to lay out — and the
    // break would stay in it at every width but the one it was chosen for.
    expect(RUN.html).toContain(NAME);
    expect(RUN.html).toContain("overflow-wrap:break-word");
  });
});

describe("a name made of glyphs several characters each", () => {
  // The same name in both parts, and the break that is safe in one of them is
  // the break the other is told to make: `break-word` breaks between grapheme
  // clusters in every renderer that honours it, and `wrapLines` breaks between
  // the same clusters here. A family split between its man and its woman is
  // the one thing neither part may do.
  const FAMILY = "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}";
  const NAME = FAMILY.repeat(8);
  const RUN = renderDigest({
    ...DIGEST,
    entries: [fixtureEntry({ projectName: NAME })],
  });

  it("breaks it between glyphs in the text part, never inside one", () => {
    for (const line of RUN.text.split("\n")) {
      expect(textWidth(line)).toBeLessThanOrEqual(DIGEST_TEXT_WIDTH);
      expect(line.endsWith("\u200d")).toBe(false);
    }

    expect(RUN.text.replace(/\s+/g, "")).toContain(NAME);
  });

  it("leaves it whole in the HTML part, joiners and all", () => {
    expect(RUN.html).toContain(NAME);
  });
});
