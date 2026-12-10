import { describe, expect, it } from "vitest";

import { privateResponse } from "./http";

describe("privateResponse", () => {
  const response = privateResponse("a,b\n1,2\n", "text/csv; charset=utf-8");

  it("says what the body is", async () => {
    expect(response.headers.get("Content-Type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(await response.text()).toBe("a,b\n1,2\n");
  });

  it("keeps a studio's data out of every cache", () => {
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("makes the stated type binding", () => {
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("carries whatever the endpoint has to add", () => {
    const extra = privateResponse("<p>x</p>", "text/html", {
      "Content-Security-Policy": "default-src 'none'",
    });

    expect(extra.headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'",
    );
  });

  it("will not let a caller replace the two headers it exists for", () => {
    // A guarantee that can be overridden by passing the right key reads as a
    // guarantee and is not one.
    const forced = privateResponse("x", "text/plain", {
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "",
    });

    expect(forced.headers.get("Cache-Control")).toBe("no-store");
    expect(forced.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
