import { describe, expect, it } from "vitest";

import { escapeHtml, HTML_MEDIA_TYPE } from "./html";

describe("escapeHtml", () => {
  it("leaves ordinary text alone", () => {
    expect(escapeHtml("Harbour Co")).toBe("Harbour Co");
  });

  it("writes the tag characters as entities", () => {
    expect(escapeHtml("<b>Harbour</b>")).toBe(
      "&lt;b&gt;Harbour&lt;/b&gt;",
    );
  });

  it("escapes the ampersand once, not twice", () => {
    // Replacing `<` before `&` would produce `&amp;lt;` and show the reader
    // the entity rather than the character.
    expect(escapeHtml("Castle & Co")).toBe("Castle &amp; Co");
    expect(escapeHtml("a < b")).toBe("a &lt; b");
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });

  it("escapes both quote characters, so an attribute cannot be ended", () => {
    expect(escapeHtml('" onclick="alert(1)')).toBe(
      "&quot; onclick=&quot;alert(1)",
    );
    expect(escapeHtml("it's")).toBe("it&#39;s");
  });

  it("escapes a name that is nothing but markup", () => {
    expect(escapeHtml("<script>alert(1)</script>")).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt;",
    );
  });

  it("answers the empty string with the empty string", () => {
    expect(escapeHtml("")).toBe("");
  });
});

describe("HTML_MEDIA_TYPE", () => {
  it("says the encoding, so a client does not sniff it", () => {
    expect(HTML_MEDIA_TYPE).toBe("text/html; charset=utf-8");
  });
});
