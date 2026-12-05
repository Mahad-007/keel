import { describe, expect, it } from "vitest";

import { buildWeeklyDigest } from "./digest";
import {
  FIXTURE_RECORDS,
  FIXTURE_ROWS,
  FIXTURE_TODAY,
} from "./fixtures";
import { DIGEST_FORMATS } from "./format";
import { renderDigest } from "./render";
import {
  digestPreviewBody,
  digestPreviewResponse,
  DIGEST_PREVIEW_CSP,
} from "./response";

/** The fixture studio's week, rendered both ways. */
const RENDERED = renderDigest(
  buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY),
);

describe("digestPreviewBody", () => {
  it("serves the rendering that was asked for", () => {
    expect(digestPreviewBody(RENDERED, "html")).toBe(RENDERED.html);
    expect(digestPreviewBody(RENDERED, "text")).toBe(RENDERED.text);
  });
});

describe("digestPreviewResponse", () => {
  it("answers the HTML rendering as HTML", async () => {
    const response = digestPreviewResponse(RENDERED, "html");

    expect(response.headers.get("Content-Type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(await response.text()).toBe(RENDERED.html);
  });

  it("answers the text rendering as text", async () => {
    const response = digestPreviewResponse(RENDERED, "text");

    expect(response.headers.get("Content-Type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(await response.text()).toBe(RENDERED.text);
  });

  it("refuses to be cached, because it is one studio's week", () => {
    for (const format of DIGEST_FORMATS) {
      const response = digestPreviewResponse(RENDERED, format);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  it("stops a browser guessing the type off the content", () => {
    for (const format of DIGEST_FORMATS) {
      const response = digestPreviewResponse(RENDERED, format);
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }
  });

  it("allows nothing but the inline styles the markup uses", () => {
    const response = digestPreviewResponse(RENDERED, "html");

    expect(response.headers.get("Content-Security-Policy")).toBe(
      DIGEST_PREVIEW_CSP,
    );
    expect(DIGEST_PREVIEW_CSP).toContain("default-src 'none'");
    expect(DIGEST_PREVIEW_CSP).toContain("base-uri 'none'");
    expect(DIGEST_PREVIEW_CSP).not.toContain("script-src");
  });

  it("answers 200, because a preview of a quiet week is still a preview", () => {
    expect(digestPreviewResponse(RENDERED, "html").status).toBe(200);
  });
});
