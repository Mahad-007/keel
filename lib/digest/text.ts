import { joinBlocks, joinLines, wrapLines } from "@/lib/text";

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
 * What separates two things sharing a line: a middot with air around it.
 *
 * The heading's project and client as well as two figures, which is why it is
 * named for the job. `INLINE_SEPARATOR_HTML` is the same decision spelled as
 * an entity, and the two have to stay the same character: a reader with both
 * parts of the message must not find one punctuated differently.
 */
export const INLINE_SEPARATOR = " · ";

/**
 * What separates the movement from the project it is about: an em dash.
 *
 * A constant because the heading is the one line both renderings build from
 * the same three pieces, and `html.ts` has named its copy since the day it was
 * written. Spelled out here, this was the one separator in the message that
 * could be changed in one rendering and not the other.
 */
export const HEADING_SEPARATOR = " — ";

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
 * One line, wrapped to the width and prefixed — the first line one way, every
 * continuation another.
 *
 * Two prefixes because a continued line has to be distinguishable from a new
 * one. Indentation is the only grouping device plain text has: without it
 * twelve entries of six lines each is seventy-two lines of undifferentiated
 * text, and with only one prefix a wrapped sentence and the sentence after it
 * start in the same column.
 *
 * Both prefixes go to `wrapLines`, which is the correction worth naming
 * because this file had the arithmetic itself and could only be conservative
 * with it: wrapping to the width less the first indent and then printing a
 * continuation two characters deeper overruns by two, so it wrapped to the
 * width less the *deeper* of the two. That is safe and it is paid for by every
 * line — an entry heading sits flush with the margin and was wrapped four
 * columns short to protect the continuations under it. The wrapper owning the
 * prefixes takes each line's room from the prefix that line will carry, so the
 * heading gets all seventy-eight and only its continuations pay.
 *
 * Over-long words are broken, which is what makes "no line can overrun" true
 * rather than nearly true. Nothing that reaches here holds an address — the
 * entry's link is indented on its own, outside this — so the only word long
 * enough to need it is a project or client name, and a studio that names an
 * engagement in seventy-five unbroken characters gets a name over two lines
 * instead of a message whose every entry starts in a different column.
 */
function wrapped(
  line: string,
  firstPrefix: string,
  restPrefix: string,
): readonly string[] {
  return wrapLines(line, DIGEST_TEXT_WIDTH, {
    firstPrefix,
    restPrefix,
    breakLongWords: true,
  });
}

/**
 * A paragraph, wrapped to the width of the message.
 *
 * The summary and the basis are the two sentences in this message long enough
 * to need it — both are a hundred-odd characters, and both sit flush against
 * the left margin, which is what the two empty prefixes say.
 *
 * Through `wrapped` rather than through `wrapLines` directly, so there is one
 * place in this file that knows the width and the break policy. It had two,
 * and they agreed; what they would not have survived is the next correction to
 * either — the prefix fix above landed in one of them and would have had to be
 * remembered in the other.
 */
export function paragraph(text: string): string {
  return joinLines(wrapped(text, "", ""));
}

/**
 * Every line under a heading, indented and wrapped, absences left out.
 *
 * The absences go before the wrapping rather than through it. `joinLines`
 * drops a null wherever it finds one, so carrying it two calls further only to
 * discard it there made the wrap signature say it handled something it did
 * not.
 *
 * `wrapped` with both prefixes, so each line is measured against the one it
 * will actually carry. A clause's first line has two columns of indent in
 * front of it and its continuations four, and a wrap told only the deeper
 * figure would hold every line to the narrower one.
 */
function indented(lines: readonly (string | null)[]): string {
  return joinLines(
    lines
      .filter((line) => line !== null)
      .flatMap((line) =>
        wrapped(line, DIGEST_TEXT_INDENT, DIGEST_TEXT_CONTINUATION),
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
 * It is indented by hand rather than passed through `indented`, which is the
 * one thing here worth explaining: everything in that block may be broken at
 * the width if it has to be, and an address may not. Wrapping it changed
 * nothing — a URL is one word — but it put the one unbreakable line in the
 * list of breakable ones, which is the sort of thing a later change gets
 * wrong silently.
 */
export function entryText(line: DigestEntryReading, position: number): string {
  return joinLines([
    ...wrapped(entryHeading(line, position), "", DIGEST_TEXT_CONTINUATION),
    indented([
      line.verdict,
      line.clause,
      line.record,
      line.history,
      line.caveat,
      ...figuresLines(line.figures),
    ]),
    `${DIGEST_TEXT_INDENT}${line.url}`,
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
 * digests to get a week's burn.
 *
 * The link under the sentence that names it rather than inside it, for the
 * reason every entry's link is on its own line: a URL inside a sentence takes
 * the full stop with it when somebody copies it.
 */
export function footerText(reading: DigestReading): string {
  return joinBlocks([
    paragraph(reading.basis),
    joinLines([paragraph(reading.footer), reading.healthUrl]),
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
