import { describe, expect, it } from "vitest";

import {
  calendarDate,
  flaggedBand,
  isOptionalWholeCents,
  isRecordableCents,
  isWholeCount,
  isPresentText,
  isWholeCents,
  isRecordableMinutes,
  isWholeMinutes,
  optionalCents,
  optionalText,
  positiveMinutes,
  recordedCents,
  recordedMinutes,
  requiredText,
  wholeCents,
  wholeCount,
  wholeMinutes,
} from "./fields";

describe("requiredText", () => {
  it("returns the value with surrounding whitespace removed", () => {
    expect(requiredText("  Redesign  ", "project name")).toBe("Redesign");
  });

  it("keeps whitespace inside the value", () => {
    expect(requiredText(" Site  Redesign ", "project name")).toBe(
      "Site  Redesign",
    );
  });

  it("refuses a blank value", () => {
    expect(() => requiredText("", "project name")).toThrow(
      "project name is required",
    );
  });

  it("refuses a value that is only whitespace", () => {
    expect(() => requiredText("  \t\n ", "project name")).toThrow(
      "project name is required",
    );
  });

  it("names the field so the error says which column complained", () => {
    expect(() => requiredText("", "client name")).toThrow(/client name/);
  });
});

describe("optionalText", () => {
  it("returns a real value trimmed", () => {
    expect(optionalText("  a note  ")).toBe("a note");
  });

  it("treats undefined, null, and blank alike as NULL", () => {
    expect(optionalText(undefined)).toBeNull();
    expect(optionalText(null)).toBeNull();
    expect(optionalText("")).toBeNull();
    expect(optionalText("   ")).toBeNull();
  });

  it("keeps a value that is only punctuation or digits", () => {
    expect(optionalText("0")).toBe("0");
    expect(optionalText("-")).toBe("-");
  });
});

describe("wholeCents", () => {
  it("accepts a whole number of cents", () => {
    expect(wholeCents(150000, "contract value")).toBe(150000);
  });

  it("accepts zero, which is how an unset amount is stored", () => {
    expect(wholeCents(0, "contract value")).toBe(0);
  });

  it("refuses a fraction of a cent", () => {
    expect(() => wholeCents(100.5, "contract value")).toThrow(
      /contract value must be whole cents, got 100.5/,
    );
  });

  it("refuses a negative amount", () => {
    expect(() => wholeCents(-1, "contract value")).toThrow(
      /contract value cannot be negative, got -1/,
    );
  });

  it("refuses an amount past the exact integer range", () => {
    expect(() =>
      wholeCents(Number.MAX_SAFE_INTEGER + 2, "contract value"),
    ).toThrow(/whole cents/);
    expect(() => wholeCents(1e20, "contract value")).toThrow(/whole cents/);
  });

  it("accepts the largest amount that is still exact", () => {
    expect(wholeCents(Number.MAX_SAFE_INTEGER, "contract value")).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });

  it("refuses NaN and infinity rather than storing them", () => {
    expect(() => wholeCents(Number.NaN, "contract value")).toThrow(
      /whole cents/,
    );
    expect(() =>
      wholeCents(Number.POSITIVE_INFINITY, "contract value"),
    ).toThrow(/whole cents/);
  });
});

describe("optionalCents", () => {
  it("passes an amount through the same checks as a required one", () => {
    expect(optionalCents(9900, "rate override")).toBe(9900);
    expect(() => optionalCents(99.5, "rate override")).toThrow(/whole cents/);
    expect(() => optionalCents(-5, "rate override")).toThrow(/negative/);
  });

  it("treats undefined and null as no override at all", () => {
    expect(optionalCents(undefined, "rate override")).toBeNull();
    expect(optionalCents(null, "rate override")).toBeNull();
  });

  it("keeps a deliberate zero, which is not the same as no override", () => {
    expect(optionalCents(0, "rate override")).toBe(0);
  });
});

describe("wholeMinutes", () => {
  it("passes a whole number of minutes through", () => {
    expect(wholeMinutes(90, "estimate")).toBe(90);
  });

  it("allows zero, which means nobody has estimated it yet", () => {
    expect(wholeMinutes(0, "estimate")).toBe(0);
  });

  it("refuses a fraction, naming the field and the value", () => {
    expect(() => wholeMinutes(90.5, "estimate")).toThrow(
      /estimate must be whole minutes, got 90.5/,
    );
  });

  it("refuses a negative estimate", () => {
    expect(() => wholeMinutes(-1, "estimate")).toThrow(/cannot be negative/);
  });

  it("refuses a value too large to survive the round trip", () => {
    expect(() => wholeMinutes(Number.MAX_SAFE_INTEGER + 2, "estimate")).toThrow(
      /whole minutes/,
    );
    expect(wholeMinutes(Number.MAX_SAFE_INTEGER, "estimate")).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });

  it("refuses NaN and infinity rather than storing them", () => {
    expect(() => wholeMinutes(Number.NaN, "estimate")).toThrow(/whole minutes/);
    expect(() => wholeMinutes(Number.POSITIVE_INFINITY, "estimate")).toThrow(
      /whole minutes/,
    );
  });
});

describe("isPresentText", () => {
  it("accepts text with something in it", () => {
    expect(isPresentText("Discovery")).toBe(true);
  });

  it("refuses blank and whitespace alike", () => {
    expect(isPresentText("")).toBe(false);
    expect(isPresentText("   ")).toBe(false);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of ["Discovery", " padded ", "", "  "]) {
      const guarded = (() => {
        try {
          requiredText(value, "title");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isPresentText(value)).toBe(guarded);
    }
  });
});

describe("isWholeMinutes", () => {
  it("accepts whole minutes, zero included", () => {
    expect(isWholeMinutes(0)).toBe(true);
    expect(isWholeMinutes(480)).toBe(true);
  });

  it("refuses a fraction of a minute", () => {
    expect(isWholeMinutes(90.5)).toBe(false);
  });

  it("refuses a duration below zero", () => {
    expect(isWholeMinutes(-1)).toBe(false);
  });

  it("refuses a value too large to store exactly", () => {
    expect(isWholeMinutes(Number.MAX_SAFE_INTEGER + 2)).toBe(false);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of [0, 480, -1, 90.5, Number.MAX_SAFE_INTEGER + 2]) {
      const guarded = (() => {
        try {
          wholeMinutes(value, "estimate");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isWholeMinutes(value)).toBe(guarded);
    }
  });
});

describe("isWholeCents", () => {
  it("accepts whole cents, zero included", () => {
    expect(isWholeCents(0)).toBe(true);
    expect(isWholeCents(1_200_000)).toBe(true);
  });

  it("refuses a fraction of a cent", () => {
    expect(isWholeCents(1_200.5)).toBe(false);
  });

  it("refuses an amount below zero", () => {
    expect(isWholeCents(-1)).toBe(false);
  });

  it("refuses an amount too large to store exactly", () => {
    expect(isWholeCents(Number.MAX_SAFE_INTEGER + 2)).toBe(false);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of [
      0,
      1_200_000,
      -1,
      1_200.5,
      Number.MAX_SAFE_INTEGER + 2,
    ]) {
      const guarded = (() => {
        try {
          wholeCents(value, "contract value");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isWholeCents(value)).toBe(guarded);
    }
  });
});

describe("isOptionalWholeCents", () => {
  it("accepts an absent amount, which means the default applies", () => {
    expect(isOptionalWholeCents(null)).toBe(true);
  });

  it("accepts an override of zero, which is not the same as absent", () => {
    expect(isOptionalWholeCents(0)).toBe(true);
  });

  it("refuses the same amounts the whole-cents guard does", () => {
    expect(isOptionalWholeCents(-1)).toBe(false);
    expect(isOptionalWholeCents(9_500.5)).toBe(false);
  });

  it("accepts an amount that was never given, as the guard does", () => {
    expect(isOptionalWholeCents(undefined)).toBe(true);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of [null, undefined, 0, 9_500, -1, 9_500.5]) {
      const guarded = (() => {
        try {
          optionalCents(value, "rate override");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isOptionalWholeCents(value)).toBe(guarded);
    }
  });
});

describe("recordedMinutes", () => {
  it("records whole minutes as they were", () => {
    expect(recordedMinutes(90, "captured estimate")).toBe(90);
    expect(recordedMinutes(0, "captured estimate")).toBe(0);
  });

  it("records a duration below zero, which is the point of it", () => {
    // A snapshot copies the estimate a deliverable held, and a hand-edited
    // negative is exactly the row a reader needs recorded.
    expect(recordedMinutes(-120, "captured estimate")).toBe(-120);
  });

  it("refuses a fraction of a minute", () => {
    expect(() => recordedMinutes(90.5, "captured estimate")).toThrow(
      /whole minutes/,
    );
  });

  it("refuses a value too large to read back", () => {
    expect(() =>
      recordedMinutes(Number.MAX_SAFE_INTEGER + 2, "captured estimate"),
    ).toThrow(/whole minutes/);
  });
});

describe("isRecordableMinutes", () => {
  it("accepts a duration of either sign", () => {
    expect(isRecordableMinutes(480)).toBe(true);
    expect(isRecordableMinutes(-480)).toBe(true);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of [
      0,
      480,
      -480,
      90.5,
      Number.NaN,
      Number.MAX_SAFE_INTEGER + 2,
    ]) {
      const guarded = (() => {
        try {
          recordedMinutes(value, "captured estimate");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isRecordableMinutes(value)).toBe(guarded);
    }
  });
});

describe("calendarDate", () => {
  it("returns the date it was given", () => {
    expect(calendarDate("2026-10-16", "worked on")).toBe("2026-10-16");
  });

  it("removes surrounding whitespace", () => {
    expect(calendarDate("  2026-10-16  ", "worked on")).toBe("2026-10-16");
  });

  it("refuses a timestamp rather than keeping its date part", () => {
    expect(() => calendarDate("2026-10-16T09:36:00.000Z", "worked on")).toThrow(
      /worked on must be a calendar date/,
    );
  });

  it("refuses a day that does not exist", () => {
    expect(() => calendarDate("2026-02-30", "worked on")).toThrow(
      /worked on must be a calendar date/,
    );
  });

  it("refuses a blank value", () => {
    expect(() => calendarDate("   ", "worked on")).toThrow(
      /worked on must be a calendar date/,
    );
  });

  it("names the field and quotes what it was given", () => {
    expect(() => calendarDate("last Tuesday", "worked on")).toThrow(
      "worked on must be a calendar date, got last Tuesday",
    );
  });
});

describe("positiveMinutes", () => {
  it("returns a duration it accepts", () => {
    expect(positiveMinutes(90, "time entry minutes")).toBe(90);
  });

  it("accepts a single minute", () => {
    expect(positiveMinutes(1, "time entry minutes")).toBe(1);
  });

  it("refuses zero, where an estimate would allow it", () => {
    expect(() => positiveMinutes(0, "time entry minutes")).toThrow(
      "time entry minutes cannot be zero",
    );
    expect(wholeMinutes(0, "deliverable estimate")).toBe(0);
  });

  it("refuses a negative duration", () => {
    expect(() => positiveMinutes(-30, "time entry minutes")).toThrow(
      /cannot be negative/,
    );
  });

  it("refuses a fractional duration", () => {
    expect(() => positiveMinutes(90.5, "time entry minutes")).toThrow(
      /must be whole minutes/,
    );
  });

  it("refuses a duration too large to read back", () => {
    expect(() =>
      positiveMinutes(Number.MAX_SAFE_INTEGER + 2, "time entry minutes"),
    ).toThrow(/must be whole minutes/);
  });
});

describe("recordedCents", () => {
  it("records whole cents as they were", () => {
    expect(recordedCents(150_000, "recorded burn")).toBe(150_000);
    expect(recordedCents(0, "recorded burn")).toBe(0);
  });

  it("records an amount below zero, which is the point of it", () => {
    // A burn reading copies the price a project held and the figure its hours
    // came to; a hand-edited negative rate burns backwards, and the reading is
    // where that becomes visible.
    expect(recordedCents(-150_000, "recorded burn")).toBe(-150_000);
  });

  it("refuses a fraction of a cent", () => {
    expect(() => recordedCents(1250.5, "recorded burn")).toThrow(/whole cents/);
  });

  it("refuses an amount too large to read back", () => {
    expect(() =>
      recordedCents(Number.MAX_SAFE_INTEGER + 2, "recorded burn"),
    ).toThrow(/whole cents/);
  });

  it("names the field it was asked about", () => {
    expect(() => recordedCents(1.5, "recorded contract value")).toThrow(
      /recorded contract value/,
    );
  });
});

describe("isRecordableCents", () => {
  it("accepts an amount of either sign", () => {
    expect(isRecordableCents(150_000)).toBe(true);
    expect(isRecordableCents(-150_000)).toBe(true);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of [
      0,
      150_000,
      -150_000,
      1250.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 2,
    ]) {
      const guarded = (() => {
        try {
          recordedCents(value, "recorded burn");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isRecordableCents(value)).toBe(guarded);
    }
  });
});

describe("wholeCount", () => {
  it("returns a count it can store", () => {
    expect(wholeCount(19, "logged entries")).toBe(19);
    expect(wholeCount(0, "logged entries")).toBe(0);
  });

  it("refuses a fraction of a thing", () => {
    expect(() => wholeCount(1.5, "logged entries")).toThrow(/whole count/);
  });

  it("refuses a count below zero", () => {
    expect(() => wholeCount(-1, "logged entries")).toThrow(/cannot be negative/);
  });

  it("refuses a count too large to read back", () => {
    expect(() =>
      wholeCount(Number.MAX_SAFE_INTEGER + 2, "logged entries"),
    ).toThrow(/whole count/);
  });

  it("names the field in both refusals", () => {
    expect(() => wholeCount(1.5, "logged entries")).toThrow(/logged entries/);
    expect(() => wholeCount(-1, "logged entries")).toThrow(/logged entries/);
  });
});

describe("isWholeCount", () => {
  it("accepts a count it could store", () => {
    expect(isWholeCount(0)).toBe(true);
    expect(isWholeCount(19)).toBe(true);
  });

  it("agrees with the guard it is the condition of", () => {
    for (const value of [
      0,
      19,
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 2,
    ]) {
      const guarded = (() => {
        try {
          wholeCount(value, "logged entries");
          return true;
        } catch {
          return false;
        }
      })();
      expect(isWholeCount(value)).toBe(guarded);
    }
  });
});

describe("flaggedBand", () => {
  it("accepts the two bands a warning can be given at", () => {
    expect(flaggedBand("over", "band")).toBe("over");
    expect(flaggedBand("watch", "band")).toBe("watch");
  });

  it("refuses a healthy project as a standing warning", () => {
    expect(() => flaggedBand("healthy", "warning band")).toThrow(
      /warning band must be a flagged band/,
    );
  });

  it("refuses a project whose burn could not be read", () => {
    expect(() => flaggedBand("unassessed", "band")).toThrow(/flagged band/);
  });

  it("refuses an engagement that has not started", () => {
    expect(() => flaggedBand("unstarted", "band")).toThrow(/flagged band/);
  });

  it("names the value it refused", () => {
    expect(() => flaggedBand("healthy", "band")).toThrow(/got healthy/);
  });
});
