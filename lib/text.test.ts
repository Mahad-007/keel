import { describe, expect, it } from "vitest";

import { joinBlocks, joinLines, PLAIN_TEXT_MEDIA_TYPE } from "./text";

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

describe("PLAIN_TEXT_MEDIA_TYPE", () => {
  it("says the encoding, so a mail client does not guess at it", () => {
    expect(PLAIN_TEXT_MEDIA_TYPE).toBe("text/plain; charset=utf-8");
  });
});
