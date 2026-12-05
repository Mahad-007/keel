import { describe, expect, it } from "vitest";

import { joinLines, PLAIN_TEXT_MEDIA_TYPE } from "./text";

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

describe("PLAIN_TEXT_MEDIA_TYPE", () => {
  it("says the encoding, so a mail client does not guess at it", () => {
    expect(PLAIN_TEXT_MEDIA_TYPE).toBe("text/plain; charset=utf-8");
  });
});
