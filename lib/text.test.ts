import { describe, expect, it } from "vitest";

import {
  joinBlocks,
  joinLines,
  PLAIN_TEXT_MEDIA_TYPE,
  wrapText,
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

describe("wrapText", () => {
  it("leaves a line that already fits alone", () => {
    expect(wrapText("short enough", 20)).toEqual(["short enough"]);
  });

  it("breaks on spaces, filling each line as far as it goes", () => {
    expect(wrapText("one two three four five", 9)).toEqual([
      "one two",
      "three",
      "four five",
    ]);
  });

  it("breaks exactly at the width rather than one short of it", () => {
    expect(wrapText("abc def", 7)).toEqual(["abc def"]);
    expect(wrapText("abc def", 6)).toEqual(["abc", "def"]);
  });

  it("overruns rather than breaking a word, because words are URLs", () => {
    expect(wrapText("see https://keel.example/projects/prj_1 now", 10)).toEqual(
      ["see", "https://keel.example/projects/prj_1", "now"],
    );
  });

  it("keeps a blank line a blank line", () => {
    expect(wrapText("", 10)).toEqual([""]);
  });

  it("treats a width below one as no wrapping at all", () => {
    expect(wrapText("one two", 0)).toEqual(["one two"]);
    expect(wrapText("one two", Number.NaN)).toEqual(["one two"]);
  });
});

describe("PLAIN_TEXT_MEDIA_TYPE", () => {
  it("says the encoding, so a mail client does not guess at it", () => {
    expect(PLAIN_TEXT_MEDIA_TYPE).toBe("text/plain; charset=utf-8");
  });
});
