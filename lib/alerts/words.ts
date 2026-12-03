import { formatDate } from "@/lib/dates";
import { NO_FIGURE } from "@/lib/health/words";

import { isWarningOutcome, type AlertOutcome } from "./outcome";
import type { AlertDecision } from "./rules";
import { isWorseWarning } from "./severity";
import {
  countByOutcome,
  countWarnings,
  hasAlertsToRecord,
  type ProjectAlertDecision,
} from "./sweep";

/**
 * The words a reader sees for what a sweep decided, and the sentences under
 * them.
 *
 * Separate from the rules for the reason `lib/health/words.ts` is separate
 * from the classifier: a cell that decided its own words from a record would
 * be a second set of rules, and it would be the one a reader believed. Every
 * string a component renders about an alert comes from here, already decided.
 */

/**
 * What each outcome is called in the alert column.
 *
 * Written from the reader's side of it rather than the machine's. The rules
 * call an outcome `raise` because something is being raised; a reader looking
 * down a column wants to know whether this row is new, which is the same fact
 * read from the other end. `suppress` is the clearest case of the two voices:
 * nothing is being suppressed as far as anybody looking at the page is
 * concerned — the project has already been reported, and that is what the cell
 * says.
 *
 * "Held" is the odd one, and it is deliberately not "Reported". A held project
 * is on record and its figures cannot be read today, so nothing has been
 * learned: the warning is neither repeated nor taken down. Calling it
 * "Reported" would claim the record matches a reading nobody could take, and
 * the sentence under it is where the difference is explained.
 *
 * `none` is the dash the figure columns use, not a word. A project that has
 * never been flagged has nothing in this column, and "Not flagged" on nine
 * rows out of eleven would be nine lines of text saying that the table is
 * fine — which the verdict column has already said.
 *
 * A record over every outcome, so an eighth added to the rules is a compile
 * error here rather than a blank cell on a page.
 */
export const ALERT_OUTCOME_LABELS: Record<AlertOutcome, string> = {
  raise: "New",
  restate: "Changed",
  remind: "Due again",
  suppress: "Reported",
  hold: "Held",
  withdraw: "Recovered",
  none: NO_FIGURE,
};

/**
 * What this outcome is called, as a cell.
 *
 * A function over the record rather than the record itself at the call site,
 * so a component asks one thing for one row — and so the dash for `none`
 * arrives the same way every other label does rather than as a branch beside
 * the table.
 */
export function alertOutcomeLabel(outcome: AlertOutcome): string {
  return ALERT_OUTCOME_LABELS[outcome];
}

/**
 * When something happened, given how many days ago it was.
 *
 * "2 days ago" is the useful form and the one a reader can act on, but it
 * reads badly at both ends: "0 days ago" is nobody's phrasing for this
 * morning, and "1 days ago" is a typo. So the first two days are words and
 * the rest is a count.
 *
 * A day in the future gets the date instead. That is a record dated ahead of
 * today, which means a clock went backwards or a row was written for a day
 * that has not happened, and "-3 days ago" would be a bug shown to a reader as
 * if it were a measurement. The date is the honest answer: it says what is in
 * the column and lets whoever sees it work out that something is wrong.
 */
export function daysAgoPhrase(days: number, on: string): string {
  if (days < 0) return `on ${formatDate(on)}`;
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

/**
 * What a first warning says: that there is nothing behind it.
 *
 * Worth a sentence rather than leaving the label to speak, because "New" has
 * two readings on a page like this one — a new project and a new warning —
 * and only the second is what the column means.
 */
export const FIRST_WARNING_CLAUSE =
  "Not flagged before, so this is the first warning about it.";

/**
 * Why a sentence about a record has no record behind it.
 *
 * Unreachable from `decideAlert`: five of the seven outcomes are only reached
 * with a record in hand, and the two that are not have their own clauses. It
 * is here so this file is total and the column is never blank under a label —
 * a cell reading "Reported" with nothing under it would be the coloured dot
 * this page was built to replace.
 */
export const NO_RECORD_CLAUSE =
  "Nothing is on record about this warning, which should not be possible.";

/**
 * The sentence under the label: what has already been said about this project,
 * and why today is or is not another occasion to say it.
 *
 * One clause per outcome, and every one of them carries a day or a count,
 * because that is the question the label raises and cannot answer. "Reported"
 * is only useful alongside when: a project reported yesterday needs nothing,
 * and one reported in September and quiet since is a project somebody should
 * look at whether the rules repeat it or not.
 *
 * Null for `none`, so the cell renders a dash and nothing under it. Nine rows
 * out of eleven are that case on a good day, and a line of text on each
 * saying the table is fine would bury the two that are not.
 *
 * The clause for a held record is the one that has to say why nothing
 * happened, because the label cannot: "Held" beside a row whose verdict column
 * reads as a missing field is only comprehensible alongside the fact that the
 * warning was given before and has not been taken down. The verdict column
 * names the field; this names the record.
 */
export function alertSentence(decision: AlertDecision): string | null {
  const { outcome, record, daysSince } = decision;
  if (outcome === "none") return null;
  if (outcome === "raise") return FIRST_WARNING_CLAUSE;
  if (record === null || daysSince === null) return NO_RECORD_CLAUSE;

  const when = daysAgoPhrase(daysSince, record.lastWarnedOn);
  const since = formatDate(record.firstWarnedOn);

  if (outcome === "withdraw") {
    return `Flagged since ${since} and no longer, so the record comes down.`;
  }
  if (outcome === "hold") {
    return `Flagged since ${since} and last reported ${when}, so the record stands until the figures can be read again.`;
  }
  if (outcome === "remind") {
    return `Last reported ${when} and still flagged, so it is due again.`;
  }
  if (outcome === "restate") {
    return decision.reading !== null && isWorseWarning(decision.reading, record)
      ? `Worse than the warning on record, given ${when}.`
      : `No longer what the warning on record said, given ${when}.`;
  }
  return record.warnedCount === 1
    ? `Already reported ${when}.`
    : `Reported ${record.warnedCount} times, most recently ${when}.`;
}

/**
 * One alert cell, as a component reads it.
 *
 * Four fields, three of them strings already decided and one the single thing
 * a component is allowed to branch on. The same arrangement `PortfolioReading`
 * makes, and for the same reason: a cell that worked out from a record whether
 * this row was news would be a second set of rules, and it would be the one a
 * reader believed.
 *
 * `warning` rather than the outcome for the branch, because what a component
 * does with it is set the weight — a row with something new to say has to be
 * findable from across the table — and that is a two-way distinction over
 * seven outcomes. The outcome is carried too, for a key and for anything that needs
 * to tell `withdraw` from `none` without re-deriving it.
 */
export type AlertCell = {
  /** What this reading did, or would do, to the record. */
  readonly outcome: AlertOutcome;
  /** The label for the column, or a dash. */
  readonly label: string;
  /** What has already been said and when, or nothing. */
  readonly sentence: string | null;
  /** Whether this row is something new to say. Tone only. */
  readonly warning: boolean;
};

/**
 * One decision, read.
 *
 * The call a component makes, so every string in a cell came from one decision
 * about one project. The pieces stay exported because each is worth testing on
 * its own, but nothing rendering a row should ask for them one at a time — the
 * label, the sentence under it and the weight they are set in are all about
 * the same reading.
 */
export function alertCell(decision: AlertDecision): AlertCell {
  return {
    outcome: decision.outcome,
    label: alertOutcomeLabel(decision.outcome),
    sentence: alertSentence(decision),
    warning: isWarningOutcome(decision.outcome),
  };
}

/**
 * What a studio with nothing flagged has to report.
 *
 * Named rather than written where it is used, because it is the sentence a
 * good day produces and it is the one worth reading twice. A page whose
 * flagged count is nought should say so in words: a blank space where a
 * summary goes is indistinguishable from a summary that failed to render, and
 * this is the line somebody wants to see every morning.
 */
export const NOTHING_TO_REPORT = "Nothing flagged, so there is nothing to report.";

/**
 * What this sweep comes to, in one line: how much is new, how much has already
 * been said, and how much has come off the list.
 *
 * Four clauses, each left out when it is nought, which is what makes the line
 * worth reading. "1 warning to report, 7 already reported" is a morning with
 * one thing to do in it; "8 already reported" is a morning with none, and the
 * difference between those two is the entire point of storing anything.
 *
 * The warnings come first because they are the only part that asks anything of
 * the reader. The recoveries come last because they are good news, and good
 * news at the front of a sentence is how the bad news in it gets skipped.
 *
 * The held records are a clause of their own rather than counted with the ones
 * already reported, so each clause still answers to a label in the column: a
 * reader who wants to know which row the figure is about can find it. Folding
 * them in would also overstate what the page knows — a held record is a
 * warning nothing was compared against today, and counting it as reported
 * would say the reading agreed with it.
 *
 * `suppress`, `hold` and `withdraw` are counted from the sweep rather than
 * from the table, so the figures describe what this reading found rather than what the
 * table happens to hold — a record against a paused project is in the table
 * and is not in the sweep, and reporting it here would be a count a reader
 * could not reconcile with the rows in front of them.
 */
export function describeAlerts(
  swept: readonly ProjectAlertDecision[],
): string {
  const counts = countByOutcome(swept);
  const warnings = countWarnings(swept);
  const clauses: string[] = [];

  if (warnings > 0) {
    clauses.push(
      warnings === 1 ? "1 warning to report" : `${warnings} warnings to report`,
    );
  }
  if (counts.suppress > 0) {
    clauses.push(`${counts.suppress} already reported`);
  }
  if (counts.hold > 0) {
    clauses.push(
      counts.hold === 1 ? "1 record held" : `${counts.hold} records held`,
    );
  }
  if (counts.withdraw > 0) {
    clauses.push(
      counts.withdraw === 1 ? "1 recovered" : `${counts.withdraw} recovered`,
    );
  }

  return clauses.length === 0 ? NOTHING_TO_REPORT : `${clauses.join(", ")}.`;
}

/**
 * The cell for a row no decision was reached about.
 *
 * `sweepAlerts` returns one decision per row it was given, so a table built
 * from the same rows has a cell for every one of them. This is the fallback
 * for the case the types cannot rule out — a lookup by id that misses — and it
 * is deliberately the quiet one: a dash with nothing under it says "nothing to
 * report about this row", which is what a missing decision amounts to.
 *
 * The alternative would be to render the warning cell, which errs the wrong
 * way: a row that looked like news because its decision went astray is a row
 * somebody acts on for no reason, and the verdict column beside it is still
 * saying what the project is.
 *
 * Frozen, because every row that misses is handed the same object.
 */
export const NO_ALERT_CELL: AlertCell = Object.freeze({
  outcome: "none",
  label: ALERT_OUTCOME_LABELS.none,
  sentence: null,
  warning: false,
});

/**
 * The cells for a sweep, indexed by the project each is about.
 *
 * The shape a table wants, because a row is rendered by id and not by
 * position: the decisions come back in the portfolio's order, but a component
 * that relied on that would be one `slice` away from printing one project's
 * alert against another's name — and both would look plausible.
 */
export function alertCellsByProject(
  swept: readonly ProjectAlertDecision[],
): Map<string, AlertCell> {
  return new Map(
    swept.map(({ projectId, decision }) => [projectId, alertCell(decision)]),
  );
}

/**
 * What a press stores when something above is flagged anew.
 *
 * Says what the record buys, not what it is: a reader meeting this column for
 * the first time can see that a row says "Reported" and cannot see what
 * reported it or what reporting bought them.
 */
export const RECORDING_STORES_FLAGS =
  "Recording stores what is flagged today, so the same warnings are not reported again tomorrow.";

/**
 * What a press does when the only thing to write is a record coming down.
 *
 * Its own sentence rather than the one above, because that one would be false
 * here: nothing is flagged anew, so a press that claimed to store today's
 * flags would be describing a write it is not about to make. What it does
 * instead is good news and worth saying plainly — a project came off the list.
 */
export const RECORDING_CLEARS =
  "Nothing above is flagged anew. Recording takes down the records on the projects that have recovered.";

/**
 * What a press would do when the table is already accounted for.
 *
 * The ordinary second press of a morning. It says the table is accounted for
 * rather than that the button is broken, which is what a reader concludes from
 * a control that reports nothing.
 */
export const NOTHING_NEW_TO_STORE =
  "Everything flagged above is already on record, so there is nothing new to store.";

/**
 * What pressing the button would do, in one sentence.
 *
 * The sentence the taste of this app asks for in place of a disabled control:
 * a reader should be told what a press will do rather than find out, and the
 * two cases are genuinely different pieces of information. One says a record
 * is about to be made; the other says the table is already accounted for,
 * which is why nothing on it is in bold.
 *
 * It also says *why* the records exist, which nothing else on the page does.
 * A reader meeting the alert column for the first time can see that a row says
 * "Reported" and cannot see what reported it or what reporting bought them;
 * this is the line that explains the column it sits under.
 *
 * Three cases rather than two, because "there is something to record" covers a
 * warning to store and a record to take down, and a press that only does the
 * second is not storing anything: a sweep whose one change is a recovery would
 * otherwise promise to keep today's flags from being reported again tomorrow
 * when there are no flags today.
 */
export function describeRecording(
  swept: readonly ProjectAlertDecision[],
): string {
  if (!hasAlertsToRecord(swept)) return NOTHING_NEW_TO_STORE;
  return countWarnings(swept) > 0 ? RECORDING_STORES_FLAGS : RECORDING_CLEARS;
}
