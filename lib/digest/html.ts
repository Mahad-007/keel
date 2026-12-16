import { escapeHtml, htmlDocument } from "@/lib/html";

import { isDigestDevelopment } from "./movement";
import {
  type DigestEntryReading,
  type DigestFigure,
  type DigestReading,
} from "./reading";

/**
 * The digest as HTML.
 *
 * Built as a string rather than as a component, which is the opposite of
 * everything else in this app and is the right way round here. A mail client
 * is not a browser: it strips `<head>` styles, ignores half of CSS, and in
 * Outlook's case renders through Word. What survives is inline styles on
 * simple elements, and what that needs is exact control of the markup — which
 * is what a template produces and what JSX, with its whitespace rules and its
 * component boundaries, makes harder to see.
 *
 * It is also not a page. There is no interaction, no state, nothing to
 * hydrate, and no second render — a message is generated once and then it is
 * bytes. A server component would buy nothing and cost the ability to assert
 * on the output character by character, which for something nobody can check
 * after it is sent is the thing worth having.
 *
 * Every value interpolated below goes through `escapeHtml`. A client called
 * `<b>Harbour</b>` would otherwise be bold in somebody's inbox, and a client
 * named by somebody who meant it would be rather more than bold.
 */

/**
 * The styles, inline, one per kind of thing in the message.
 *
 * Inline because a mail client that keeps a `<style>` block is a mail client,
 * not all of them. Gmail strips it from forwarded mail, Outlook rewrites it,
 * and the failure is silent: the message arrives as unstyled serif text at
 * whatever width the window is, which is legible and looks like a mistake.
 *
 * A record rather than literals in the markup, so the same kind of thing is
 * the same size and colour everywhere it appears, and so the house style is
 * one object to read rather than nine attributes to compare.
 *
 * Plain and dense, like the app. A system font stack so it renders as the
 * reader's own interface rather than as a brochure, real line height, one
 * accent of weight on the heading and no colour used to carry meaning —
 * nothing here depends on seeing a shade, because a digest is read in dark
 * mode, in a terminal, and by people who cannot see it at all.
 */
export const DIGEST_HTML_STYLES = {
  /**
   * The document's own `<body>`, and the only rule here a mail client will
   * not see — Gmail and Outlook both unwrap the body and keep what is inside
   * it, which is why every other style below sits on a `div`.
   *
   * It exists for the preview, where the document is the whole page: a browser
   * gives `<body>` an 8px margin, so the message's background stops 8px short
   * of every edge and its 24px of padding reads as 32. The strip left over is
   * the browser's canvas, which in dark mode is dark — a frame around a white
   * message that looks like a rendering fault and is not in any client.
   */
  page: "margin:0;padding:0;background:#ffffff;",
  /**
   * The type, the colour and the padding over the whole message, on the
   * element a client keeps.
   *
   * The three font properties are written out rather than taken together in
   * the `font` shorthand, which is the same argument the column width makes
   * about its unit. A shorthand is *one* declaration carrying three things,
   * so a client that cannot parse it drops the family, the size and the line
   * height at once — and what arrives is the client's own default serif at
   * its own default size, which is legible and looks like a mistake. Written
   * out, each is dropped on its own, and the two that every client
   * understands survive the one that might not.
   *
   * The shorthand also resets what it does not mention — weight, style,
   * variant — which is harmless on a div inheriting nothing and would be a
   * silent trap on anything further in. The longhands say only what they say.
   *
   * The break is the one rule here that answers something the plain-text part
   * answers too, and it is declared in both spellings for the reason the
   * colour scheme is declared in two metas. A project name may be 120
   * characters and a client's the same, and nothing stops either being typed
   * without a space in it — at which point it is one word wider than the
   * column, and a word wider than its container does not wrap: it runs out of
   * the 640px frame and takes a horizontal scrollbar, or a clipped line, with
   * it. `wrapLines` breaks exactly that word in the text part, where it would
   * otherwise push one line past 78 columns, so leaving it unbroken here
   * would be the two halves of one message disagreeing about the same name.
   *
   * `overflow-wrap` is the standard property and `word-wrap` is the name
   * Internet Explorer shipped it under, which is the name Word understands —
   * and Word is what Outlook renders through. Two declarations, so a client
   * that reads either one of them breaks the word; `break-word` rather than
   * `anywhere`, so a word is broken only when it will not fit on a line of
   * its own and an ordinary name is left where it was.
   *
   * It is inherited, which is why it is declared once here rather than on the
   * heading, the clauses and the figures separately: `overflow-wrap` is an
   * inherited property, and every element in the message is inside this div.
   */
  body: "padding:24px;background:#ffffff;color:#18181b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;word-wrap:break-word;overflow-wrap:break-word;",
  /**
   * The column the message is read in, and the one length here that was
   * written in the app's units rather than the medium's.
   *
   * Pixels, because `rem` is a unit of the root element's font size and a
   * message has no root element it can rely on: Outlook renders through Word,
   * whose CSS support is a list of properties and absolute units, and a
   * declaration it cannot parse is dropped whole. A dropped `max-width` is
   * not a slightly wider column — it is the message at whatever width
   * somebody dragged the window to, which is the one outcome this declaration
   * exists to prevent, in the one client this file is written as a string for.
   *
   * 640px is what 40rem was at the default root size, so nothing about the
   * message changes where the unit worked. Everything else in this record is
   * already in pixels; this was the odd one out because `max-w-prose` and its
   * neighbours are how the app's own pages are laid out, and a mail client is
   * not a page.
   */
  frame: "max-width:640px;margin:0 auto;",
  title: "margin:0;font-size:20px;font-weight:600;letter-spacing:-0.01em;",
  week: "margin:2px 0 0;color:#52525b;",
  summary: "margin:16px 0 0;",
  list: "margin:24px 0 0;padding:0 0 0 24px;",
  item: "margin:0 0 20px;padding:0;",
  heading: "margin:0;",
  clause: "margin:4px 0 0;",
  muted: "margin:4px 0 0;color:#52525b;",
  figures: "margin:8px 0 0;color:#52525b;font-variant-numeric:tabular-nums;",
  note: "margin:24px 0 0;color:#52525b;",
  footer: "margin:24px 0 0;padding-top:16px;border-top:1px solid #e4e4e7;",
  link: "color:#18181b;",
} as const;

/**
 * One of the house styles, and nothing else.
 *
 * The one value in this file that reaches an attribute without going through
 * `escapeHtml`, which is the rule the rest of the module keeps without
 * exception — so it is held to the record instead. Every style in the message
 * is a constant written in this file, and the type says so: a caller cannot
 * derive one from a project name, a stored setting or a search param, which is
 * the only way a `style="…"` could be closed early and an event handler opened
 * beside it in a same-origin document full of a studio's own names.
 *
 * Narrowing the type rather than escaping the value, because escaping it would
 * change what lands in an inbox. `font:…'Segoe UI'…` would go out as
 * `&#39;Segoe UI&#39;`, which a browser decodes before the CSS parser sees it
 * and a mail client that reads style attributes with a regular expression may
 * not. The attribute is safe because of where its contents come from, and this
 * is that fact written down where the compiler can hold it.
 *
 * `htmlDocument` makes the opposite choice about the one style it takes, and
 * both are right for where they sit. That function is shared and takes a
 * string from any caller, so escaping is the only guarantee available to it;
 * this module owns a closed record of nine constants, so the stronger
 * guarantee is available and costs no bytes. The seam between them is
 * `styles.page`, which is passed through `htmlDocument` and therefore escaped
 * — a test holds it to characters escaping does not touch, so one message
 * cannot end up with one style encoded and the rest raw.
 */
export type DigestHtmlStyle =
  (typeof DIGEST_HTML_STYLES)[keyof typeof DIGEST_HTML_STYLES];

/**
 * The five elements this message is made of.
 *
 * The other half of the template `element` builds, and the other position in
 * it that no value reaches. Narrowed for the same reason the style is: a tag
 * name is written in this file or it is a mistake, and a parameter typed
 * `string` says the opposite to whoever reads the signature next.
 *
 * Five rather than a list of what a mail client supports. The message is a
 * heading, paragraphs and a numbered list inside two frames, which is as much
 * markup as survives Outlook — a sixth element is a decision about the
 * message, and it belongs in a diff that can be read as one.
 */
type DigestHtmlTag = "div" | "h1" | "li" | "ol" | "p";

/** One element, with a style and markup already built, on one line. */
function element(
  name: DigestHtmlTag,
  style: DigestHtmlStyle,
  content: string,
): string {
  return `<${name} style="${style}">${content}</${name}>`;
}

/**
 * A paragraph in one of the house styles.
 *
 * The content is markup rather than a value — some paragraphs carry a link or
 * a bold run — so it is not escaped here. Everything that goes into one is
 * escaped where it is interpolated, which is the rule the whole file keeps.
 */
export function paragraphHtml(style: DigestHtmlStyle, content: string): string {
  return element("p", style, content);
}

/**
 * What holds a figure's label to its value: a space that is not a break.
 *
 * The six figures are one paragraph for a client to wrap, which is the whole
 * reason the HTML part does not break them at three the way the text part
 * does — and a client given a row of twelve words wraps wherever it runs out
 * of room, including between "Burned" and the figure it is the label for. At
 * phone width that happens on most lines: a label at the end of one line and
 * a number at the start of the next, in a row whose point is that no number
 * in it is unlabelled.
 *
 * `FIGURES_PER_LINE` is the text part's answer to the same question, and this
 * is the HTML part's — there is no width at which three figures of the largest
 * sums this app can hold overrun seventy-eight columns, so the text part gets
 * the guarantee by arithmetic, and a client's window has no width to do
 * arithmetic about.
 *
 * An entity rather than the character, for the reason the middot is one: a
 * client that reads neither the charset nor the header renders the entity and
 * mangles the character. It is the one piece of punctuation in this message
 * that is invisible until it is wrong, which makes it the one least worth
 * leaving to an encoding.
 */
export const FIGURE_SPACE_HTML = "&nbsp;";

/**
 * One figure: its label, then its value.
 *
 * The label in the reader's ordinary weight and the value after it, the same
 * way round as the plain-text version. A table of six columns would be the
 * obvious markup and it is the wrong one for a message — six columns at
 * phone width is either six characters each or a horizontal scrollbar, and
 * the figures are the part of a line a reader checks rather than scans.
 *
 * The two are bound with `FIGURE_SPACE_HTML`, so the pair wraps as one thing:
 * a client may break this row between figures, which is where the middots are,
 * and not inside one.
 */
export function figureHtml(figure: DigestFigure): string {
  return `${escapeHtml(figure.label)}${FIGURE_SPACE_HTML}${escapeHtml(figure.value)}`;
}

/**
 * What separates two things sharing a line: the middot the text version uses,
 * as an entity.
 *
 * Named for the job rather than for the figures, because the figures are not
 * the only ones doing it — the heading puts it between a project and its
 * client too. Under the old name a change to what separates two figures would
 * have moved the heading as well, in a message nobody can check after it is
 * sent. Both call sites use it deliberately: the message has one inline
 * separator and this is it.
 *
 * An entity rather than the character, and the rule it follows is worth
 * stating once for the file: punctuation *this module writes* goes out as an
 * entity, and values that pass through it go out as themselves, escaped. The
 * document declares UTF-8 and the response header repeats it, so both are
 * read correctly — but a mail client that ignores both renders the entity and
 * mangles the character, and the punctuation is the half of that this module
 * can do anything about.
 */
export const INLINE_SEPARATOR_HTML = "&nbsp;&middot; ";

/**
 * All six figures of one entry, on one wrapping line.
 *
 * One paragraph rather than the text version's two lines, because markup
 * wraps and plain text does not: a client can break this where it needs to,
 * and breaking it here at three would put a hard break in the middle of a
 * line on a wide screen.
 */
export function figuresHtml(figures: readonly DigestFigure[]): string {
  return paragraphHtml(
    DIGEST_HTML_STYLES.figures,
    figures.map(figureHtml).join(INLINE_SEPARATOR_HTML),
  );
}

/** What separates the movement from the project it is about. */
export const HEADING_SEPARATOR_HTML = "&nbsp;&mdash; ";

/**
 * A link: the address in the attribute, the words between the tags.
 *
 * Both escaped, and the address is the one that matters — `escapeHtml` takes
 * the quote characters out, so a value interpolated into `href` cannot end
 * the attribute and start an `onclick` beside it. The addresses this app
 * builds are paths and ids, and the ids are escaped again by `projectPath`;
 * this is the layer that holds whatever the base URL turns out to be.
 *
 * The anchor is built here rather than through `element`, because it is the
 * one element in the message carrying an attribute besides its style. That
 * leaves its `style` outside the narrowing every other one gets, so the
 * annotation is written out: a local with a declared type, which a later
 * change deriving the value from anything else cannot satisfy.
 */
export function linkHtml(href: string, text: string): string {
  const address = escapeHtml(href);
  const style: DigestHtmlStyle = DIGEST_HTML_STYLES.link;
  return `<a href="${address}" style="${style}">${escapeHtml(text)}</a>`;
}

/**
 * The heading of one entry: what has happened to it, which project, whose.
 *
 * The movement in bold where it is a development — a first warning, a
 * deterioration, a change of reason, figures that stopped working — and in the
 * ordinary weight where it is not. That is the one thing this renderer decides
 * for itself, and it decides it with `isDigestDevelopment` rather than by
 * naming movements, so a seventh one is weighted by the same rule the summary
 * line counts by.
 *
 * Weight rather than colour, because a reader in dark mode, in a client that
 * strips styles, or with no sight of the screen at all gets the same message.
 * The bold is an accent on a page that has no other; it is not what carries
 * the meaning, which is the word itself.
 *
 * The project name is the link. A reader who has decided to act clicks the
 * thing they decided about, and a bare URL at the end of the line is what the
 * plain-text version has to do rather than what this one should.
 */
export function entryHeadingHtml(line: DigestEntryReading): string {
  const movement = escapeHtml(line.heading);
  return paragraphHtml(
    DIGEST_HTML_STYLES.heading,
    [
      isDigestDevelopment(line.movement)
        ? `<strong>${movement}</strong>`
        : movement,
      HEADING_SEPARATOR_HTML,
      linkHtml(line.url, line.project),
      INLINE_SEPARATOR_HTML,
      escapeHtml(line.client),
    ].join(""),
  );
}

/**
 * One clause, as a paragraph, or nothing where there is no clause.
 *
 * Null in, empty string out, so the caller can join a list of them without
 * filtering — and so an absent caveat leaves no empty paragraph behind it,
 * which in a mail client is a margin rather than nothing.
 */
export function clauseHtml(
  style: DigestHtmlStyle,
  clause: string | null,
): string {
  return clause === null ? "" : paragraphHtml(style, escapeHtml(clause));
}

/**
 * One entry as an item of the list.
 *
 * The same order as the plain-text version, for the same reasons: where it
 * is, what has happened to it, what was said before, when, what the verdict
 * could not see, and the figures. A reader who gets both parts of a message
 * — and a client that shows the text part when images are off — must not find
 * the two laid out differently.
 *
 * The clauses are muted below the first two because they are the ones a
 * reader skips: the verdict and the movement are what the line says, and the
 * record, the history and the caveat are what somebody reads once they have
 * decided to care. Colour as emphasis rather than as meaning — the order says
 * the same thing to a reader who cannot see either.
 *
 * `clauseHtml` for the three that can be absent. The verdict and the movement
 * clause are on every line — their types say so — and putting those through
 * the nullable path would be two call sites whose empty branch nothing can
 * reach, which is two invitations to believe the opposite.
 *
 * No link at the end. The project's name at the top is the link, which is
 * where a reader would click; the plain-text version writes the address out
 * because it has no other way.
 */
export function entryHtml(line: DigestEntryReading): string {
  return element(
    "li",
    DIGEST_HTML_STYLES.item,
    [
      entryHeadingHtml(line),
      paragraphHtml(DIGEST_HTML_STYLES.clause, escapeHtml(line.verdict)),
      paragraphHtml(DIGEST_HTML_STYLES.clause, escapeHtml(line.clause)),
      clauseHtml(DIGEST_HTML_STYLES.muted, line.record),
      clauseHtml(DIGEST_HTML_STYLES.muted, line.history),
      clauseHtml(DIGEST_HTML_STYLES.muted, line.caveat),
      figuresHtml(line.figures),
    ].join(""),
  );
}

/**
 * The list, as an ordered list.
 *
 * `<ol>` rather than a sequence of blocks, which is what gets the numbering
 * the plain-text version builds by hand — and gets it as structure rather than
 * as text, so a screen reader announces "4 of 6" and a reader forwarding the
 * fourth item can say which. The numbers also make the cap legible: a list
 * that stops at twelve above a sentence saying seven more exist is a message
 * whose arithmetic a reader can check.
 *
 * Nothing at all for an empty list, rather than an empty `<ol>`, which in a
 * mail client is a margin and an indent around nothing.
 */
export function entriesHtml(reading: DigestReading): string {
  if (reading.entries.length === 0) return "";
  return element(
    "ol",
    DIGEST_HTML_STYLES.list,
    reading.entries.map(entryHtml).join(""),
  );
}

/**
 * The whole message, inside the frame it is read in.
 *
 * Two nested elements: one that sets the type and the background over
 * everything, and one that holds the column to a readable width. A mail
 * client's window is whatever width somebody dragged it to, and a 1,400-pixel
 * line of text is a line nobody's eye can track back from.
 *
 * The order is the plain-text version's: what this is, which week, what it
 * adds up to, the list, what the list left out, and the two sentences under
 * it. Same message, same sequence, one laid out in markup and the other in
 * indentation.
 *
 * The caveat about the figures goes above the link rather than below it,
 * because it is about what has just been read. Under the link it reads as
 * small print attached to the health page, which is the one page it is not
 * about.
 *
 * The rule and the space above it belong to the block under the list rather
 * than to the caveat that usually opens it, so they go on whichever of the
 * two paragraphs comes first. A studio with no figures has no caveat, and the
 * `footer` style left where it was would take the rule out of the message
 * along with the sentence — leaving the link 4px under the summary with
 * nothing to separate them.
 */
export function digestBodyHtml(reading: DigestReading): string {
  const body = [
    element("h1", DIGEST_HTML_STYLES.title, escapeHtml(reading.title)),
    paragraphHtml(DIGEST_HTML_STYLES.week, escapeHtml(reading.week)),
    paragraphHtml(DIGEST_HTML_STYLES.summary, escapeHtml(reading.summary)),
    clauseHtml(DIGEST_HTML_STYLES.note, reading.nothingToList),
    entriesHtml(reading),
    clauseHtml(DIGEST_HTML_STYLES.note, reading.omitted),
    clauseHtml(DIGEST_HTML_STYLES.footer, reading.basis),
    paragraphHtml(
      reading.basis === null
        ? DIGEST_HTML_STYLES.footer
        : DIGEST_HTML_STYLES.clause,
      linkHtml(reading.healthUrl, reading.footer),
    ),
  ].join("");

  return element(
    "div",
    DIGEST_HTML_STYLES.body,
    element("div", DIGEST_HTML_STYLES.frame, body),
  );
}

/**
 * The one scheme this message's colours work in: light.
 *
 * Declared rather than left unsaid, and what it buys is a client *not*
 * intervening. Every colour above is written out — a white background, near
 * black text, one grey for the clauses a reader skips — and a client showing
 * that in a dark interface will otherwise do its own transform on it. The
 * transforms differ and the bad one is common: a background darkened while a
 * colour the author set stays where it is, which is this message's text at
 * `#18181b` on something close to it.
 *
 * It says `light` rather than `light dark` because `light dark` is a claim
 * this message cannot support. A dark variant needs a media query, which
 * needs a `<style>` block, which is the one thing the top of this file says a
 * client will strip — so there is no honest way to offer two schemes here,
 * and offering one that does not exist is how a reader ends up with the
 * client's own guess.
 *
 * That is a difference from the app's own pages, which do have a dark mode,
 * and it is the right difference: a page is rendered by a browser this app
 * sends CSS to, and a message is rendered by a client nobody chose. The
 * preview inherits the message's answer rather than the app's, because what
 * the preview is for is seeing what will arrive.
 */
export const DIGEST_COLOR_SCHEME = "light";

/**
 * The digest as a whole HTML document.
 *
 * A document rather than a fragment, because what this produces is sent and
 * served rather than embedded: a mail body is a document, and the preview
 * route answers with one. A fragment would leave the doctype and the charset
 * to each caller, which is two places for a message to arrive in quirks mode
 * with its en dashes mangled.
 *
 * The subject is the document's title, so a preview in a browser tab says
 * which week is on screen and a message saved to disk is named for it.
 */
export function digestHtml(reading: DigestReading): string {
  return htmlDocument(reading.subject, digestBodyHtml(reading), {
    bodyStyle: DIGEST_HTML_STYLES.page,
    colorScheme: DIGEST_COLOR_SCHEME,
  });
}
