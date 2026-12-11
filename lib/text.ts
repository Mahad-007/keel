/**
 * Plain text as a medium: how lines and blocks are joined, and what the
 * resulting bytes are called over HTTP.
 *
 * None of this is about the digest. A weekly message goes out as HTML and as
 * plain text, and the plain-text half is not a lesser version of the other one
 * — it is what a reader on a phone, a terminal mail client or a screen reader
 * gets, and it is the version that survives being forwarded into a ticket. So
 * it needs laying out, and laying out text is joining lines and leaving blank
 * lines between groups of them.
 *
 * It is a module rather than two `join` calls because of the nulls. Nearly
 * every line of a digest entry is conditional — a project might have a caveat,
 * a record, a figure that could not be read — and the shape that falls out at
 * each call site is `[a, maybe && b, c].filter(Boolean).join("\n")`, which
 * drops the empty string along with the absence and is written slightly
 * differently every time.
 */

/** What plain text is called over HTTP, with the encoding it is written in. */
export const PLAIN_TEXT_MEDIA_TYPE = "text/plain; charset=utf-8";

/**
 * Lines, one per row, with the absent ones left out.
 *
 * Null and undefined are dropped; an empty string is not. That is the whole
 * distinction the function exists for: a caller passing `null` means "there is
 * no caveat on this project", and a caller passing `""` means "a blank line
 * goes here" — which is how a block that needs breathing room inside itself
 * asks for it. `filter(Boolean)` conflates the two and silently closes the gap.
 *
 * No trailing newline. A block is a value to be joined with other blocks, and
 * a trailing newline is a decision about what follows it rather than about
 * what it is. `digestText` adds the final one, once, where the file ends.
 */
export function joinLines(
  lines: readonly (string | null | undefined)[],
): string {
  return lines.filter((line) => line !== null && line !== undefined).join("\n");
}

/**
 * Blocks, with a blank line between them and the absent ones left out.
 *
 * The other join, and it is a different function rather than a separator
 * argument because the two treat an empty string differently — and have to.
 * Inside a block an empty string is a deliberate blank line; between blocks it
 * is a block with nothing in it, which is what a conditional group that turned
 * out to have no rows produces. Joining those would leave three newlines in a
 * row and a reader looking for the paragraph that was meant to be there.
 *
 * So this drops the empty ones as well as the missing ones: a block that
 * rendered to nothing is a block that is not in the message, and the gap above
 * and below it closes.
 */
export function joinBlocks(
  blocks: readonly (string | null | undefined)[],
): string {
  return blocks
    .filter((block) => block !== null && block !== undefined && block !== "")
    .join("\n\n");
}

/**
 * What a caller may ask of a wrap, beyond the width.
 *
 * One option today and it is named rather than written inline because two
 * functions take it: the plain wrap and the prefixed one, which must offer the
 * same policy under the same name. Spelled out twice, the day one of them grew
 * a second option is the day they stopped being the same contract — and the
 * caller reading the one without it would have no way to tell.
 */
export type WrapOptions = {
  /**
   * Whether a word wider than the line may be broken across two.
   *
   * False by default, and the default is the safe one: the long words in this
   * app are addresses, and a URL broken across two lines is a link that does
   * not work and that nobody can see is broken. A caller that knows its text
   * holds no address asks for the break and keeps the width.
   */
  readonly breakLongWords?: boolean;
};

/**
 * One word as pieces no wider than the width, split where it has to be.
 *
 * By character rather than by `slice`, so a name holding anything outside the
 * basic plane is not cut through the middle of a character and turned into two
 * replacement glyphs. A single character wider than the whole width is left
 * whole and overruns by whatever it is worth — mangling it would be the one
 * outcome worse than a long line.
 *
 * A word that already fits comes back as itself, so the caller's loop does not
 * have to know whether anything happened.
 */
function breakWord(word: string, width: number): readonly string[] {
  if (word.length <= width) return [word];

  const parts: string[] = [];
  let part = "";

  for (const character of word) {
    if (part !== "" && part.length + character.length > width) {
      parts.push(part);
      part = "";
    }
    part += character;
  }

  if (part !== "") parts.push(part);
  return parts;
}

/**
 * A paragraph broken into lines no wider than a given number of characters.
 *
 * Plain text has no reflow. A browser wraps a paragraph to the window it is in
 * and a mail client mostly does not — a long line arrives as a long line, and
 * what happens to it depends on the client: some wrap it, some scroll
 * sideways, and some quote it into a reply at eighty columns and leave a
 * ragged half-line under every full one. So the wrapping is done here, where
 * the width is a decision somebody made rather than a property of a window
 * nobody can see.
 *
 * Greedy and on spaces only. A word longer than the width overruns the line it
 * is on rather than being broken, because the long words in this app are URLs
 * and a URL broken across two lines is a URL that does not work and that
 * nobody can see is broken.
 *
 * `breakLongWords` is for the lines that hold no URL. The other long words in
 * this app are names somebody typed, and a project called ninety characters of
 * unbroken text is not a link anybody will click — it is one line pushed past
 * the width, taking the message's whole layout with it on a client that does
 * not reflow. A caller that knows a line carries no address asks for the break
 * and keeps the budget; the line with the address on it does not.
 *
 * A width below one would loop forever or produce empty lines; it is treated
 * as no wrapping at all, which is the reading that loses nothing. The empty
 * string wraps to one empty line, so a blank line stays a blank line rather
 * than disappearing out of a block that asked for one.
 */
export function wrapText(
  text: string,
  width: number,
  { breakLongWords = false }: WrapOptions = {},
): readonly string[] {
  if (!(Number.isFinite(width) && width >= 1)) return [text];

  const lines: string[] = [];
  let current = "";

  for (const word of text.split(" ")) {
    for (const part of breakLongWords ? breakWord(word, width) : [word]) {
      if (current === "") current = part;
      else if (current.length + 1 + part.length <= width) current += ` ${part}`;
      else {
        lines.push(current);
        current = part;
      }
    }
  }

  lines.push(current);
  return lines;
}

/**
 * Any run of whitespace or of control characters, which is more than `\s`
 * matches.
 *
 * `\s` covers the line breaks and the exotic spaces — U+2028, the no-break
 * space, the ideographic one — and stops there. What it leaves behind are the
 * C0 and C1 controls: U+0085 is a line break to a terminal that honours it,
 * U+001B starts an ANSI escape sequence, and both of them go into a text
 * column as readily as a newline does, because a column is text and nothing
 * between a form and the database looks at the bytes.
 *
 * They are collapsed to a space rather than deleted, which is the same
 * treatment a newline gets and for the same reason: a name is being flattened
 * onto a line, and a character that carried a break should leave the word
 * boundary it was standing in for behind it.
 */
const WHITESPACE_RUN = /[\s\u0000-\u001f\u007f-\u009f]+/g;

/**
 * A value flattened to one line: every run of whitespace collapsed to a single
 * space, and nothing left at either end.
 *
 * For values that are printed as part of a line rather than as a block. A
 * project name is one of those, and a database will store a newline in one
 * quite happily — the column is text and `requiredText` only trims the ends,
 * so a name submitted by anything other than the form's single-line input can
 * carry a line break into the middle of it.
 *
 * In HTML that is harmless: a newline is whitespace and the browser closes it
 * up. In plain text it is structure. A name holding a newline does not merely
 * break the indentation of a message — it can forge a line in it, because the
 * layout of a plain-text digest *is* its line breaks, and a project called
 * "Site rebuild\\n7. Recovered — Payments" renders as two entries, the second
 * of which says a flagged engagement came good.
 *
 * The control characters go with the whitespace for that same reason. Nothing
 * in a browser treats U+0085 as a break and a terminal mail client may, which
 * is the half of the audience this rendering exists for — and an escape
 * sequence reaching a terminal is a name that can colour the message it sits
 * in. Both are stripped here rather than guarded against downstream, because
 * the thing being protected is one invariant: a value printed on a line
 * occupies one line.
 *
 * So it is collapsed where a value enters a line, rather than where the line
 * is laid out: the two renderers would otherwise each have to remember, and
 * the one that forgot is the one that matters.
 */
export function collapseWhitespace(value: string): string {
  return value.replace(WHITESPACE_RUN, " ").trim();
}
