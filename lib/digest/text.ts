import { joinBlocks, joinLines, wrapLines, type WrapOptions } from "@/lib/text";

import {
  type DigestEntryReading,
  type DigestFigure,
  type DigestReading,
} from "./reading";

/**
 * The digest as plain text.
 *
 * Not a fallback. It is what a reader on a terminal mail client gets, what a
 * screen reader reads without fighting a table layout, what survives being
 * pasted into a ticket or a chat message, and what every mail client shows
 * when images and styles are off — which in a lot of studios is all of them.
 * A plain-text part that read like a stripped-down HTML one would be the half
 * of the message that got less thought, and it is the half more people read.
 *
 * So it is laid out rather than flattened: the figures are grouped, the
 * clauses are indented under the line they belong to, and the link is on its
 * own line where a client can find it and a reader can copy it. Nothing here
 * decides a word — `digestReading` did that — which is what keeps this version
 * and the HTML one the same message.
 */

/** Two spaces, which is the indent the clauses under a line sit at. */
export const DIGEST_TEXT_INDENT = "  ";

/**
 * Where a continued clause picks up: two spaces further in.
 *
 * A hanging indent, so a clause that ran past the width is visibly the same
 * clause rather than the next one. Without it a wrapped sentence and a new
 * sentence start in the same column, and a block of six clauses reads as a
 * block of nine.
 */
const DIGEST_TEXT_CONTINUATION = `${DIGEST_TEXT_INDENT}  `;

/**
 * How wide the message is written: seventy-eight characters.
 *
 * The convention for plain-text mail, and it is a convention rather than a
 * rule because of what quoting does. A reply indents every line by two
 * characters, so eighty wraps on the first reply and seventy-eight survives
 * one — and the figure lines are built to fit inside it for the same reason.
 *
 * It is not a limit the links obey. A project URL is one word, and the one
 * line that carries an address is wrapped without the break policy, which is
 * deliberate: a line that overruns is a line somebody's client wraps for them,
 * and a URL split across two is a link that does not work and that nobody can
 * see is broken. Every other line holds to the width, names included — the
 * link lines are the exception and they are the only one.
 */
export const DIGEST_TEXT_WIDTH = 78;

/**
 * The space in front of a separator, which is not a place a line may break.
 *
 * A separator stands *between* two things, and a line that opens with one has
 * lost the first of them: `wrapLines` breaks on spaces, so a heading whose
 * project name ends two columns short of the width puts the middot at the head
 * of the continuation, where four spaces of indent in front of it read as a
 * bullet and the line reads as an item of some list. The break that was wanted
 * is the one after the separator, which is still available.
 *
 * It is a no-break space rather than a rule in the wrapper, because which
 * strings are separators is a fact about this message rather than about text:
 * `wrapLines` is handed words and has no way to tell a middot standing between
 * two names from a middot somebody typed in one.
 *
 * The HTML part writes it as `&nbsp;` and for the same reason — there, the
 * client does the wrapping and the window it wraps to is unknown, so the
 * narrow case the text part meets at one width the HTML part meets at many.
 */
const SEPARATOR_SPACE = "\u00a0";

/**
 * What separates two things sharing a line: a middot with air around it.
 *
 * The heading's project and client as well as two figures, which is why it is
 * named for the job. `INLINE_SEPARATOR_HTML` is the same decision spelled as
 * an entity, and the two have to stay the same character: a reader with both
 * parts of the message must not find one punctuated differently.
 *
 * The air on the left is `SEPARATOR_SPACE`, so the middot cannot be left to
 * open a line on its own.
 */
export const INLINE_SEPARATOR = `${SEPARATOR_SPACE}· `;

/**
 * What separates the movement from the project it is about: an em dash.
 *
 * A constant because the heading is the one line both renderings build from
 * the same three pieces, and `html.ts` has named its copy since the day it was
 * written. Spelled out here, this was the one separator in the message that
 * could be changed in one rendering and not the other.
 *
 * Bound to the movement in front of it like the middot, though the movement is
 * a short label at the head of a line and no width wraps there. The two
 * separators are one decision and a message punctuated by two rules is a
 * message somebody will unify in whichever direction they read first.
 */
export const HEADING_SEPARATOR = `${SEPARATOR_SPACE}— `;

/**
 * How many figures go on one line: three.
 *
 * A width decision, and it belongs to the medium rather than to the figures —
 * the HTML version puts all six in one row, where the markup can wrap them.
 * Six on one line of text is a hundred and five characters, which is past
 * where a plain-text mail wraps and well past where a phone does, and a figure
 * that wraps mid-label is worse than a figure on the next line.
 *
 * Three rather than two or four because of where the break falls. The first
 * three are what was agreed, what it cost and where the cost came from; the
 * last three are the readings taken over the top of them. The line break lands
 * on the same seam `DIGEST_FIGURE_LABELS` is ordered around.
 */
export const FIGURES_PER_LINE = 3;

/**
 * One line of figures: each label beside its value, separated by middots.
 *
 * The label is on every figure rather than in a header row above the entries,
 * because a plain-text message has no columns a reader can scroll back up to.
 * A line reading `$10,000.00 · $12,000.00 · 120h` is three numbers nobody can
 * identify, and the one that matters is the second.
 */
export function figuresLine(figures: readonly DigestFigure[]): string {
  return figures
    .map((figure) => `${figure.label} ${figure.value}`)
    .join(INLINE_SEPARATOR);
}

/**
 * The figures of one entry, over as many lines as they need.
 *
 * Chunked rather than split at a named position, so a seventh figure joins the
 * second line rather than widening the first past where it wraps.
 */
export function figuresLines(
  figures: readonly DigestFigure[],
): readonly string[] {
  const lines: string[] = [];
  for (let at = 0; at < figures.length; at += FIGURES_PER_LINE) {
    lines.push(figuresLine(figures.slice(at, at + FIGURES_PER_LINE)));
  }
  return lines;
}

/**
 * The heading of one entry: its position, what has happened to it, and whose
 * engagement it is.
 *
 * Numbered, which is the one thing the text version does that the HTML one
 * does not have to. A reader cannot point at a paragraph in a plain-text mail,
 * and "the third one" is how somebody forwards a line of this to the person
 * who has to deal with it. The number is also what makes the cap legible: a
 * list that ends at 12 above a sentence saying 7 more are not listed is a
 * message whose arithmetic a reader can check.
 *
 * The movement first and the project second, which is the opposite of how a
 * table reads and right for a message. A digest is skimmed for what is new,
 * not looked up by project — a reader scanning the left edge for "Newly
 * flagged" finds it in one pass, where a list of project names makes them read
 * every line to the dash.
 */
export function entryHeading(
  line: DigestEntryReading,
  position: number,
): string {
  return [
    `${position}. ${line.heading}`,
    HEADING_SEPARATOR,
    line.project,
    INLINE_SEPARATOR,
    line.client,
  ].join("");
}

/**
 * One line of the message, wrapped and prefixed.
 *
 * The single place in this file that knows how wide the message is and whether
 * a word in it may be broken. Everything a reader receives goes through it —
 * the paragraphs, the headings, the indented clauses and the two addresses —
 * so a correction to either decision lands once. It had the width in two
 * places once and they agreed; what they would not have survived is the next
 * correction to one of them.
 *
 * `wrapLines` owns the prefixes, which is why this is a pass-through rather
 * than arithmetic: a line's room comes from the prefix that line carries,
 * which a caller indenting afterwards cannot know. See `WrapOptions`.
 *
 * Breaking an over-long word is the default here and the reason is the text
 * this file wraps: almost all of it is a clause the digest wrote plus a name
 * somebody typed, and a studio that names an engagement in seventy-five
 * unbroken characters would otherwise push one line past the width and take
 * the message's layout with it. The exception is the line holding an address,
 * which asks for `breakLongWords: false` at the call site — written there, in
 * one word, rather than left to be inferred from a line that bypassed this
 * function.
 */
function wrapped(line: string, options: WrapOptions = {}): readonly string[] {
  return wrapLines(line, DIGEST_TEXT_WIDTH, {
    breakLongWords: true,
    ...options,
  });
}

/**
 * A paragraph, wrapped to the width of the message.
 *
 * The summary and the basis are the two sentences in this message long enough
 * to need it — both are a hundred-odd characters, and both sit flush against
 * the left margin, which is what passing no prefixes says.
 */
export function paragraph(text: string): string {
  return joinLines(wrapped(text));
}

/**
 * Every line under a heading, indented and wrapped, absences left out.
 *
 * The absences go before the wrapping rather than through it. `joinLines`
 * drops a null wherever it finds one, so carrying it two calls further only to
 * discard it there made the wrap signature say it handled something it did
 * not.
 *
 * Both prefixes, so a clause's first line is measured against the two columns
 * it carries and its continuations against the four theirs do.
 */
function indented(lines: readonly (string | null)[]): string {
  return joinLines(
    lines
      .filter((line) => line !== null)
      .flatMap((line) =>
        wrapped(line, {
          firstPrefix: DIGEST_TEXT_INDENT,
          restPrefix: DIGEST_TEXT_CONTINUATION,
        }),
      ),
  );
}

/**
 * One entry as a block of plain text.
 *
 * The order is what a reader asks in: where it is, what has happened to it,
 * what was said before, when, what the verdict could not see, the figures, and
 * the link. Each of the first five is a sentence somebody can stop at — a
 * reader who only wanted to know whether this is news reads two lines and
 * moves on, and the figures are there for the one who did not.
 *
 * The caveat comes after the history rather than before it, which is the one
 * ordering worth defending. It is a statement about the *verdict* rather than
 * about the project — what the assessment could not see — so it belongs below
 * everything the assessment did say. Put above the history it reads as the
 * reason the project is flagged, which it is not.
 *
 * The link is last and on its own line, because that is where a mail client
 * can find it and a reader can copy it without taking a full stop with them.
 * It is kept out of `indented` — everything in that block may be broken at the
 * width if it has to be, and an address may not — but it goes through
 * `wrapped` with the break policy turned off rather than being concatenated by
 * hand. Both spellings produce the same bytes today, because a URL is one word
 * and there is nothing to wrap. The difference is what the file says about
 * itself: with the line built by hand, the one place that knew the width did
 * not know about the one line that must not obey it, and the next change to
 * the wrap would have looked like it covered this and would not.
 */
export function entryText(line: DigestEntryReading, position: number): string {
  return joinLines([
    ...wrapped(entryHeading(line, position), {
      restPrefix: DIGEST_TEXT_CONTINUATION,
    }),
    indented([
      line.verdict,
      line.clause,
      line.record,
      line.history,
      line.caveat,
      ...figuresLines(line.figures),
    ]),
    ...wrapped(line.url, {
      firstPrefix: DIGEST_TEXT_INDENT,
      breakLongWords: false,
    }),
  ]);
}

/**
 * Everything above the list: what this is, which week, and what it adds up to.
 *
 * Three lines, and the summary is separated from the other two by a blank one
 * because it is the only one of the three a reader has to read. The title and
 * the week identify the message — they are what somebody scans a folder for —
 * and the summary is the message, on most weeks the whole of it.
 *
 * No rule under the title and no capitals. A plain-text mail full of `=====`
 * is a mail that was laid out as if it were a document, and this one is read
 * in a window of unknown width by somebody who has thirty seconds.
 */
export function headerText(reading: DigestReading): string {
  return joinBlocks([
    joinLines([reading.title, reading.week]),
    paragraph(reading.summary),
  ]);
}

/**
 * Everything under the list: what the figures are a reading of, and where to
 * go for the rest.
 *
 * The basis first, because it is a caveat about what has just been read rather
 * than an invitation to read more. A reader who stops at the end of the list
 * has had the figures; this is the sentence that stops them subtracting two
 * digests to get a week's burn. It is absent for a studio with no figures to
 * caveat, and `joinBlocks` closes the gap above the link rather than leaving
 * a blank line where the small print was.
 *
 * The link under the sentence that names it rather than inside it, for the
 * reason every entry's link is on its own line: a URL inside a sentence takes
 * the full stop with it when somebody copies it. Through `wrapped` with the
 * break policy off, like the entries' addresses, so no line in the message is
 * laid out anywhere but there.
 */
export function footerText(reading: DigestReading): string {
  return joinBlocks([
    reading.basis === null ? null : paragraph(reading.basis),
    joinLines([
      paragraph(reading.footer),
      ...wrapped(reading.healthUrl, { breakLongWords: false }),
    ]),
  ]);
}

/**
 * The list, numbered from one, with a blank line between entries.
 *
 * Numbered here rather than inside `entryText`, which takes the position as an
 * argument for exactly this reason: the numbers are a property of the list and
 * not of an entry. A line pulled out of a digest and forwarded on its own has
 * no position, and an entry that numbered itself would carry a one into every
 * message it was quoted in.
 *
 * Nothing at all for an empty list, rather than a blank block, so `joinBlocks`
 * can close the gap and the sentence standing in for the list sits where the
 * list would have been.
 */
export function entriesText(reading: DigestReading): string {
  return joinBlocks(
    reading.entries.map((line, index) => entryText(line, index + 1)),
  );
}

/**
 * The whole digest as plain text.
 *
 * Five blocks, and two of them are usually absent: the sentence that stands in
 * for an empty list, and the one that says the list is shorter than the
 * studio. `joinBlocks` drops them, so a message that has neither has no gap
 * where they would have been — which is what keeps a quiet week from looking
 * like a message with something missing from it.
 *
 * The cap's sentence goes under the list rather than over it, because it is
 * about where the list stops. Over the list it reads as a warning about what
 * follows, and a reader who has just been told seven projects are missing
 * reads the twelve that are there differently.
 *
 * One trailing newline, because this is a whole file rather than a block to be
 * joined with others. Every tool that reads text expects a final newline, and
 * a terminal printing a file without one leaves the prompt on the last line of
 * the message.
 */
export function digestText(reading: DigestReading): string {
  return `${joinBlocks([
    headerText(reading),
    reading.nothingToList === null ? null : paragraph(reading.nothingToList),
    entriesText(reading),
    reading.omitted === null ? null : paragraph(reading.omitted),
    footerText(reading),
  ])}\n`;
}
