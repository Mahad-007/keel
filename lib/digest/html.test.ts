import { describe, expect, it } from "vitest";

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
import {
  clauseHtml,
  DIGEST_COLOR_SCHEME,
  DIGEST_HTML_STYLES,
  entryHeadingHtml,
  digestBodyHtml,
  digestHtml,
  entriesHtml,
  entryHtml,
  figureHtml,
  figuresHtml,
  linkHtml,
  paragraphHtml,
} from "./html";
import { digestReading } from "./reading";
import { UNNAMED_CLIENT, UNNAMED_PROJECT } from "./words";

/** The fixture studio's digest, read, which the markup below is built from. */
const READING = fixtureReading();

describe("paragraphHtml", () => {
  it("carries the style inline, where a mail client cannot strip it", () => {
    expect(paragraphHtml(DIGEST_HTML_STYLES.clause, "Over scope.")).toBe(
      `<p style="${DIGEST_HTML_STYLES.clause}">Over scope.</p>`,
    );
  });

  it("takes markup, so a paragraph can hold a link", () => {
    expect(
      paragraphHtml(DIGEST_HTML_STYLES.clause, '<a href="/x">x</a>'),
    ).toContain("<a href=");
  });
});

describe("figureHtml", () => {
  it("writes the label beside its value", () => {
    expect(figureHtml({ label: "Burned", value: "$12,000.00" })).toBe(
      "Burned&nbsp;$12,000.00",
    );
  });

  it("binds the two, so a client wraps the row between figures", () => {
    // A space here is a place a client may break, and the break it takes at
    // phone width leaves a label on one line and its number on the next.
    expect(figureHtml({ label: "Burned", value: "$12,000.00" })).not.toContain(
      " ",
    );
  });

  it("escapes both, because a figure is a value", () => {
    expect(figureHtml({ label: "A & B", value: "<b>" })).toBe(
      "A &amp; B&nbsp;&lt;b&gt;",
    );
  });
});

describe("figuresHtml", () => {
  const MARKUP = figuresHtml(fixtureLine("Site rebuild").figures);

  it("puts all six on one wrapping line, for a client to break", () => {
    expect(MARKUP.match(/&middot;/g)).toHaveLength(5);
    expect(MARKUP.startsWith("<p ")).toBe(true);
  });

  it("names every figure, because a message has no column headings", () => {
    expect(MARKUP).toContain("Contracted&nbsp;$10,000.00");
    expect(MARKUP).toContain("Gap&nbsp;95 points");
  });

  it("keeps the dash where a figure could not be read", () => {
    expect(figuresHtml(fixtureLine("Security audit").figures)).toContain(
      "Consumed&nbsp;–",
    );
  });
});

describe("linkHtml", () => {
  it("puts the address in the attribute and the words between the tags", () => {
    expect(linkHtml("/projects/prj_1", "Site rebuild")).toContain(
      'href="/projects/prj_1"',
    );
    expect(linkHtml("/projects/prj_1", "Site rebuild")).toContain(
      ">Site rebuild</a>",
    );
  });

  it("escapes the address, so nothing can end the attribute", () => {
    const markup = linkHtml('/x" onclick="alert(1)', "x");

    expect(markup).toContain("&quot; onclick=&quot;");
    expect(markup).not.toContain('onclick="alert');
  });

  it("escapes the words, which are a project's name", () => {
    expect(linkHtml("/x", "<script>")).toContain("&lt;script&gt;");
  });
});

describe("entryHeadingHtml", () => {
  it("bolds the movement on a line that is news", () => {
    const markup = entryHeadingHtml(fixtureLine("Site rebuild"));

    expect(markup).toContain("<strong>Newly flagged</strong>");
    expect(markup).toContain('href="/projects/prj_raised"');
    expect(markup).toContain("Harbour Co");
  });

  it("leaves a standing warning in the ordinary weight", () => {
    // It is a finding and it is not news, and a message where everything is
    // bold is a message where nothing is.
    const markup = entryHeadingHtml(fixtureLine("Data migration"));

    expect(markup).not.toContain("<strong>");
    expect(markup).toContain("Already reported");
  });

  it("leaves a recovery in the ordinary weight too", () => {
    expect(entryHeadingHtml(fixtureLine("Newsletter build"))).not.toContain(
      "<strong>",
    );
  });

  it("uses weight rather than colour, which not every reader sees", () => {
    const markup = entryHeadingHtml(fixtureLine("Site rebuild"));

    expect(markup).not.toContain("color:#dc");
    expect(markup).not.toContain("background");
  });
});

describe("clauseHtml", () => {
  it("escapes the clause, which is prose rather than markup", () => {
    expect(clauseHtml(DIGEST_HTML_STYLES.clause, "a < b")).toBe(
      `<p style="${DIGEST_HTML_STYLES.clause}">a &lt; b</p>`,
    );
  });

  it("renders nothing at all where there is no clause", () => {
    // An empty paragraph is a margin in a mail client, not nothing.
    expect(clauseHtml(DIGEST_HTML_STYLES.clause, null)).toBe("");
  });
});

describe("entryHtml", () => {
  const ITEM = entryHtml(fixtureLine("Site rebuild"));

  it("is one list item, so the list numbers it", () => {
    expect(ITEM.startsWith("<li ")).toBe(true);
    expect(ITEM.endsWith("</li>")).toBe(true);
  });

  it("reads verdict, movement, figures, in that order", () => {
    const order = [
      "Newly flagged",
      "Over scope. Burn has passed the contract value.",
      "Flagged for the first time",
      "Contracted&nbsp;$10,000.00",
    ].map((part) => ITEM.indexOf(part));

    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("puts the history under the record, where the line has both", () => {
    const worsened = entryHtml(fixtureLine("Checkout flow"));
    const order = [
      "Worse now than when it was last reported.",
      "The warning on record was worth watching",
      "Reported 4 times",
      "Contracted&nbsp;$20,000.00",
    ].map((part) => worsened.indexOf(part));

    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("says nothing about the record of a first warning", () => {
    // The clause above it has: "nobody has been told about it yet".
    expect(ITEM).not.toContain("Not reported before.");
    expect(ITEM).toContain("nobody has been told about it yet");
  });

  it("leaves no empty paragraph where a clause is absent", () => {
    expect(ITEM).not.toContain("></p>");
    expect(ITEM).not.toContain("The warning on record was");
  });

  it("carries the record and the caveat where there are any", () => {
    const unreadable = entryHtml(fixtureLine("Security audit"));
    const recovered = entryHtml(fixtureLine("Newsletter build"));

    expect(unreadable).toContain("No contract value is set");
    expect(recovered).toContain("The warning on record was worth watching");
  });

  it("links the project name rather than printing the address", () => {
    expect(ITEM).toContain('href="/projects/prj_raised"');
    expect(ITEM).not.toContain(">/projects/prj_raised<");
  });

  it("lays the clauses out in the order the text version does", () => {
    const line = fixtureLine("Newsletter build");

    expect(ITEM.indexOf("Over scope")).toBeLessThan(ITEM.indexOf("Contracted"));
    expect(entryHtml(line).indexOf("On track.")).toBeLessThan(
      entryHtml(line).indexOf("No longer flagged"),
    );
  });
});

describe("entriesHtml", () => {
  it("numbers the entries as structure rather than as text", () => {
    const markup = entriesHtml(READING);

    expect(markup.startsWith("<ol ")).toBe(true);
    expect(markup.match(/<li /g)).toHaveLength(READING.entries.length);
    expect(markup).not.toContain("1. ");
  });

  it("renders nothing at all for an empty list", () => {
    const silent = digestReading(
      buildWeeklyDigest([], new Map(), FIXTURE_TODAY),
    );

    expect(entriesHtml(silent)).toBe("");
  });
});

describe("digestBodyHtml", () => {
  const BODY = digestBodyHtml(READING);

  it("reads title, week, summary, list, basis, link, in that order", () => {
    // The fixture studio has figures, so it has the caveat about them —
    // asserted, because `indexOf("")` is 0 and would make the order below
    // pass by accident on a reading that had dropped it.
    expect(READING.basis).not.toBeNull();

    const order = [
      "Keel weekly digest",
      "Nov 30 – Dec 6, 2026",
      READING.summary,
      "<ol ",
      READING.basis ?? "",
      READING.footer,
    ].map((part) => BODY.indexOf(part));

    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("keeps the rule above the block when the caveat is absent", () => {
    // The rule and the space belong to the block under the list, not to the
    // sentence that usually opens it. Losing them with the caveat would put
    // the link 4px under the summary with nothing between them.
    const nobody = digestReading(fixtureEmptyDigest());
    const body = digestBodyHtml(nobody);

    expect(nobody.basis).toBeNull();
    expect(body).not.toContain("Figures are as of");
    expect(body).toContain(
      `<p style="${DIGEST_HTML_STYLES.footer}"><a href="${nobody.healthUrl}"`,
    );
  });

  it("gives the link its own style when the caveat carries the rule", () => {
    // The other half of the same rule, so neither paragraph can end up with
    // two top borders or with none.
    expect(BODY).toContain(
      `<p style="${DIGEST_HTML_STYLES.clause}"><a href="${READING.healthUrl}"`,
    );
  });

  it("holds the column to a readable width", () => {
    expect(BODY).toContain("max-width:640px");
  });

  it("links the footer sentence at the health page", () => {
    expect(BODY).toContain(`href="${READING.healthUrl}"`);
  });

  it("says nothing is to be shown rather than showing nothing", () => {
    const silent = digestBodyHtml(digestReading(fixtureQuietDigest()));

    expect(silent).toContain("No project is flagged and none came off");
    expect(silent).not.toContain("<ol ");
  });

  it("says what the cap left out, under the list", () => {
    const capped = digestReading(fixtureDigest(2));
    const body = digestBodyHtml(capped);
    const omitted = capped.omitted ?? "";

    expect(body).toContain(omitted);
    expect(body.indexOf(omitted)).toBeGreaterThan(body.indexOf("</ol>"));
  });
});

describe("digestHtml", () => {
  const MARKUP = digestHtml(READING);

  it("is a whole document, with a doctype and a charset", () => {
    expect(MARKUP.startsWith("<!doctype html>")).toBe(true);
    expect(MARKUP).toContain('<meta charset="utf-8">');
  });

  it("titles the document with the subject line", () => {
    expect(MARKUP).toContain(
      "<title>Keel weekly digest · Nov 30 – Dec 6, 2026</title>",
    );
  });

  it("brings its styles inline, where a client cannot strip them", () => {
    expect(MARKUP).not.toContain("<style");
    expect(MARKUP).toContain(`style="${DIGEST_HTML_STYLES.body}"`);
  });

  it("takes the browser's margin off the body, so the background reaches", () => {
    // This is also what pins the one style `htmlDocument` escapes. Every other
    // style in the message goes out raw, so a quote character in this one
    // would make it the single encoded style a mail client has to decode —
    // and the assertion below is against the document, so it fails first.
    expect(MARKUP).toContain(`<body style="${DIGEST_HTML_STYLES.page}">`);
    expect(MARKUP).not.toContain("<body>");
  });

  it("keeps the type and the padding on a div, which a client will keep", () => {
    // Gmail and Outlook both unwrap `<body>` and keep what is inside it, so
    // the style on it carries nothing a reader would miss — no font of any
    // spelling, shorthand or longhand.
    expect(DIGEST_HTML_STYLES.page).not.toContain("font");
    expect(DIGEST_HTML_STYLES.body).toContain("padding:24px");
    expect(DIGEST_HTML_STYLES.body).toContain("font-family:");
  });

  it("declares the one scheme its colours work in", () => {
    // Under both names, which is `colorSchemeMeta`'s business — asserted
    // here on the document a reader actually receives, because the failure
    // this prevents is a client rewriting the colours and nothing in this
    // repo ever seeing it.
    expect(MARKUP).toContain('<meta name="color-scheme" content="light">');
    expect(MARKUP).toContain(
      '<meta name="supported-color-schemes" content="light">',
    );
  });

  it("offers no scheme it has no styles for", () => {
    // `light dark` would be the claim that this message has a dark variant,
    // which needs a media query, which needs the style block this renderer
    // does not use. The declaration has to stay as narrow as the markup.
    expect(DIGEST_COLOR_SCHEME).toBe("light");
    expect(MARKUP).not.toContain('content="light dark"');
  });

  it("carries no script of any kind", () => {
    expect(MARKUP.toLowerCase()).not.toContain("<script");
    expect(MARKUP.toLowerCase()).not.toContain("onclick");
  });
});

describe("every style in the message", () => {
  it("is one of the house styles, none of them written at a call site", () => {
    // `DigestHtmlStyle` makes a literal at an `element` call a type error, so
    // what this still guards is the markup the type cannot see: `linkHtml`
    // builds its anchor as a raw template rather than through `element`, and
    // the `matchAll` is over the whole document rather than one function's
    // output. The length assertion is only there so a regex that matched
    // nothing cannot pass by making the loop vacuous.
    const house = Object.values(DIGEST_HTML_STYLES) as string[];
    const used = [...digestHtml(READING).matchAll(/ style="([^"]*)"/g)].map(
      (match) => match[1],
    );

    expect(used).not.toHaveLength(0);
    for (const style of used) expect(house).toContain(style);
  });
});

describe("how the house styles are written", () => {
  it("measures no length in rem, which a mail client need not resolve", () => {
    // `rem` is the root element's font size, and a message is not a document
    // with a root an author chose — Word's CSS support is a list of
    // properties and absolute units, so a declaration carrying one is
    // dropped whole rather than approximated. The column width was the one
    // that mattered and this is what stops the next one being added back
    // from a Tailwind class.
    for (const style of Object.values(DIGEST_HTML_STYLES)) {
      expect(style).not.toMatch(/\d\s*rem\b/);
    }
  });

  it("bundles no font property into the shorthand that carries three", () => {
    // The rule the body style follows, kept over the whole record so the
    // next style needing type cannot bring it back. The other shorthands
    // here — margin, padding, border — carry one idea each; this is the only
    // declaration in the message where a single parse failure costs three
    // properties, and they are the three that decide whether the message
    // looks designed or looks broken.
    for (const style of Object.values(DIGEST_HTML_STYLES)) {
      expect(style).not.toMatch(/(^|;)\s*font\s*:/);
    }
  });

  it("declares the break in both spellings, on the element that inherits", () => {
    // `overflow-wrap` is the standard property; `word-wrap` is the name Word
    // reads, and Word is what Outlook renders through. Declared once on the
    // body style, which every element in the message is inside and which the
    // property inherits down.
    expect(DIGEST_HTML_STYLES.body).toContain("word-wrap:break-word;");
    expect(DIGEST_HTML_STYLES.body).toContain("overflow-wrap:break-word;");

    const declaring = Object.entries(DIGEST_HTML_STYLES).filter(([, style]) =>
      style.includes("overflow-wrap"),
    );
    expect(declaring.map(([name]) => name)).toEqual(["body"]);
  });

  it("leaves the one em alone, where being dropped costs a hairline", () => {
    // `letter-spacing:-0.01em` on the title is the exception, and it is the
    // exception because of what losing it does: a heading tracked at its
    // natural width, which is a difference nobody will see. The rule is
    // about what a dropped declaration costs, not about the unit — and a
    // test that banned every relative length would have had to be argued
    // down on the one declaration that does not matter.
    expect(DIGEST_HTML_STYLES.title).toContain("letter-spacing:-0.01em");
  });
});

describe("a studio whose names are markup", () => {
  /** A client and a project named by somebody who meant it. */
  const HOSTILE = fixtureEntryReading({
    projectId: "prj_<x>",
    projectName: "<script>alert(1)</script>",
    clientName: 'Castle" onmouseover="alert(2)',
  });

  it("renders the project name as text rather than as a tag", () => {
    const markup = entryHtml(HOSTILE);

    expect(markup).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(markup.toLowerCase()).not.toContain("<script");
  });

  it("renders the client name without ending an attribute", () => {
    const markup = entryHtml(HOSTILE);

    expect(markup).toContain("&quot; onmouseover=&quot;");
    expect(markup.toLowerCase()).not.toContain(' onmouseover="');
  });

  it("escapes an id on its way into the href", () => {
    expect(entryHtml(HOSTILE)).toContain('href="/projects/prj_%3Cx%3E"');
  });
});

describe("a message whose every value is markup", () => {
  /**
   * A value that closes the paragraph it is in, opens a script and leaves an
   * attribute hanging — the three shapes an injection takes in a document
   * built as a string.
   */
  const HOSTILE =
    '</p><script>alert(1)</script><a href="javascript:alert(2)" onload="alert(3)';

  /** The same value in every position a reading has one. */
  const READING_OF_MARKUP = {
    ...READING,
    subject: HOSTILE,
    title: HOSTILE,
    week: HOSTILE,
    summary: HOSTILE,
    nothingToList: HOSTILE,
    omitted: HOSTILE,
    basis: HOSTILE,
    footer: HOSTILE,
    healthUrl: HOSTILE,
    entries: [
      {
        ...fixtureEntryReading({
          projectName: HOSTILE,
          clientName: HOSTILE,
          projectId: HOSTILE,
        }),
        // A development, so the heading's `<strong>` is in the document the
        // tags below are counted from: a line that is news is the one entry
        // shape carrying an element the others do not.
        movement: "raised" as const,
        verdict: HOSTILE,
        clause: HOSTILE,
        record: HOSTILE,
        caveat: HOSTILE,
        history: HOSTILE,
        figures: [{ label: HOSTILE, value: HOSTILE }],
      },
    ],
  };

  /** The whole document, every string in it chosen by somebody hostile. */
  const DOCUMENT = digestHtml(READING_OF_MARKUP);

  /** Every tag in a document, by name, opening and closing alike. */
  const tagNames = (markup: string): readonly string[] =>
    [...markup.matchAll(/<\/?([a-z0-9!]+)/gi)].map(([, name]) =>
      name.toLowerCase(),
    );

  it("writes no tag this renderer did not write", () => {
    // The assertion the escaping exists for, made over the document rather
    // than over one interpolation: a value that reached the markup unescaped
    // anywhere in it is a tag here that is not in this list.
    expect([...new Set(tagNames(DOCUMENT))].sort()).toEqual([
      "!doctype",
      "a",
      "body",
      "div",
      "h1",
      "head",
      "html",
      "li",
      "meta",
      "ol",
      "p",
      "strong",
      "title",
    ]);
  });

  it("opens no attribute a value asked for", () => {
    // A quote that ended a style or an href would put the rest of the value
    // beside it as an attribute of its own — which is the whole of an
    // injected handler, in a document served from this app's own origin. The
    // quote in the pattern is the point of it: the same words appear in the
    // document as text, where the quote around them is `&quot;` and the parser
    // reads an attribute nowhere.
    expect(DOCUMENT).not.toMatch(/\son[a-z]+="/i);
    expect(DOCUMENT).not.toContain('href="javascript:');
    expect(DOCUMENT).toContain("onload=&quot;");
  });
});

describe("a studio whose names are nothing", () => {
  /** A project and a client named with characters `trim` does not remove. */
  const BLANK = fixtureEntryReading({
    projectName: "\u0085",
    clientName: "\u001b",
  });

  it("never renders a link with no words between its tags", () => {
    // A link announced as its own address, and nothing for a mouse to hit.
    const markup = entryHeadingHtml(BLANK);

    expect(markup).not.toContain("></a>");
    expect(markup).toContain(`>${UNNAMED_PROJECT}</a>`);
  });

  it("names the client rather than leaving the separator bare", () => {
    expect(entryHeadingHtml(BLANK)).toContain(UNNAMED_CLIENT);
  });
});
