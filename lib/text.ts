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
 * What a caller asks of a wrap, beyond the width.
 *
 * The two prefixes and the break policy in one bag, all optional, because what
 * a caller wants is usually one of the three: a paragraph flush with the
 * margin asks only about breaking, an address asks only not to be broken, and
 * an indented clause names both its prefixes. Positionally, every one of those
 * would pass two empty strings to reach the argument it came for.
 *
 * Two prefixes rather than one because a continued line has to be
 * distinguishable from a new one. What that looks like is the caller's — see
 * `DIGEST_TEXT_CONTINUATION` for the one this app makes — and the wrapper's
 * share of it is that it cannot be done afterwards without losing the width.
 */
export type WrapOptions = {
  /** What goes in front of the first line. */
  readonly firstPrefix?: string;
  /** What goes in front of every line after it. */
  readonly restPrefix?: string;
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
 * The characters that take up no column of their own.
 *
 * A nonspacing mark is drawn on top of the character before it — the accents
 * of Vietnamese, the vowel signs of Devanagari, the Hebrew points — and an
 * enclosing mark is drawn around one. Neither advances the cursor, so a name
 * written with them is narrower than its code points suggest: `Phu\u1ed9ng`
 * composed rather than precomposed is six columns and seven characters.
 *
 * `\p{Cf}` is here for the reason `SOMETHING_VISIBLE` excludes it further
 * down: a format character — a joiner, a bidi mark, the byte-order mark — is a
 * width of nothing anywhere it is drawn.
 *
 * The conjoining Hangul jamo are here and are in none of those categories.
 * Unicode classifies a medial vowel and a final consonant as letters, but a
 * syllable written out of them — U+1112 U+1161 U+11AB for \ud55c — is drawn as
 * one block two columns wide, with the vowel and the consonant composed into
 * the leading one rather than set beside it. Counted as letters they would be
 * two columns each, and a decomposed Korean name would be measured at three
 * times its width: wrapped twice as early as it needed to be, which is the
 * direction of error `characterWidth` says it does not make.
 *
 * A spacing mark — `\p{Mc}`, the matra of an Indic script — is deliberately
 * not here, and that is the one of the three combining categories this
 * expression leaves out. It advances the cursor and has to be counted, even
 * though it is as unreadable without the consonant it belongs to as a
 * nonspacing mark is: that second fact is a question about where a break may
 * fall rather than about width, and `graphemes` is what answers it.
 */
const ZERO_WIDTH_CHARACTER = /^[\p{Mn}\p{Me}\p{Cf}\u1160-\u11ff]$/u;

/**
 * The ranges a client draws two columns wide, as pairs of code points.
 *
 * Unicode calls them East Asian Wide and Fullwidth, and a terminal, a
 * monospaced mail client and the quoting in a reply all give them two columns
 * — one character of Japanese occupies the room of two of Latin. There is no
 * regular expression for the property: JavaScript supports `\p{Script=Han}`
 * and not `\p{East_Asian_Width=W}`, and scripts are the wrong question
 * anyway, because the fullwidth Latin forms are fullwidth without being Han.
 * So the ranges are written out.
 *
 * Conservative rather than complete. These are the blocks a studio's own
 * client and project names come from — the CJK ideographs and the kana, Hangul
 * and the Yi syllables, the fullwidth and compatibility forms, and the emoji
 * blocks, which are wide for the same reason. The exotic wide blocks (Tangut,
 * the historic scripts in the supplementary planes) are left out: a character
 * missing from this table is measured as one column, which is the error this
 * function already makes everywhere today, and adding ranges nobody can test
 * against a real name buys accuracy for nobody.
 *
 * The three emoji blocks here overlap `EMOJI_PRESENTATION` and are not
 * redundant, which is worth saying because they look it. What the property
 * does not match is the pictographs whose *default* is the text drawing —
 * U+1F321 is a thermometer and Unicode calls it one column — and those are
 * inside these ranges, where this table answers two. Keeping them over-counts
 * a bare one by a column and keeping the answer on the safe side of the
 * width; dropping them would measure as one column every pictograph a client
 * draws as an emoji without being asked to, which is the error that puts a
 * line past the width rather than short of it.
 */
const WIDE_CHARACTER_RANGES: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f], // Hangul Jamo, the initial consonants, which carry the rest
  [0x2e80, 0x303e], // CJK radicals through CJK symbols and punctuation
  [0x3041, 0x33ff], // Kana, Bopomofo, compatibility Jamo, enclosed CJK
  [0x3400, 0x4dbf], // CJK unified ideographs, extension A
  [0x4e00, 0x9fff], // CJK unified ideographs
  [0xa000, 0xa4cf], // Yi syllables and radicals
  [0xa960, 0xa97f], // Hangul Jamo, extended A
  [0xac00, 0xd7a3], // Hangul syllables
  [0xf900, 0xfaff], // CJK compatibility ideographs
  [0xfe10, 0xfe19], // Vertical forms
  [0xfe30, 0xfe6f], // CJK compatibility and small forms
  [0xff00, 0xff60], // Fullwidth Latin, digits and punctuation
  [0xffe0, 0xffe6], // Fullwidth currency and other signs
  [0x1f300, 0x1f64f], // Pictographs and emoticons
  [0x1f680, 0x1f6ff], // Transport and map symbols
  [0x1f900, 0x1faff], // Supplemental pictographs and symbols
  [0x20000, 0x3fffd], // CJK unified ideographs, extensions B onwards
];

/**
 * The characters a client draws as an emoji without being asked.
 *
 * The other half of the width question, and the half the ranges above cannot
 * answer. Unicode gives every character an East Asian Width and a separate
 * `Emoji_Presentation` property, and the second is the one that says a star, a
 * tick, an exclamation mark in a circle or a black square is drawn as a
 * coloured glyph two columns wide rather than as the one-column symbol its
 * block suggests. They are scattered through the symbol and dingbat blocks
 * among characters that are *not* — U+2B50 is a star and two columns, U+2713
 * is a check mark and one — so there is no range to write them out as, and a
 * project named "⭐ Priority rebuild" was measured a column short of the line
 * it produced.
 *
 * A property test rather than a table, because this is the one Unicode
 * property JavaScript answers directly. `\p{East_Asian_Width=W}` is not
 * supported and is why the ranges above are written out by hand; this one is,
 * so it is asked rather than approximated.
 *
 * It is deliberately not asked of the characters whose *default* is the text
 * drawing — a heart, a warning sign, an aeroplane. Those are one column until
 * something asks for the emoji, and what asks is the presentation selector,
 * which is `clusterWidth`'s question rather than this one.
 */
const EMOJI_PRESENTATION = /^\p{Emoji_Presentation}$/u;

/**
 * The letters a flag is written with, which are half a glyph each.
 *
 * A regional indicator has `Emoji_Presentation`, and on its own it is the
 * boxed letter a client falls back to — two columns. In a name it is never on
 * its own: flags are written as a pair, the pair is drawn as one flag two
 * columns wide, and counting each half as two would measure every flag at
 * double its width. One column each is the answer that makes the pair right,
 * and `graphemes` is what guarantees the pair is never split.
 *
 * The error is a lone indicator, which this counts at one column and a client
 * draws in two. That is the direction `characterWidth` is already wrong in
 * everywhere its table is silent, and it is a character nobody puts in a name
 * on purpose.
 */
const REGIONAL_INDICATORS: readonly [number, number] = [0x1f1e6, 0x1f1ff];

/**
 * How many columns one character occupies: none, one, or two.
 *
 * The question `String.prototype.length` is usually asked instead of, and
 * gets wrong in both directions. A code unit is not a column: an ideograph is
 * one unit and two columns, an astral character is two units and one or two
 * columns, and a combining accent is a unit and no columns at all. For a
 * paragraph of Latin the two agree, which is why nothing in this app has
 * needed the difference until there was a message whose layout *is* its line
 * breaks.
 *
 * It takes one character — a code point, as `for...of` yields them — rather
 * than a position in a string, so a surrogate pair is never measured as its
 * halves.
 *
 * Two questions, asked in order, because Unicode answers them separately: is
 * this character drawn as an emoji by default — see `EMOJI_PRESENTATION` — and
 * is it in one of the blocks East Asian typography sets two columns wide. The
 * second is a table because the property behind it cannot be asked for; the
 * first is asked.
 *
 * An approximation, deliberately, and the direction of the error is the one to
 * know: a wide character neither rule reaches is counted as one column, so a
 * line holding it goes out longer than the width rather than shorter. That is
 * the same error every line in this app makes today, and the two rules say
 * what it is no longer made for.
 */
export function characterWidth(character: string): number {
  if (ZERO_WIDTH_CHARACTER.test(character)) return 0;

  const code = character.codePointAt(0);
  if (code === undefined) return 0;

  const [firstIndicator, lastIndicator] = REGIONAL_INDICATORS;
  if (code >= firstIndicator && code <= lastIndicator) return 1;

  if (EMOJI_PRESENTATION.test(character)) return 2;

  return WIDE_CHARACTER_RANGES.some(
    ([first, last]) => code >= first && code <= last,
  )
    ? 2
    : 1;
}

/**
 * One segmenter, built once, because building one is not cheap.
 *
 * A locale is named rather than left to the host's, which for this granularity
 * changes nothing and for the next reader settles the question: grapheme
 * boundaries are a property of the characters, and a message laid out on a
 * server configured in one locale must not come out wrapped differently from
 * the same message laid out on a server configured in another.
 */
const GRAPHEME_SEGMENTER = new Intl.Segmenter("en", {
  granularity: "grapheme",
});

/**
 * A string as the things a reader sees, rather than as the characters it is
 * made of.
 *
 * A grapheme cluster is one glyph on the page and it is routinely several code
 * points: a letter and the accent drawn on it, a consonant and its vowel sign,
 * a Hangul syllable written out as its jamo, an emoji and the skin tone that
 * modifies it, a flag written as the two letters of a country, a family drawn
 * from three people joined by two zero-width joiners. Every one of those is
 * one thing to a reader and indivisible: broken across a line, a letter loses
 * its accent, a syllable loses its vowel, and a family becomes a man at the
 * end of one line and a woman and a girl at the start of the next.
 *
 * So it is the unit a break may fall between, and `characterWidth` is still
 * the unit width is measured in — the two questions have different answers and
 * `clusterWidth` is where they meet.
 *
 * `Intl.Segmenter` rather than a regular expression over the combining
 * categories, which is what this module had and what it could not extend. The
 * categories answer for a mark drawn *on* the character before it, which is
 * the Latin and Indic half of the problem; nothing in them says that a
 * zero-width joiner binds the pictograph after it to the one before, or that
 * regional indicators pair up. Those rules are the rest of UAX #29 and
 * re-implementing them from the inside of a text module is how a wrap comes to
 * be subtly wrong about one script nobody tests in.
 */
export function graphemes(text: string): readonly string[] {
  return [...GRAPHEME_SEGMENTER.segment(text)].map(({ segment }) => segment);
}

/**
 * The selector that asks for the emoji drawing of a character rather than the
 * text one.
 *
 * U+FE0F, and it is the one character in this module whose presence changes
 * the width of its neighbours rather than its own. A heart, a warning sign and
 * a check mark all default to a text drawing one column wide; followed by the
 * selector they are the emoji, which every client draws in two. The same
 * character is what makes a digit into a keycap.
 *
 * It is a combining mark, so `characterWidth` already answers nought for it —
 * which is right for the selector and wrong for the cluster it is in, and is
 * the whole reason `clusterWidth` exists.
 */
const EMOJI_PRESENTATION_SELECTOR = "\ufe0f";

/**
 * The space that is not a break opportunity.
 *
 * U+00A0, whose whole purpose is to hold two things on one line: a figure to
 * its unit, a name to its initial, a separator to the thing in front of it.
 * `wrapLines` splits a paragraph on the ordinary space, so a no-break space
 * already survives that pass — what it does not survive is the break policy,
 * which walks a word too wide for its line and may cut anywhere between two
 * clusters. Cutting there is cutting at the one character a writer chose to
 * say "not here".
 */
const NO_BREAK_SPACE = "\u00a0";

/** One piece of a word, with the columns it occupies already counted. */
type UnbreakablePiece = {
  /** The characters of the piece, in order. */
  readonly text: string;
  /** How wide they are, which is what decides the line they land on. */
  readonly columns: number;
};

/**
 * A word as the pieces a break may fall between, which is not the same as its
 * clusters.
 *
 * A cluster is the smallest thing a break may fall between; this is the
 * largest thing it may not fall inside. The two differ wherever a no-break
 * space joins two clusters: `Portside\u00a0·` is three clusters and one piece,
 * and a wrapper that treated it as three could leave the middot at the head of
 * a line — which is the failure the no-break space was written to prevent.
 *
 * Maximal runs, so a chain of them — a separator bound to a value bound to a
 * unit — is one piece however long it gets. A piece wider than the line it
 * lands on is left whole and overruns, which is the answer a single wide
 * cluster already gets: the alternative is breaking at the one place the text
 * says not to.
 *
 * Each piece comes back with its width, because this function has already
 * measured every cluster in it on the way past. Handing back the strings alone
 * made the caller measure each piece again — a second pass of the segmenter
 * over every character of a long name, to recover a number that had just been
 * added up and thrown away.
 */
function unbreakablePieces(word: string): readonly UnbreakablePiece[] {
  const pieces: UnbreakablePiece[] = [];

  for (const cluster of graphemes(word)) {
    const last = pieces[pieces.length - 1];
    const columns = clusterWidth(cluster);

    if (
      last !== undefined &&
      (cluster === NO_BREAK_SPACE || last.text.endsWith(NO_BREAK_SPACE))
    ) {
      pieces[pieces.length - 1] = {
        text: `${last.text}${cluster}`,
        columns: last.columns + columns,
      };
      continue;
    }
    pieces.push({ text: cluster, columns });
  }

  return pieces;
}

/**
 * What binds two pictographs into one: U+200D.
 *
 * A family, a rainbow flag, a couple — each is two or three pictographs with a
 * joiner between them, drawn as one glyph by a client that knows the sequence
 * and as its parts side by side by one that does not. It is why a cluster is
 * not the unit width is measured in: the parts of a joined sequence are
 * measured one at a time and added up.
 */
const ZERO_WIDTH_JOINER = "\u200d";

/**
 * How many columns one part of a cluster occupies — a cluster with no joiner
 * in it being one part.
 *
 * The sum of its characters, except where the emoji presentation selector asks
 * for a drawing two columns wide whatever the base measured on its own. The
 * question is asked of the part rather than of the whole cluster, which is the
 * correction that matters: a rainbow flag is a white flag *with* a selector
 * joined to a rainbow, and a rule reading the selector off the whole cluster
 * answered two columns for the pair — the one answer a client that cannot
 * compose the sequence does not draw.
 *
 * The base is not interrogated, so a keycap — a digit, the selector, the
 * enclosing mark — is answered as well: the selector is a request for a
 * drawing, and trusting it over a base no font draws that way costs one column
 * in the direction this module is already wrong in.
 */
function joinedPartWidth(part: string): number {
  if (part.includes(EMOJI_PRESENTATION_SELECTOR)) return 2;

  let columns = 0;
  for (const character of part) columns += characterWidth(character);
  return columns;
}

/**
 * How many columns one grapheme cluster occupies.
 *
 * The sum of its parts, which for a cluster with no joiner in it is the sum of
 * its characters: a base advances the cursor and the marks drawn on it do not,
 * so `Phu\u031b` is one column and a decomposed Hangul syllable is two.
 * `joinedPartWidth` is where a part is measured, and the selector that makes a
 * symbol an emoji is the one thing in a part that is not simple addition.
 *
 * A sequence joined by zero-width joiners is summed rather than counted as the
 * one glyph a client that knows the sequence draws, which is deliberate and is
 * the conservative answer: a client that does *not* know it draws every
 * pictograph in the sequence side by side, which is what the sum says, and a
 * line measured as the narrower of the two possibilities is a line that
 * overruns in half the clients that receive it.
 *
 * An emoji modifier — a skin tone — is counted by the same rule and for the
 * same reason, which is the one place that rule is worth stating out loud: a
 * thumb and a tone are two pictographs a client composes into one glyph of two
 * columns, and four is what the client that cannot compose them draws. So a
 * name of twenty of them wraps earlier than it had to, which is a ragged line
 * rather than a line past the width.
 */
export function clusterWidth(cluster: string): number {
  let columns = 0;
  for (const part of cluster.split(ZERO_WIDTH_JOINER)) {
    columns += joinedPartWidth(part);
  }
  return columns;
}

/**
 * How many columns a string occupies on one line.
 *
 * What `width` has meant everywhere in this module, now that it is measured
 * rather than assumed. `length` is the same answer for the Latin text this app
 * mostly holds and a different one for every name that is not — which is the
 * only reason it took this long to be wrong about a message in somebody's
 * inbox rather than in a test.
 *
 * It iterates clusters rather than characters, because a cluster is what gets
 * drawn: an emoji presentation selector takes no column of its own and makes
 * the character before it take two, so a string measured character by
 * character is a column short of what a client renders for every symbol in it
 * that was asked to be an emoji. `clusterWidth` is where that is decided; this
 * is the sum of its answers, and the sum is over the same units a break may
 * fall between.
 *
 * It says nothing about a line break, and the callers below are the reason it
 * does not have to. A value carrying one is flattened by `lineText` before it
 * reaches a line, and a block that holds several is laid out by `joinLines`
 * rather than measured.
 */
export function textWidth(text: string): number {
  let columns = 0;
  for (const cluster of graphemes(text)) columns += clusterWidth(cluster);
  return columns;
}

/**
 * The columns a line has left once its prefix is in front of it, and never
 * fewer than one.
 *
 * The clamp is not a tidy-up. A prefix as wide as the width leaves nothing to
 * put a character in, and a greedy loop with no room never advances — so the
 * floor is what keeps a caller's arithmetic from hanging the request. One
 * column means a line per character, which is unreadable and finite, and the
 * caller that asked for it has already made a worse decision than this one.
 *
 * It is deliberately not the same rule as a width below one, which the wrap
 * reads as "do not wrap at all". That is a caller saying the width is unknown;
 * this is a caller whose width is known and whose prefix has eaten it.
 *
 * The prefix is measured in columns like everything else, which costs nothing
 * for the indents this app uses — they are spaces — and keeps one answer to
 * "how wide is this string" in the module rather than two that agree until
 * somebody indents a line with something that is not Latin.
 */
function lineRoom(width: number, prefix: string): number {
  return Math.max(1, width - textWidth(prefix));
}

/**
 * A paragraph broken into prefixed lines, each no wider than the width.
 *
 * Plain text has no reflow. A browser wraps a paragraph to the window it is in
 * and a mail client mostly does not — a long line arrives as a long line, and
 * what happens to it depends on the client: some wrap it, some scroll
 * sideways, and some quote it into a reply at eighty columns and leave a
 * ragged half-line under every full one. So the wrapping is done here, where
 * the width is a decision somebody made rather than a property of a window
 * nobody can see.
 *
 * The prefixes are the wrapper's rather than the caller's, and that is the
 * whole reason this function exists. A caller that indents afterwards has to
 * wrap to the width less its *deepest* prefix, because it cannot know which
 * line gets which — so a heading flush with the margin above clauses indented
 * four is wrapped four columns short, every line of it, to protect the ones
 * that are indented. Owning both prefixes, the wrap takes each line's room
 * from the prefix that line will actually carry: the first line gets the whole
 * width, the continuations get what is left.
 *
 * Measured in columns rather than in code units, which for a paragraph of
 * Latin is the same arithmetic and for a name in Japanese is half of it. The
 * running width is carried rather than recomputed, so a long paragraph is one
 * pass over its characters rather than one per word.
 *
 * Greedy and on spaces only. A word longer than the room overruns the line it
 * is on rather than being broken, because the long words in this app are URLs
 * and a URL broken across two lines is a URL that does not work and that
 * nobody can see is broken.
 *
 * `breakLongWords` is for the lines that hold no URL. The other long words in
 * this app are names somebody typed, and a project called ninety characters of
 * unbroken text is not a link anybody will click — it is one line pushed past
 * the width, taking the message's whole layout with it on a client that does
 * not reflow. A broken word is broken against the room of whichever line each
 * piece lands on, which is the other thing a caller could not do for itself:
 * where a word breaks depends on how deep the line it breaks onto is indented,
 * and that is not known until the piece before it has been placed. It breaks
 * between the pieces `unbreakablePieces` leaves rather than by `slice`, so a
 * break never falls through the middle of something a reader sees as one
 * thing, nor at a no-break space. By `slice` it would cut a surrogate pair in
 * half and leave two replacement glyphs; between characters it would cut a
 * letter from its accent, a consonant from its vowel sign and a family from
 * the joiner holding it together, which is the same mangling one layer up. A
 * piece wider than the room is left whole and overruns, that being the one
 * outcome worse than a long line.
 *
 * A width below one would loop forever or produce empty lines; it is treated
 * as no wrapping at all, which is the reading that loses nothing. The empty
 * string wraps to one empty line, so a blank line stays a blank line rather
 * than disappearing out of a block that asked for one — and that line comes
 * back bare rather than prefixed, because a line of nothing but indentation is
 * trailing whitespace, which is what a mail client strips and a diff flags.
 */
export function wrapLines(
  text: string,
  width: number,
  {
    firstPrefix = "",
    restPrefix = "",
    breakLongWords = false,
  }: WrapOptions = {},
): readonly string[] {
  const lines: string[] = [];
  let current = "";
  /** The columns `current` already occupies, kept rather than re-measured. */
  let currentWidth = 0;

  /** What goes in front of the line being filled: the first, or one after it. */
  const prefix = () => (lines.length === 0 ? firstPrefix : restPrefix);

  /** One finished line, prefixed — unless there is nothing on it. */
  const prefixed = (content: string) =>
    content === "" ? "" : `${prefix()}${content}`;

  if (!(Number.isFinite(width) && width >= 1)) return [prefixed(text)];

  /**
   * The room on the line being filled, which is the next one to be pushed.
   *
   * Both answers are taken once rather than per call. There are two prefixes
   * and they do not change, and the alternative is measuring one of them again
   * for every word of every line — and, where a word is being broken, for
   * every piece of it.
   */
  const firstRoom = lineRoom(width, firstPrefix);
  const restRoom = lineRoom(width, restPrefix);
  const room = () => (lines.length === 0 ? firstRoom : restRoom);

  const flush = () => {
    lines.push(prefixed(current));
    current = "";
    currentWidth = 0;
  };

  for (const word of text.split(" ")) {
    const wordWidth = textWidth(word);

    if (current !== "") {
      if (currentWidth + 1 + wordWidth <= room()) {
        current += ` ${word}`;
        currentWidth += 1 + wordWidth;
        continue;
      }
      flush();
    }

    if (wordWidth <= room() || !breakLongWords) {
      current = word;
      currentWidth = wordWidth;
      continue;
    }

    for (const piece of unbreakablePieces(word)) {
      if (current !== "" && currentWidth + piece.columns > room()) flush();
      current += piece.text;
      currentWidth += piece.columns;
    }
  }

  flush();

  return lines;
}

/**
 * The bidi controls that re-order the line around a value rather than the
 * value: the embeddings, the overrides and the isolates.
 *
 * A right-to-left name does not need any of them. The bidi algorithm takes the
 * direction from the letters, so a client written in Hebrew renders right to
 * left because of what it is made of — these characters are instructions about
 * the *paragraph*, and the paragraph here is a line of somebody else's
 * message. An unterminated U+202E in a project name reverses everything after
 * it, which on a digest heading is the client's name and the separator between
 * them: a line that reads as something nobody wrote.
 *
 * So they go, for the same reason a newline goes — a value printed on a line
 * must not change the line around it. The marks that only state a direction
 * without opening a scope are left alone: U+200E and U+200F are a hint about
 * the character beside them and cannot run past it.
 *
 * Deleted rather than collapsed to a space, which is the one difference from
 * the whitespace below. A control with no width stood for nothing, and a
 * replacement space would invent a word boundary in the middle of a name that
 * never had one — and it is why this one matches a character rather than a
 * run, as the whitespace does: a run matters when it collapses to one space,
 * and nothing collapses to nothing.
 */
const LINE_DIRECTION_CONTROLS = /[\u202a-\u202e\u2066-\u2069]/g;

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
 * One character that occupies room on a line: not space, not formatting.
 *
 * `\p{Cf}` is the format category — the zero-width space and joiners, the bidi
 * marks, the word joiner, the byte-order mark, the soft hyphen. Every one of
 * them is a character with no width, and a value made of nothing else is a
 * value that renders as a gap.
 *
 * It is a *test* rather than a strip, which is the distinction that keeps it
 * safe. Several of these characters are load-bearing inside a real name: the
 * zero-width non-joiner is grammatical in Persian, the joiner holds an emoji
 * sequence together, and removing either would mangle a name somebody chose.
 * Asked as a question, a value holding a joiner between two letters has two
 * letters and passes; a value holding only the joiner has nothing and does not.
 *
 * The control characters are not in it, and they do not need to be: it is only
 * ever asked of a string the collapse below has already been through, which is
 * why the two live in one file. `SOMETHING_VISIBLE.test("\u0085")` is true —
 * U+0085 is in neither `\s` nor `\p{Cf}` — so the predicate on its own is the
 * wrong question about a raw column value, and there is nowhere to ask it from.
 */
const SOMETHING_VISIBLE = /[^\s\p{Cf}]/u;

/**
 * A value as the text of one line, or nothing where it would have no text:
 * every run of whitespace collapsed to a single space, the controls and the
 * direction marks gone, and nothing left at either end.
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
 * "Site rebuild\n7. Recovered — Payments" renders as two entries, the second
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
 * The bidi controls go with them, and they are the third way a value can reach
 * past the position it was printed in: not by taking two lines, but by
 * reversing the rest of the one it is on. `LINE_DIRECTION_CONTROLS` says which,
 * and why none of them is needed by a value that is simply right to left.
 *
 * Null rather than the empty string for a value with nothing left, which is
 * the fourth way and the quietest: a line of no characters is still a line, and
 * a heading printing one reads `Already reported —  · Harbour Co` with an empty
 * link in the markup beside it. The empty string is only the simplest case — a
 * value of one zero-width space survives the collapse, because `\s` reaches
 * U+200A and stops — so the answer is "is there anything to see", asked here
 * rather than by each caller against a different idea of nothing.
 *
 * It is one function rather than a flatten and a predicate because the
 * predicate is only correct downstream of the flatten. Split across two
 * exports, the next caller gets to ask them in the wrong order, and the one
 * character the question is about is the one it answers wrongly.
 */
export function lineText(value: string): string | null {
  const flattened = value
    .replace(LINE_DIRECTION_CONTROLS, "")
    .replace(WHITESPACE_RUN, " ")
    .trim();

  return SOMETHING_VISIBLE.test(flattened) ? flattened : null;
}
