import { isCalendarDate } from "@/lib/dates";
import { isFlaggedBand, type RiskBand } from "@/lib/health/band";

/**
 * The validators the data layer applies on the way into a column. They throw
 * rather than returning a result: by the time a value reaches `lib/data/`, a
 * form has already checked it and turned mistakes into messages, so anything
 * wrong here is a programming error and should be loud.
 *
 * `lib/forms/` is the other half of this — same rules, but phrased for a
 * person and collected into field errors instead of thrown.
 */

/**
 * Whether a value would satisfy `requiredText`, as an answer rather than an
 * exception.
 *
 * The guards here throw because a bad value reaching them is a bug. That is
 * the wrong shape for code asking *before* the write whether a stored row
 * could be written again — copying a project's scope list, say, where a row
 * somebody hand-edited is a situation to report rather than a bug to crash
 * on. The predicate is the condition the guard throws on, so the two cannot
 * drift: a caller that checks this and then writes cannot be refused by the
 * column it just asked about.
 */
export function isPresentText(value: string): boolean {
  return value.trim() !== "";
}

/**
 * A column that must hold something. Trims first, so a value of only spaces
 * counts as absent rather than being stored as whitespace.
 */
export function requiredText(value: string, field: string): string {
  if (!isPresentText(value)) throw new Error(`${field} is required`);
  return value.trim();
}

/**
 * A nullable column. Absent, null, and blank all collapse to NULL, so that
 * "no value" has exactly one representation in the database and a query for it
 * does not have to test for `''` as well.
 */
export function optionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * A money column: whole cents, never negative. Fractional cents mean a float
 * got into a currency value somewhere upstream, which is worth stopping at the
 * column rather than discovering in an invoice total.
 *
 * "Whole" means safely whole: past 2^53 an integer is no longer exact, and such
 * a value is written to SQLite before the driver fails decoding it back, leaving
 * a row that every later read of the table throws on. The guard is the only
 * place that can catch it, so it catches the whole range and not just fractions.
 */
export function wholeCents(value: number, field: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${field} must be whole cents, got ${value}`);
  }
  if (value < 0) {
    throw new Error(`${field} cannot be negative, got ${value}`);
  }
  return value;
}

/**
 * Whether a value would satisfy `wholeCents`, as an answer rather than an
 * exception — the same arrangement as `isPresentText` and `isWholeMinutes`,
 * and for the same kind of caller: code asking, before it writes, whether a
 * stored amount can be written again.
 *
 * Both halves of the guard in one predicate, because nothing asking the
 * question cares which half a stored amount failed. A contract value of minus
 * one and one of 1.5 cents are equally unwritable, and either way the fix is
 * the same — open the project and correct the amount.
 */
export function isWholeCents(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Whether a nullable money column's value would satisfy `optionalCents`.
 *
 * Absent passes, because absent is a meaning rather than a missing value: a
 * project with no rate override bills at its client's rate, and a copy of it
 * should too.
 *
 * `undefined` is accepted alongside `null` for the single reason this pair
 * exists: the predicate has to take what the guard takes and answer what the
 * guard decides. `optionalCents` treats the two the same, so a predicate that
 * refused one of them would be a second opinion about the column rather than
 * a reading of it — which is the drift the pair is meant to make impossible.
 */
export function isOptionalWholeCents(
  value: number | null | undefined,
): boolean {
  return value === undefined || value === null || isWholeCents(value);
}

/**
 * A nullable money column, for an amount that has a meaning when absent —
 * a project's rate override, where NULL is "use the client's default" and 0 is
 * the deliberate choice to bill nothing. The two are not the same, so a blank
 * override must not collapse to zero the way blank text collapses to NULL.
 */
export function optionalCents(
  value: number | null | undefined,
  field: string,
): number | null {
  if (value === undefined || value === null) return null;
  return wholeCents(value, field);
}

/**
 * A duration column: whole minutes, never negative. Minutes are the repo's
 * unit of time everywhere, so a fractional value means somebody divided hours
 * somewhere upstream and the remainder is about to be rounded away silently.
 *
 * Safely whole for the same reason as `wholeCents`: past 2^53 the integer is
 * no longer exact, and SQLite accepts the write before the driver fails
 * decoding it back, leaving a row that poisons every later read of the table.
 */
export function wholeMinutes(value: number, field: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${field} must be whole minutes, got ${value}`);
  }
  if (value < 0) {
    throw new Error(`${field} cannot be negative, got ${value}`);
  }
  return value;
}

/**
 * Whether a value would satisfy `wholeMinutes`, as an answer rather than an
 * exception — the same arrangement as `isPresentText`, and for the same
 * caller.
 *
 * Both halves of the guard in one predicate, because nothing asking the
 * question cares which half a bad row failed: a duration that is fractional
 * and one that is negative are equally unwritable, and the sentence shown for
 * either names the row rather than the rule.
 */
export function isWholeMinutes(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * A duration column that records what another column held, rather than
 * accepting a new one.
 *
 * `wholeMinutes` refuses a negative, because nothing in the app should ever
 * write one. A scope snapshot is the exception that proves the rule: it copies
 * a deliverable's estimate as it stood, and a row somebody hand-edited to
 * minus two hours is exactly the row a reader needs the snapshot to have
 * recorded. Refusing it would make the one project with a bad line the one
 * project that cannot be compared.
 *
 * The safe-integer half of the guard stays, and for the reason it exists:
 * past 2^53 SQLite accepts the write and the driver then fails decoding it
 * back, leaving a row that poisons every later read of the table. A record of
 * an unreadable number is not worth a table nobody can read.
 */
export function recordedMinutes(value: number, field: string): number {
  // Through the predicate rather than a second `isSafeInteger` written here.
  // The pair exists so the two cannot drift, which two spellings of one rule
  // would undo — and the predicate is declared below because a caller asks it
  // before the write, where this throws during one.
  if (!isRecordableMinutes(value)) {
    throw new Error(`${field} must be whole minutes, got ${value}`);
  }
  return value;
}

/**
 * Whether a duration could be recorded by `recordedMinutes`, as an answer
 * rather than an exception — the same arrangement as `isWholeMinutes`, and
 * for the same kind of caller: code asking, before it writes, whether a stored
 * value can be written again.
 */
export function isRecordableMinutes(value: number): boolean {
  return Number.isSafeInteger(value);
}

/**
 * A column that holds a day rather than a moment: `2026-10-16`, with no time
 * of day on it.
 *
 * Trims first, like `requiredText`, so a date with a stray space around it
 * stores as the date. A timestamp is refused rather than truncated to its
 * first ten characters: the stored string is UTC, so truncating one written at
 * 23:00 would file the work under a day its author did not work it, and the
 * caller is the only thing that knows which day they meant.
 */
export function calendarDate(value: string, field: string): string {
  const trimmed = value.trim();
  if (!isCalendarDate(trimmed)) {
    throw new Error(`${field} must be a calendar date, got ${value}`);
  }
  return trimmed;
}

/**
 * A duration column that records work done rather than work estimated: whole
 * minutes, never negative, and never zero.
 *
 * `wholeMinutes` allows zero because an estimate of zero is an honest
 * statement that nobody has sized the thing yet, which the scope summaries
 * flag. A stretch of work of zero minutes is not the same kind of value: it
 * records nothing that happened, totals as nothing, and is a row every later
 * reading of the table has to skip. Refused at the column, so no rollup has to
 * decide what it meant.
 */
export function positiveMinutes(value: number, field: string): number {
  const minutes = wholeMinutes(value, field);
  if (minutes === 0) throw new Error(`${field} cannot be zero`);
  return minutes;
}

/**
 * A money column that records what another column held, or what was reported
 * from it, rather than accepting a new amount.
 *
 * The counterpart of `recordedMinutes`, and it exists for the same table-shaped
 * reason. `wholeCents` refuses a negative because no form in the app can write
 * one, which is right for a contract value somebody is typing and wrong for a
 * reading of one: a burn snapshot records what a project was agreed for and
 * what its hours came to on a given day, and a project hand-edited to minus
 * ten thousand is exactly the row whose history a reader needs to see. The
 * refusal would make the one project with a bad column the one project with no
 * burn-down.
 *
 * It is also the honest guard for a *derived* amount. A negative rate — again,
 * only a hand-edited row — burns backwards, and `burnedCents` carries the sign
 * through deliberately so the inversion is visible rather than clamped away.
 * A column that refused the figure would turn a visible symptom into a failed
 * write somewhere else entirely.
 *
 * The safe-integer half of the guard stays, and for the reason it always
 * does: past 2^53 SQLite takes the write and the driver then fails decoding it
 * back, leaving a row that poisons every later read of the table. A record of
 * an unreadable amount is not worth a table nobody can read.
 */
export function recordedCents(value: number, field: string): number {
  // Through the predicate, like `recordedMinutes`: the pair exists so that the
  // rule is written once, and a caller asks the question before the write
  // where this answers it during one.
  if (!isRecordableCents(value)) {
    throw new Error(`${field} must be whole cents, got ${value}`);
  }
  return value;
}

/**
 * Whether an amount could be recorded by `recordedCents`, as an answer rather
 * than an exception — the arrangement `isRecordableMinutes` makes, for the
 * same kind of caller: code deciding, before it writes a reading, whether the
 * figures it has read can be written down at all.
 */
export function isRecordableCents(value: number): boolean {
  return Number.isSafeInteger(value);
}

/**
 * A column holding a count of things: whole, never negative.
 *
 * The same arithmetic as `wholeMinutes` and a different meaning, which is why
 * it is named rather than borrowed. A count is not a duration: minus one
 * minute is a hand-edited estimate somebody has to repair, and minus one entry
 * is not a quantity at all. More to the point, the message matters — "logged
 * entries must be a whole count" sends a reader to the figure, where "must be
 * whole minutes" sends them to a time entry that is perfectly fine.
 *
 * Safely whole, like every other number guard here: past 2^53 SQLite takes
 * the write and the driver fails decoding it back, poisoning every later read
 * of the table.
 */
export function wholeCount(value: number, field: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${field} must be a whole count, got ${value}`);
  }
  if (value < 0) {
    throw new Error(`${field} cannot be negative, got ${value}`);
  }
  return value;
}

/**
 * Whether a value would satisfy `wholeCount`, as an answer rather than an
 * exception — the arrangement every guard in this file is paired with, for the
 * same kind of caller: code deciding, before it writes, whether the figures it
 * is holding can be written at all.
 *
 * Both halves in one predicate, because nothing asking cares which it failed:
 * minus one entry and one and a half entries are equally unwritable, and the
 * answer either way is that the reading cannot be stored.
 */
export function isWholeCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * A column that holds a risk band a warning could have been given at: one of
 * the two the classifier reaches by flagging something.
 *
 * `RiskBand` has five values and only two of them are findings. The other
 * three — healthy, unassessed, unstarted — are perfectly good answers to "how
 * is this project doing" and no answer at all to "what was this project warned
 * about", which is the question the column holds. Storing one would be a
 * standing warning that suppresses nothing, counts as a flag everywhere flags
 * are counted, and has to be reasoned about by every later reader of the row.
 *
 * `isFlaggedBand` is the portfolio's own rule for the distinction rather than
 * a list of the two repeated here, so the rows this column accepts are exactly
 * the rows that page prints in bold.
 */
export function flaggedBand(value: RiskBand, field: string): RiskBand {
  if (!isFlaggedBand(value)) {
    throw new Error(`${field} must be a flagged band, got ${value}`);
  }
  return value;
}
