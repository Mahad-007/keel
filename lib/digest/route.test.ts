import { describe, expect, it } from "vitest";

import {
  DEFAULT_DIGEST_FORMAT,
  DIGEST_FORMAT_LABELS,
  DIGEST_FORMATS,
} from "./format";
import {
  digestPreviewHref,
  digestPreviewLinkName,
  DIGEST_PREVIEW_PATH,
} from "./route";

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

describe("digestPreviewLinkName", () => {
  it("opens with the words the link shows, so voice control lands", () => {
    for (const format of DIGEST_FORMATS) {
      expect(
        digestPreviewLinkName(format).startsWith(
          DIGEST_FORMAT_LABELS[format],
        ),
      ).toBe(true);
    }
  });

  it("says what the link is, which the visible words do not", () => {
    expect(digestPreviewLinkName("text")).toBe(
      "Plain text, a preview of the weekly digest",
    );
  });

  it("tells the two renderings apart", () => {
    expect(digestPreviewLinkName("html")).not.toBe(
      digestPreviewLinkName("text"),
    );
  });
});
