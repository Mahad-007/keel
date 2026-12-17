import { describe, expect, it } from "vitest";

import { overrunMinutes } from "./lines";

describe("overrunMinutes", () => {
  it("is the variance itself on a line that ran over", () => {
    expect(overrunMinutes(180)).toBe(180);
  });

  it("is nothing on a line that came in under its estimate", () => {
    expect(overrunMinutes(-180)).toBe(0);
  });

  it("is nothing on a line sitting exactly on its estimate", () => {
    expect(overrunMinutes(0)).toBe(0);
  });

  it("is nothing on a line with no estimate to have run past", () => {
    expect(overrunMinutes(null)).toBe(0);
  });

  it("does not round a minute away", () => {
    expect(overrunMinutes(1)).toBe(1);
  });
});
