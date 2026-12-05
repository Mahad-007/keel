import { describe, expect, it } from "vitest";

import { HTML_MEDIA_TYPE } from "@/lib/html";
import { PLAIN_TEXT_MEDIA_TYPE } from "@/lib/text";

import {
  DEFAULT_DIGEST_FORMAT,
  DIGEST_FORMAT_LABELS,
  DIGEST_FORMATS,
  DIGEST_MEDIA_TYPES,
  isDigestFormat,
  parseDigestFormat,
} from "./format";

describe("isDigestFormat", () => {
  it("accepts each of the two renderings", () => {
    for (const format of DIGEST_FORMATS) {
      expect(isDigestFormat(format)).toBe(true);
    }
  });

  it("refuses anything else, including things that are not strings", () => {
    for (const value of ["HTML", "plain", "", null, undefined, 1, {}]) {
      expect(isDigestFormat(value)).toBe(false);
    }
  });
});

describe("parseDigestFormat", () => {
  it("reads the format a link asked for", () => {
    expect(parseDigestFormat("text")).toBe("text");
    expect(parseDigestFormat("html")).toBe("html");
  });

  it("falls back to HTML rather than refusing a mistyped param", () => {
    // A preview is a reading of a digest that exists, and which rendering is
    // on screen is obvious from the screen.
    expect(parseDigestFormat("txt")).toBe(DEFAULT_DIGEST_FORMAT);
    expect(parseDigestFormat(undefined)).toBe("html");
    expect(parseDigestFormat(["text"])).toBe("html");
  });
});

describe("DIGEST_MEDIA_TYPES", () => {
  it("names a type for every rendering", () => {
    for (const format of DIGEST_FORMATS) {
      expect(DIGEST_MEDIA_TYPES[format]).toBeTruthy();
    }
  });

  it("serves each rendering as what it is", () => {
    expect(DIGEST_MEDIA_TYPES.html).toBe(HTML_MEDIA_TYPE);
    expect(DIGEST_MEDIA_TYPES.text).toBe(PLAIN_TEXT_MEDIA_TYPE);
  });

  it("states the encoding on both, so nothing is guessed at", () => {
    for (const format of DIGEST_FORMATS) {
      expect(DIGEST_MEDIA_TYPES[format]).toContain("charset=utf-8");
    }
  });
});

describe("DIGEST_FORMAT_LABELS", () => {
  it("names every rendering", () => {
    for (const format of DIGEST_FORMATS) {
      expect(DIGEST_FORMAT_LABELS[format]).toBeTruthy();
    }
  });

  it("says what each one is rather than which is better", () => {
    expect(DIGEST_FORMAT_LABELS.html).toBe("HTML");
    expect(DIGEST_FORMAT_LABELS.text).toBe("Plain text");
  });
});
