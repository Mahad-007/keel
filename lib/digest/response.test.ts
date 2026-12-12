import { describe, expect, it } from "vitest";

import { fixtureDigest } from "./fixtures";
import { DIGEST_FORMATS } from "./format";
import { renderDigest } from "./render";
import { digestPreviewResponse, DIGEST_PREVIEW_CSP } from "./response";

/** The fixture studio's week, rendered both ways. */
const RENDERED = renderDigest(fixtureDigest());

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

  it("lets no other origin frame a page of one studio's figures", () => {
    // `default-src` does not cover framing, and this app sets no policy
    // anywhere else for the response to inherit — so without this the
    // document is embeddable by anybody who cares to.
    expect(DIGEST_PREVIEW_CSP).toContain("frame-ancestors 'none'");
  });

  it("says the policy on both renderings, not only the markup", () => {
    // The text part is served from the same origin and is the same studio's
    // data; a header set for one format and not the other is a difference
    // nobody would notice until it mattered.
    for (const format of DIGEST_FORMATS) {
      const response = digestPreviewResponse(RENDERED, format);
      expect(response.headers.get("Content-Security-Policy")).toBe(
        DIGEST_PREVIEW_CSP,
      );
    }
  });

  it("answers 200, because a preview of a quiet week is still a preview", () => {
    expect(digestPreviewResponse(RENDERED, "html").status).toBe(200);
  });
});
