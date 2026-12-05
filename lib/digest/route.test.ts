import { describe, expect, it } from "vitest";

import { DEFAULT_DIGEST_FORMAT, DIGEST_FORMATS } from "./format";
import { digestPreviewHref, DIGEST_PREVIEW_PATH } from "./route";

describe("digestPreviewHref", () => {
  it("leaves the default format out, so there is one canonical address", () => {
    expect(digestPreviewHref()).toBe(DIGEST_PREVIEW_PATH);
    expect(digestPreviewHref(DEFAULT_DIGEST_FORMAT)).toBe(DIGEST_PREVIEW_PATH);
  });

  it("names the other rendering in the query", () => {
    expect(digestPreviewHref("text")).toBe(`${DIGEST_PREVIEW_PATH}?format=text`);
  });

  it("builds an address for every rendering there is", () => {
    for (const format of DIGEST_FORMATS) {
      expect(digestPreviewHref(format).startsWith(DIGEST_PREVIEW_PATH)).toBe(
        true,
      );
    }
  });
});
