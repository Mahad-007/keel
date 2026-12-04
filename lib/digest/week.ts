import { hasWeek, previousWeek, weekOf, type Week } from "@/lib/time/week";

/**
 * Which week a digest reports on.
 *
 * Everything else in Phase 4 answers "how is this engagement doing *now*".
 * A digest answers a different question — "what happened" — and a question in
 * the past tense needs a period attached to it or the answer cannot be
 * checked. So the first thing the digest decides is which seven days it is
 * about, and it decides it from the day it is generated on rather than from a
 * range somebody passes in: a weekly digest that could be asked for an
 * arbitrary span is a report, and the report is a different milestone.
 */

/**
 * The week a digest generated on a given day covers: the last complete one.
 *
 * The week *before* the one `today` falls in, not the week in progress. A
 * digest is a summary of a period that is over — "3 projects went over scope"
 * is a claim about seven days that happened, and the same sentence about the
 * week so far would be a different claim every morning until Sunday. A studio
 * that reads a Monday digest wants last week.
 *
 * It follows that the day of the week this is called on does not change the
 * answer within a week: Monday, Thursday and Sunday all report on the same
 * seven days. That is deliberate, and it is what makes a digest reproducible —
 * a run that failed on Monday and was retried on Tuesday produces the same
 * period rather than sliding a day.
 *
 * `today` is passed in rather than read from the clock, like every other
 * figure counted in days in this app. A function that asked `new Date()` could
 * not be tested at a year boundary, and a digest built halfway through a sweep
 * could straddle midnight and report on two different weeks in one message.
 *
 * It throws on a day no week can be built around, which `hasWeek` defines:
 * `weekOf` walks seven days out and this walks seven more back, so a date at
 * the very edge of the calendar would produce a week in a year that cannot be
 * written down. A digest has no reader to fall back for — unlike a URL
 * param, which lands on this week — so the honest answer is to refuse.
 */
export function digestWeek(today: string): Week {
  if (!hasWeek(today)) {
    throw new Error(`no week to digest around: ${today}`);
  }
  return previousWeek(weekOf(today));
}
