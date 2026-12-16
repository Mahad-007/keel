import { describe, expect, it } from "vitest";

import {
  characterWidth,
  clusterWidth,
  graphemes,
  joinBlocks,
  joinLines,
  lineText,
  PLAIN_TEXT_MEDIA_TYPE,
  textWidth,
  wrapLines,
} from "./text";

describe("joinLines", () => {
  it("puts one line after another", () => {
    expect(joinLines(["first", "second"])).toBe("first\nsecond");
  });

  it("leaves out a line that is not there", () => {
    expect(joinLines(["first", null, "second", undefined])).toBe(
      "first\nsecond",
    );
  });

  it("keeps a blank line, which is a line and not an absence", () => {
    expect(joinLines(["first", "", "second"])).toBe("first\n\nsecond");
  });

  it("joins nothing to nothing rather than to a newline", () => {
    expect(joinLines([])).toBe("");
    expect(joinLines([null, undefined])).toBe("");
  });

  it("leaves no newline on the end, so blocks compose", () => {
    expect(joinLines(["only"])).toBe("only");
  });
});

describe("joinBlocks", () => {
  it("leaves a blank line between one block and the next", () => {
    expect(joinBlocks(["first", "second"])).toBe("first\n\nsecond");
  });

  it("closes the gap around a block that rendered to nothing", () => {
    expect(joinBlocks(["first", "", "second"])).toBe("first\n\nsecond");
    expect(joinBlocks(["first", null, "second"])).toBe("first\n\nsecond");
  });

  it("keeps the lines inside a block as they were", () => {
    expect(joinBlocks(["one\ntwo", "three"])).toBe("one\ntwo\n\nthree");
  });

  it("joins nothing to nothing", () => {
    expect(joinBlocks([])).toBe("");
    expect(joinBlocks(["", null])).toBe("");
  });
});

describe("wrapLines without prefixes", () => {
  it("leaves a line that already fits alone", () => {
    expect(wrapLines("short enough", 20)).toEqual(["short enough"]);
  });

  it("breaks on spaces, filling each line as far as it goes", () => {
    expect(wrapLines("one two three four five", 9)).toEqual([
      "one two",
      "three",
      "four five",
    ]);
  });

  it("breaks exactly at the width rather than one short of it", () => {
    expect(wrapLines("abc def", 7)).toEqual(["abc def"]);
    expect(wrapLines("abc def", 6)).toEqual(["abc", "def"]);
  });

  it("overruns rather than breaking a word, because words are URLs", () => {
    expect(wrapLines("see https://keel.example/projects/prj_1 now", 10)).toEqual(
      ["see", "https://keel.example/projects/prj_1", "now"],
    );
  });

  it("keeps a blank line a blank line", () => {
    expect(wrapLines("", 10)).toEqual([""]);
    expect(wrapLines("", 10, { breakLongWords: true })).toEqual([""]);
  });

  it("breaks an over-long word where it is asked to", () => {
    expect(
      wrapLines("Rebuild aaaaaaaaaaaaaaa end", 10, { breakLongWords: true }),
    ).toEqual(["Rebuild", "aaaaaaaaaa", "aaaaa end"]);
  });

  it("holds the width over a word of nothing but one long token", () => {
    const lines = wrapLines("x".repeat(95), 12, { breakLongWords: true });

    expect(lines).toHaveLength(8);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(12);
    expect(lines.join("")).toBe("x".repeat(95));
  });

  it("leaves a word that already fits untouched when breaking", () => {
    expect(wrapLines("one two three", 10, { breakLongWords: true })).toEqual(
      wrapLines("one two three", 10),
    );
  });

  it("splits a broken word between characters, never through one", () => {
    const lines = wrapLines("🚢".repeat(6), 5, { breakLongWords: true });

    expect(lines.join("")).toBe("🚢".repeat(6));
    for (const line of lines) expect(line).not.toContain("\ufffd");
  });

  it("leaves a character wider than the width whole and overrunning", () => {
    expect(wrapLines("🚢", 1, { breakLongWords: true })).toEqual(["🚢"]);
  });

  it("leaves a cluster wider than the width whole, however many columns", () => {
    // Six columns of family in a line of two. There is no break inside it
    // that is not a mangling, so the line overruns and the message stays
    // readable — the same answer the one wide character gets.
    const family = "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}";

    expect(wrapLines(family, 2, { breakLongWords: true })).toEqual([family]);
  });

  it("fits a kana word by its columns, which is twice its length", () => {
    const word = "\u30cf\u30fc\u30d0\u30fc";

    expect(wrapLines(`${word} ${word}`, 9)).toEqual([word, word]);
    expect(wrapLines(`${word} ${word}`, 17)).toEqual([`${word} ${word}`]);
  });

  it("breaks a wide word at the column it fills, not the character", () => {
    expect(
      wrapLines("\u6e2f\u6e2f\u6e2f\u6e2f", 5, { breakLongWords: true }),
    ).toEqual(["\u6e2f\u6e2f", "\u6e2f\u6e2f"]);
  });

  it("never breaks a sequence a joiner holds together", () => {
    // A family is one glyph in a client that knows the sequence and three
    // side by side in one that does not. Broken between the man and the
    // woman it is neither: a man at the end of one line and a woman and a
    // girl at the start of the next, which is a name nobody wrote.
    const family = "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}";
    const lines = wrapLines(family.repeat(3), 12, { breakLongWords: true });

    for (const line of lines) {
      expect(line.startsWith("\u200d")).toBe(false);
      expect(line.endsWith("\u200d")).toBe(false);
    }
    expect(lines.join("")).toBe(family.repeat(3));
  });

  it("never breaks a flag between the two letters of its country", () => {
    const flag = "\u{1f1ef}\u{1f1f5}";
    const lines = wrapLines(flag.repeat(4), 3, { breakLongWords: true });

    for (const line of lines) expect(textWidth(line) % 2).toBe(0);
    expect(lines.join("")).toBe(flag.repeat(4));
  });

  it("never breaks at a no-break space, which exists to say so", () => {
    // A word of nine columns in a line of eight, with a middot bound to the
    // end of it. Broken by column the break falls after the no-break space
    // and the line below opens with the middot; broken by piece it falls one
    // character earlier and the pair arrives whole.
    expect(
      wrapLines(`${"x".repeat(7)}\u00a0·`, 8, { breakLongWords: true }),
    ).toEqual(["xxxxxx", "x\u00a0·"]);
  });

  it("lets a bound pair overrun rather than breaking what binds it", () => {
    // Three columns of pair in a line of two. There is no break inside it
    // that the text permits, so the line overruns — the answer a cluster too
    // wide for its line already gets.
    expect(wrapLines("ab\u00a0cd", 2, { breakLongWords: true })).toEqual([
      "a",
      "b\u00a0c",
      "d",
    ]);
  });

  it("keeps a combining mark with the letter it is drawn on", () => {
    const lines = wrapLines("abcde\u0301fgh", 5, { breakLongWords: true });

    expect(lines).toEqual(["abcde\u0301", "fgh"]);
  });

  it("keeps a vowel sign with the consonant it belongs to", () => {
    // Devanagari "ki" five times: a consonant and a spacing matra each, so
    // ten columns of syllables broken at five. The break falls between
    // syllables, never between a consonant and its vowel — which would read
    // as a dotted circle opening the line.
    const lines = wrapLines("\u0915\u093f".repeat(5), 5, {
      breakLongWords: true,
    });

    for (const line of lines) expect(line).not.toMatch(/^\p{Mc}/u);
    expect(lines.join("")).toBe("\u0915\u093f".repeat(5));
  });

  it("lets an attaching mark overrun rather than open a line", () => {
    // The room is one column and the mark takes one, so there is no width at
    // which it fits. It stays with its letter and the line is two.
    expect(
      wrapLines("a\u093fb", 1, { breakLongWords: true }),
    ).toEqual(["a\u093f", "b"]);
  });

  it("holds every line of a wide paragraph inside the width", () => {
    const lines = wrapLines("\u6e2f\u6e2f\u6e2f ".repeat(12).trim(), 20);

    for (const line of lines) expect(textWidth(line)).toBeLessThanOrEqual(20);
  });

  it("treats a width below one as no wrapping at all", () => {
    expect(wrapLines("one two", 0)).toEqual(["one two"]);
    expect(wrapLines("one two", Number.NaN)).toEqual(["one two"]);
  });
});

describe("wrapLines with prefixes", () => {
  it("prefixes the first line one way and every line after it another", () => {
    // Indentation is the only grouping device plain text has, and with one
    // prefix a wrapped sentence and the sentence after it start in the same
    // column.
    expect(
      wrapLines("one two three four", 10, {
        firstPrefix: "- ",
        restPrefix: "  ",
      }),
    ).toEqual(["- one two", "  three", "  four"]);
  });

  it("gives the first line the room its own prefix leaves, not the deepest", () => {
    // The thing a caller indenting afterwards cannot do for itself: a heading
    // flush with the margin gets the whole width, and only the continuations
    // under it pay for the hanging indent.
    // Wrapped to the deepest prefix this would have been three lines, four
    // columns short on the one line that was never going to carry the indent.
    expect(wrapLines("aaaa bbbb cc", 10, { restPrefix: "    " })).toEqual([
      "aaaa bbbb",
      "    cc",
    ]);
  });

  it("breaks an over-long word against the room of the line it lands on", () => {
    // Where a word breaks depends on how deep the line it breaks onto is, and
    // that is not known until the piece before it has been placed.
    expect(
      wrapLines("x".repeat(14), 10, {
        restPrefix: "    ",
        breakLongWords: true,
      }),
    ).toEqual(["xxxxxxxxxx", "    xxxx"]);
  });

  it("keeps every piece of a broken word, in order", () => {
    const lines = wrapLines("z".repeat(50), 12, {
      firstPrefix: "> ",
      restPrefix: "  > ",
      breakLongWords: true,
    });

    for (const line of lines) expect(line.length).toBeLessThanOrEqual(12);
    expect(lines.map((line) => line.replace(/[ >]/g, "")).join("")).toBe(
      "z".repeat(50),
    );
  });

  it("still finishes where the prefix leaves no room at all", () => {
    // A prefix as wide as the width leaves nothing to put a character in, and
    // a greedy loop with no room never advances. One column per line is
    // unreadable and finite, which is the better of the two.
    expect(
      wrapLines("ab cd", 4, {
        firstPrefix: "....",
        restPrefix: "....",
        breakLongWords: true,
      }),
    ).toEqual(["....a", "....b", "....c", "....d"]);
  });

  it("treats a width below one as no wrapping, prefix still in front", () => {
    expect(wrapLines("one two", 0, { firstPrefix: "> " })).toEqual([
      "> one two",
    ]);
  });

  it("leaves a blank line bare, rather than as a line of indentation", () => {
    expect(wrapLines("", 10, { firstPrefix: "  ", restPrefix: "  " })).toEqual([
      "",
    ]);
  });
});

describe("graphemes", () => {
  it("gives back one cluster per character of ordinary text", () => {
    expect(graphemes("Site rebuild")).toEqual([..."Site rebuild"]);
  });

  it("keeps a letter and the accent drawn on it together", () => {
    // "Phượng" written with the accents as separate characters: eight code
    // points, six things a reader sees.
    expect(graphemes("Phu\u031b\u01a1\u0323ng")).toEqual([
      "P",
      "h",
      "u\u031b",
      "\u01a1\u0323",
      "n",
      "g",
    ]);
  });

  it("keeps a consonant and its vowel sign together", () => {
    expect(graphemes("\u0915\u093f\u0915\u093f")).toEqual([
      "\u0915\u093f",
      "\u0915\u093f",
    ]);
  });

  it("keeps a hangul syllable written out as its jamo together", () => {
    expect(graphemes("\u1112\u1161\u11ab")).toEqual(["\u1112\u1161\u11ab"]);
  });

  it("counts an astral character once rather than as its two halves", () => {
    expect(graphemes("\u{1f6a2}\u{1f6a2}")).toEqual(["\u{1f6a2}", "\u{1f6a2}"]);
  });

  it("keeps a sequence joined by a zero-width joiner together", () => {
    // A man, a woman and a girl, joined into one family. Drawn as one glyph
    // in a client that knows the sequence and as three in one that does not —
    // and in neither of them as a man on one line and a woman on the next.
    const family = "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}";

    expect(graphemes(family.repeat(2))).toEqual([family, family]);
  });

  it("keeps the two letters of a flag together", () => {
    // Regional indicators are a pair or they are two boxed letters.
    const flag = "\u{1f1ef}\u{1f1f5}";

    expect(graphemes(`${flag}${flag}`)).toEqual([flag, flag]);
  });

  it("keeps an emoji and the tone that modifies it together", () => {
    expect(graphemes("\u{1f44b}\u{1f3fd}")).toEqual(["\u{1f44b}\u{1f3fd}"]);
  });

  it("keeps a symbol and the selector that makes it an emoji together", () => {
    expect(graphemes("\u2764\ufe0f")).toEqual(["\u2764\ufe0f"]);
  });

  it("gives nothing back for the empty string", () => {
    expect(graphemes("")).toEqual([]);
  });
});

describe("characterWidth", () => {
  it("gives a letter, a digit and a space one column each", () => {
    for (const character of ["a", "Z", "7", " ", "-", "."]) {
      expect(characterWidth(character)).toBe(1);
    }
  });

  it("gives an en dash and a middot one column, as the digest writes them", () => {
    expect(characterWidth("\u2013")).toBe(1);
    expect(characterWidth("\u00b7")).toBe(1);
  });

  it("gives an ideograph, a kana and a hangul syllable two", () => {
    expect(characterWidth("\u6e2f")).toBe(2);
    expect(characterWidth("\u3042")).toBe(2);
    expect(characterWidth("\ud55c")).toBe(2);
  });

  it("gives a fullwidth latin letter two, where its halfwidth twin is one", () => {
    expect(characterWidth("\uff21")).toBe(2);
    expect(characterWidth("A")).toBe(1);
  });

  it("gives an emoji two, counting the code point rather than its halves", () => {
    expect(characterWidth("\u{1f6a2}")).toBe(2);
  });

  it("gives a symbol drawn as an emoji two, whatever block it sits in", () => {
    // A star, a tick, a lightning bolt and a black square: four columns' worth
    // of symbol scattered through the blocks the table cannot name.
    for (const character of ["\u2b50", "\u2705", "\u26a1", "\u2b1b"]) {
      expect(characterWidth(character)).toBe(2);
    }
  });

  it("gives a symbol drawn as text one, until something asks otherwise", () => {
    // The same blocks, the characters whose default is the one-column
    // drawing. A heart is two columns only once a selector asks for it, which
    // is a question about the cluster rather than the character.
    for (const character of ["\u2764", "\u2713", "\u2708", "\u2600"]) {
      expect(characterWidth(character)).toBe(1);
    }
  });

  it("gives a regional indicator one, so the flag it halves is two", () => {
    expect(characterWidth("\u{1f1ef}")).toBe(1);
    expect(textWidth("\u{1f1ef}\u{1f1f5}")).toBe(2);
  });

  it("gives a digit one, though a keycap is built out of it", () => {
    for (const character of ["1", "#", "*"]) {
      expect(characterWidth(character)).toBe(1);
    }
  });

  it("gives an astral character outside the table one, not its two units", () => {
    const character = "\u{10400}";
    expect(character.length).toBe(2);
    expect(characterWidth(character)).toBe(1);
  });

  it("gives a combining mark nothing, because it is drawn on the letter", () => {
    expect(characterWidth("\u0301")).toBe(0);
    expect(characterWidth("\u0942")).toBe(0);
  });

  it("gives a spacing combining mark one, because that one does advance", () => {
    expect(characterWidth("\u093f")).toBe(1);
  });

  it("gives a composed hangul syllable two, and its jamo nothing", () => {
    // \ud55c precomposed, and the same syllable written out: a leading
    // consonant carrying a vowel and a final consonant, drawn as one block.
    expect(characterWidth("\ud55c")).toBe(2);
    expect(characterWidth("\u1112")).toBe(2);
    expect(characterWidth("\u1161")).toBe(0);
    expect(characterWidth("\u11ab")).toBe(0);
  });

  it("gives a zero-width joiner and a byte-order mark nothing", () => {
    expect(characterWidth("\u200d")).toBe(0);
    expect(characterWidth("\ufeff")).toBe(0);
  });

  it("gives the empty string nothing rather than failing on it", () => {
    expect(characterWidth("")).toBe(0);
  });
});

describe("clusterWidth", () => {
  it("counts a letter and the marks drawn on it as the letter", () => {
    expect(clusterWidth("u\u031b")).toBe(1);
    expect(clusterWidth("\u01a1\u0323")).toBe(1);
  });

  it("counts a consonant and its vowel sign as the two columns they take", () => {
    expect(clusterWidth("\u0915\u093f")).toBe(2);
  });

  it("counts a decomposed hangul syllable as the block it is drawn as", () => {
    expect(clusterWidth("\u1112\u1161\u11ab")).toBe(2);
  });

  it("counts a symbol asked to be drawn as an emoji in two columns", () => {
    // The heart and the warning sign are one column as text and two as
    // emoji, and the selector is which of the two was asked for.
    expect(clusterWidth("\u2764")).toBe(1);
    expect(clusterWidth("\u2764\ufe0f")).toBe(2);
    expect(clusterWidth("\u26a0\ufe0f")).toBe(2);
  });

  it("counts a keycap in two columns, which its digit alone is not", () => {
    expect(clusterWidth("1")).toBe(1);
    expect(clusterWidth("1\ufe0f\u20e3")).toBe(2);
  });

  it("counts a joined sequence as the glyphs a client may draw it as", () => {
    // Three pictographs joined into a family: two columns where the client
    // knows the sequence and six where it draws the parts. Six is the answer,
    // because a line measured at two and drawn at six is a line that overruns.
    expect(clusterWidth("\u{1f468}\u200d\u{1f469}\u200d\u{1f467}")).toBe(6);
  });

  it("counts a joined sequence with a selector in it by its parts", () => {
    // A rainbow flag is a white flag asked to be an emoji, joined to a
    // rainbow. Read off the whole cluster the selector answers two columns
    // for the pair, which is the one drawing a client that cannot compose the
    // sequence does not produce — it draws a flag and a rainbow, in four.
    expect(clusterWidth("\u{1f3f3}\ufe0f\u200d\u{1f308}")).toBe(4);

    // Two men and a heart that is only an emoji because a selector says so.
    expect(
      clusterWidth("\u{1f468}\u200d\u2764\ufe0f\u200d\u{1f468}"),
    ).toBe(6);
  });

  it("counts an emoji and its skin tone as the parts a client may draw", () => {
    // Two columns composed and four drawn apart, and four is the answer for
    // the reason the family's six is: the narrower of the two possibilities
    // is the one that overruns somebody's line.
    expect(clusterWidth("\u{1f44d}\u{1f3fd}")).toBe(4);
  });

  it("counts nothing for the empty string", () => {
    expect(clusterWidth("")).toBe(0);
  });
});

describe("textWidth", () => {
  it("counts a line of latin text as its length", () => {
    const line = "Contracted $10,000.00 \u00b7 Burned $12,000.00";
    expect(textWidth(line)).toBe(line.length);
  });

  it("counts nothing for the empty string", () => {
    expect(textWidth("")).toBe(0);
  });

  it("counts a kana name at two columns a character", () => {
    expect(textWidth("\u30cf\u30fc\u30d0\u30fc")).toBe(8);
  });

  it("counts a mixed name by its parts, not its length", () => {
    const mixed = "\u6e2f Co";
    expect(mixed.length).toBe(4);
    expect(textWidth(mixed)).toBe(5);
  });

  it("counts a hangul name composed and decomposed the same", () => {
    expect(textWidth("\ud55c\uad6d")).toBe(4);
    expect(textWidth("\u1112\u1161\u11ab\u1100\u116e\u11a8")).toBe(4);
  });

  it("counts an accent composed and precomposed the same", () => {
    expect(textWidth("Phu\u1ed9ng")).toBe(6);
    expect(textWidth("Phu\u006f\u0323\u0309ng")).toBe(6);
  });

  it("counts an astral character once, not as its two code units", () => {
    const line = "\u{10400} Harbour";
    expect(line.length).toBe(10);
    expect(textWidth(line)).toBe(9);
  });

  it("counts a name holding an emoji by what the client draws", () => {
    // A warning sign asked to be drawn as an emoji: two columns and two code
    // points, one of which has no width of its own. Measured character by
    // character the name is a column short of the line it produces.
    const line = "\u26a0\ufe0f Rebuild";
    expect(line.length).toBe(10);
    expect(textWidth(line)).toBe(10);
  });
});

describe("lineText", () => {
  it("leaves an ordinary name alone", () => {
    expect(lineText("Site rebuild")).toBe("Site rebuild");
  });

  it("collapses a line break, which is structure in plain text", () => {
    // A name holding a newline can forge a line in a plain-text digest.
    expect(lineText("Site rebuild\n7. Recovered — Payments")).toBe(
      "Site rebuild 7. Recovered — Payments",
    );
  });

  it("collapses every kind and length of run to one space", () => {
    expect(lineText("a \t\r\n  b")).toBe("a b");
  });

  it("collapses a next-line character, which `\\s` does not match", () => {
    // U+0085 is a line break to a terminal that honours it, and the
    // plain-text rendering is the one read in a terminal.
    expect(lineText("Site rebuild\u00857. Recovered")).toBe(
      "Site rebuild 7. Recovered",
    );
  });

  it("collapses an escape sequence, which can colour a terminal", () => {
    // The brackets and digits are left — they are printable, and a name is
    // not being sanitised, only flattened. What goes is the escape itself,
    // which is the character the sequence needs to mean anything.
    expect(lineText("Site \u001b[31mrebuild\u001b[0m")).toBe(
      "Site [31mrebuild [0m",
    );
  });

  it("collapses a run mixing whitespace and controls", () => {
    expect(lineText("a \u0000\n\u0085 b")).toBe("a b");
  });

  it("drops an override, which would reverse the rest of the line", () => {
    // Unterminated, U+202E reverses everything printed after the name — on a
    // digest heading, the separator and the client.
    expect(lineText("Site rebuild\u202e")).toBe("Site rebuild");
    expect(lineText("\u2066Harbour\u2069 Co")).toBe("Harbour Co");
  });

  it("joins what an override stood between, rather than spacing it", () => {
    // The control has no width, so a replacement space would invent a word
    // boundary the name never had.
    expect(lineText("Site\u202erebuild")).toBe("Siterebuild");
  });

  it("keeps the marks that cannot open a scope to reverse", () => {
    // U+200E is a hint about the character beside it and runs no further.
    expect(lineText("Harbour\u200e Co")).toBe("Harbour\u200e Co");
  });

  it("takes whitespace off both ends", () => {
    expect(lineText("  padded  ")).toBe("padded");
  });

  it("answers nothing where nothing would be printed", () => {
    // A line of no characters is still a line, and a heading printing one
    // reads with a separator either side of a gap.
    expect(lineText("\n")).toBe(null);
    expect(lineText("   ")).toBe(null);
    expect(lineText("")).toBe(null);
    expect(lineText("\u0085")).toBe(null);
  });

  it("answers nothing for a value of characters nobody can see", () => {
    // The empty string is only the simplest case: a zero-width space survives
    // the collapse, because `\s` reaches U+200A and stops.
    expect(lineText("\u200b")).toBe(null);
    expect(lineText("\u2060\u00ad\ufeff")).toBe(null);
  });

  it("keeps a value whose zero-width characters hold it together", () => {
    // The joiner is grammatical in Persian and holds an emoji sequence
    // together, so the question is asked rather than the character removed.
    expect(lineText("mi\u200cshavad")).toBe("mi\u200cshavad");
  });
});

describe("PLAIN_TEXT_MEDIA_TYPE", () => {
  it("says the encoding, so a mail client does not guess at it", () => {
    expect(PLAIN_TEXT_MEDIA_TYPE).toBe("text/plain; charset=utf-8");
  });
});
