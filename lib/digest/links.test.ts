import { describe, expect, it } from "vitest";

import { HEALTH_PATH } from "@/lib/health/route";

import { digestHealthUrl, digestProjectUrl, digestUrl } from "./links";

describe("digestUrl", () => {
  it("makes a path absolute against a base", () => {
    expect(digestUrl("https://keel.example", "/health")).toBe(
      "https://keel.example/health",
    );
  });

  it("does not double the slash a base ends with", () => {
    expect(digestUrl("https://keel.example/", "/health")).toBe(
      "https://keel.example/health",
    );
    expect(digestUrl("https://keel.example///", "/health")).toBe(
      "https://keel.example/health",
    );
  });

  it("keeps a base that is a path of its own", () => {
    expect(digestUrl("https://example.com/keel", "/health")).toBe(
      "https://example.com/keel/health",
    );
  });

  it("hands the path back where there is no base", () => {
    // The preview route's case: served by the app, to a browser already on the
    // right origin, so a relative link is the correct one.
    expect(digestUrl("", "/health")).toBe("/health");
  });
});

describe("digestProjectUrl", () => {
  it("points at the project, where the banner says what the line said", () => {
    expect(digestProjectUrl("https://keel.example", "prj_1")).toBe(
      "https://keel.example/projects/prj_1",
    );
  });

  it("escapes an id, because a digest ends up in somebody else's inbox", () => {
    expect(digestProjectUrl("", "prj a/b")).toBe("/projects/prj%20a%2Fb");
  });
});

describe("digestHealthUrl", () => {
  it("points at the page that ranks every engagement the same way", () => {
    expect(digestHealthUrl("https://keel.example")).toBe(
      `https://keel.example${HEALTH_PATH}`,
    );
  });
});
