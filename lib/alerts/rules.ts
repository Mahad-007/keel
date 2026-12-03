import { calendarDayGap } from "@/lib/dates";

import type { AlertOutcome } from "./outcome";
import { UNREADABLE, type AlertReading, type TodaysReading } from "./reading";
import { sameWarning } from "./severity";
import type { StandingAlert } from "./standing";

/**
 * The rules that decide whether a flagged project is warned about today.
 *
 * Two of them, and they pull in opposite directions on purpose.
 *
 * The first is the milestone: a warning already given is not given again. It
 * is the rule that makes the other pages worth reading — a list in which
 * everything is urgent every morning is a list nobody opens on the third day,
 * and the project that genuinely changed overnight is the one that gets lost
 * in it.
 *
 * The second is the correction to the first. A warning suppressed for ever is
 * a warning that was given once, months ago, about an engagement that is still
 * bleeding — and silence reads as "resolved" to anybody who was not looking
 * that day. So a standing flag is repeated after a fortnight, which is long
 * enough that it is not noise and short enough that it arrives inside the
 * month somebody could still do something about.
 */

/**
 * How long a warning stays said before it is said again: a fortnight.
 *
 * Fourteen days rather than seven or thirty, and the choice is about the shape
 * of the work rather than about alerting. A studio quotes and invoices
 * monthly, so a flag repeated every month would arrive at most once inside the
 * window it could be acted on; one repeated weekly would land beside the
 * weekly digest Day 041 builds and make every digest look identical. A
 * fortnight falls between, and it is two reporting cycles' notice before a
 * month closes.
 *
 * Whole days, counted as calendar days rather than as elapsed hours, because a
 * warning belongs to a day. Day 038 is the pattern for making a figure like
 * this configurable per client and per project; this one is not, yet, and
 * saying so here is better than implying the number was arrived at by anybody
 * other than whoever wrote it down.
 */
export const REMIND_AFTER_DAYS = 14;

/**
 * The settings the rules are applied at.
 *
 * One field, which looks like a type that did not need writing. It is here for
 * the reason `CreepThresholds` is: a rule applied at a figure has to be
 * explainable at that figure, and a decision that read the constant directly
 * could not be tested at anything else. Every test below sets a shorter
 * fortnight, and that is the point — the rule and the number it is applied at
 * are two separate things, and the second is the one that will acquire a form
 * when Day 038's chain is extended to cover it.
 */
export type AlertRules = {
  /** How many days a warning stays said before it is repeated. */
  readonly remindAfterDays: number;
};

/**
 * The rules nothing has configured: the fortnight above.
 *
 * Frozen, like `DEFAULT_CREEP_THRESHOLDS`, because it is handed to every
 * project in a sweep and one that could be written to would let a single
 * caller change the rules for the whole studio.
 */
export const DEFAULT_ALERT_RULES: AlertRules = Object.freeze({
  remindAfterDays: REMIND_AFTER_DAYS,
});

/**
 * How many days ago the standing warning was given, or nothing if there is no
 * standing warning.
 *
 * `calendarDayGap` and not a subtraction of timestamps, so the answer is whole
 * days between two dates and a warning given at six in the evening is a day
 * old the following morning rather than eighteen hours old.
 *
 * Negative when the record is dated after today. That is not a case to swallow
 * — it means a clock went backwards or a record was written for a day that has
 * not happened — and the figure says so rather than clamping to nought, which
 * would read as "warned today" about a warning from next week. The rule below
 * refuses to remind on it either way.
 *
 * It throws if either date is not a calendar date, because `calendarDayGap`
 * does. A record whose day cannot be read is a record the rules cannot reason
 * about at all, and quietly treating it as fresh would suppress a project for
 * ever.
 */
export function daysSinceWarning(
  record: StandingAlert | null,
  today: string,
): number | null {
  if (record === null) return null;
  return calendarDayGap(record.lastWarnedOn, today);
}

/**
 * Whether a warning this old is due to be given again.
 *
 * The one rule with a figure in it. `>=` rather than `>`, so a fortnight-old
 * warning is repeated on the fourteenth day rather than the fifteenth: the
 * setting reads as "say it again after a fortnight", and off-by-one here would
 * be a reminder that arrives a day later than the number anybody configured.
 *
 * An age of null is not due. There is no record, so there is nothing to
 * repeat — the project is being warned about for the first time, which is a
 * `raise` and not a reminder.
 *
 * A non-positive interval switches reminders off rather than firing one every
 * day. Nought would mean an age of nought days is already due, which is a
 * warning repeated at every reading — exactly the behaviour this milestone
 * exists to stop, reachable by a single mistyped setting. There is no form for
 * it yet, and refusing the value here is what makes it safe for there to be
 * one later.
 *
 * A negative age is not due either, for the same reason it is reported as
 * negative rather than clamped: a record dated after today is a clock problem,
 * and reminding on it would repeat a warning the moment it was given.
 */
export function reminderDue(
  daysSince: number | null,
  rules: AlertRules,
): boolean {
  if (daysSince === null) return false;
  if (rules.remindAfterDays < 1) return false;
  return daysSince >= rules.remindAfterDays;
}

/**
 * What one reading of one project came to, with the working shown.
 *
 * The outcome is the answer, and the other three fields are why — the same
 * arrangement `CreepAssessment` makes, and for the same reason. A sentence
 * about why a project is not being warned about today has to be written from
 * the reading and the record the decision used, not from a second look at
 * either: "already reported on 25 November" under a row whose record was
 * actually written yesterday is the kind of wrong a reader cannot see and
 * cannot correct.
 *
 * `reading` is null when there was no warning to give — either because the
 * project is not flagged or because today's figures could not be read at all —
 * and `record` is null exactly when nothing is on file. The outcome is a
 * function of which of the two are present and how they compare, so every one
 * of the combinations is reachable and each has its own answer.
 *
 * `daysSince` is carried rather than recomputed because it is the figure the
 * reminder rule turned on, and it is the one number a reader of the sentence
 * wants: "warned 23 days ago" is actionable and "warned a while back" is not.
 */
export type AlertDecision = {
  /** What this reading does to the record. */
  readonly outcome: AlertOutcome;
  /** What would be warned today, or null if there was no warning to give. */
  readonly reading: AlertReading | null;
  /** What was on record when the decision was made, or null if nothing. */
  readonly record: StandingAlert | null;
  /** How many days since the standing warning, or null without a record. */
  readonly daysSince: number | null;
};

/**
 * The decision: today's reading, the record standing against the project, and
 * what the pair of them comes to.
 *
 * Five branches, in the order a reader would ask them:
 *
 *   1. **Unreadable.** Today's figures say nothing either way, so a record
 *      stands as it is and the absence of one stays an absence. Asked first,
 *      because it is the branch that looks like every other and is none of
 *      them: an unreadable project is not a recovery, not a repeat and not a
 *      change, and the only safe thing to do about it is nothing.
 *   2. **Not flagged.** Either there is a record to take down or there never
 *      was one. Asked before the comparisons, because a project that has
 *      recovered needs its record cleared whatever is in it, and comparing a
 *      reading that does not exist against one that does is how a recovery
 *      comes to be suppressed.
 *   3. **Flagged, nothing on record.** The first warning.
 *   4. **Flagged, and it does not match the record.** Restated, whichever way
 *      it moved. `sameWarning` owns what counts as a match; this does not
 *      second-guess it.
 *   5. **Flagged, matching the record.** The milestone's own case: silence,
 *      unless the record has gone stale, in which case it is said again.
 *
 * Total over the five, so there is no reading this function has no answer for.
 * A sweep across a studio cannot afford a sixth case that falls through to
 * `none`: that would be a flagged project stored as unflagged, and the next
 * genuine warning about it suppressed against a record nobody wrote.
 *
 * `today` is passed in rather than read from the clock. Every rule here is
 * counted in days, and a function that asked `new Date()` could not be tested
 * at the boundary that matters — nor could a sweep guarantee that the hundred
 * projects it decided were all decided as of the same day, which is the one
 * thing a daily sweep has to be able to say.
 */
export function decideAlert(
  reading: TodaysReading,
  record: StandingAlert | null,
  today: string,
  rules: AlertRules = DEFAULT_ALERT_RULES,
): AlertDecision {
  const daysSince = daysSinceWarning(record, today);
  /*
    The warning is carried on the decision only where there was one to give.
    An unreadable reading is not a warning with a missing band — it is the
    absence of a reading — and a decision that carried the sentinel through
    would be one every reader of a cell had to know about.
  */
  const decided = (
    outcome: AlertOutcome,
    warning: AlertReading | null = null,
  ): AlertDecision => ({ outcome, reading: warning, record, daysSince });

  if (reading === UNREADABLE) {
    return decided(record === null ? "none" : "hold");
  }
  if (reading === null) return decided(record === null ? "none" : "withdraw");
  if (record === null) return decided("raise", reading);
  if (!sameWarning(reading, record)) return decided("restate", reading);
  return decided(
    reminderDue(daysSince, rules) ? "remind" : "suppress",
    reading,
  );
}
