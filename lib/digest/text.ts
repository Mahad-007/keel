import type { DigestFigure, DigestReading } from "./reading";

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

/** What separates two figures on a line: a middot with air around it. */
export const FIGURE_SEPARATOR = " · ";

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
    .join(FIGURE_SEPARATOR);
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
