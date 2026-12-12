import { describe, expect, it } from "vitest";

import { escapeHtml, htmlDocument, HTML_MEDIA_TYPE } from "./html";

describe("escapeHtml", () => {
  it("leaves ordinary text alone", () => {
    expect(escapeHtml("Harbour Co")).toBe("Harbour Co");
  });

  it("writes the tag characters as entities", () => {
    expect(escapeHtml("<b>Harbour</b>")).toBe("&lt;b&gt;Harbour&lt;/b&gt;");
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

describe("htmlDocument", () => {
  const document = htmlDocument("Keel weekly digest", "<p>Hello</p>");

  it("opens with a doctype, so nothing renders in quirks mode", () => {
    expect(document.startsWith("<!doctype html>")).toBe(true);
  });

  it("declares the encoding and the language", () => {
    expect(document).toContain('<meta charset="utf-8">');
    expect(document).toContain('<html lang="en">');
  });

  it("carries the title through to the head", () => {
    expect(document).toContain("<title>Keel weekly digest</title>");
  });

  it("escapes the title, which is a value rather than markup", () => {
    expect(htmlDocument("Castle & Co <b>", "")).toContain(
      "<title>Castle &amp; Co &lt;b&gt;</title>",
    );
  });

  it("puts the body in untouched, because it is markup already built", () => {
    expect(document).toContain("<p>Hello</p>");
  });

  it("brings no styles of its own", () => {
    expect(document).not.toContain("<style");
    expect(document).not.toContain("font-family");
  });

  it("leaves the body bare where the caller styles nothing", () => {
    expect(document).toContain("<body>");
    expect(document).not.toContain("<body style");
  });

  it("styles the body where the caller has something to say about it", () => {
    expect(
      htmlDocument("Keel", "<p>Hello</p>", { bodyStyle: "margin:0;" }),
    ).toContain('<body style="margin:0;">');
  });

  it("escapes the body style, so it cannot end the attribute", () => {
    const document = htmlDocument("Keel", "", {
      bodyStyle: 'margin:0;" onload="alert(1)',
    });

    expect(document).not.toContain('" onload="');
    expect(document).toContain(
      '<body style="margin:0;&quot; onload=&quot;alert(1)">',
    );
  });

  it("keeps a quoted font stack usable, entity and all", () => {
    expect(
      htmlDocument("Keel", "", {
        bodyStyle: "font-family:'Segoe UI',sans-serif;",
      }),
    ).toContain('<body style="font-family:&#39;Segoe UI&#39;,sans-serif;">');
  });

  it("declares no colour scheme where the caller named none", () => {
    expect(document).not.toContain("color-scheme");
  });

  it("declares a named scheme under both names a client may read", () => {
    const light = htmlDocument("Keel", "", { colorScheme: "light" });

    expect(light).toContain('<meta name="color-scheme" content="light">');
    expect(light).toContain(
      '<meta name="supported-color-schemes" content="light">',
    );
  });

  it("declares the scheme in the head, where a style cannot be stripped", () => {
    const light = htmlDocument("Keel", "<p>Hello</p>", {
      colorScheme: "light",
    });

    expect(light.indexOf("color-scheme")).toBeLessThan(
      light.indexOf("</head>"),
    );
  });

  it("escapes the scheme, so it cannot end the attribute either", () => {
    // The same rule the body style follows, for the same reason: a value
    // reaching an attribute in a document full of a studio's own names must
    // not be able to close the quote and open an event handler beside it.
    const forged = htmlDocument("Keel", "", {
      colorScheme: 'light" onload="alert(1)',
    });

    expect(forged).not.toContain('" onload="');
    expect(forged).toContain("&quot; onload=&quot;alert(1)");
  });

  it("closes what it opened, and ends in one newline", () => {
    expect(document.endsWith("</html>\n")).toBe(true);
    expect(document.endsWith("</html>\n\n")).toBe(false);
    expect(document).toContain("</body>");
  });
});

describe("HTML_MEDIA_TYPE", () => {
  it("says the encoding, so a client does not sniff it", () => {
    expect(HTML_MEDIA_TYPE).toBe("text/html; charset=utf-8");
  });
});
