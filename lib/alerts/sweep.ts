import type { PortfolioRow } from "@/lib/health/row";

import {
  ALERT_OUTCOMES,
  clearsTheRecord,
  isWarningOutcome,
  recordsTheWarning,
  type AlertOutcome,
} from "./outcome";
import { todaysReading } from "./reading";
import {
  decideAlert,
  DEFAULT_ALERT_RULES,
  type AlertDecision,
  type AlertRules,
} from "./rules";
import type { StandingAlert } from "./standing";

/**
 * One sweep of the whole portfolio: every project's reading set against its
 * record, all as of one day.
 *
 * Pure, and that is the reason it is here rather than in the data layer. The
 * rules are the expensive thing to get wrong — a studio warned about the same
 * eleven projects every morning stops reading, and a studio warned about none
 * of them finds out at the invoice — and they are only testable at the
 * boundaries if the day and the records are arguments rather than a clock and
 * a table.
 */

/**
 * What one project's sweep came to: the project, and the decision about it.
 *
 * The id is carried beside the decision rather than inside it, because a
 * decision is about a reading and a record and not about an identity:
 * `decideAlert` can be tested from five literal fields, and nothing in it has
 * to be trusted to carry an id through four branches without swapping two.
 * This is the one place the two are tied together, and it is one line long.
 */
export type ProjectAlertDecision = {
  /** The project the decision is about. */
  readonly projectId: string;
  /** What this reading does to the warning standing against it. */
  readonly decision: AlertDecision;
};

/**
 * Decide every row of the portfolio against the records standing against them.
 *
 * One decision per row, in the order the rows came in — which is the
 * portfolio's own ranking, worst first, so a caller rendering these beside the
 * table does not have to match them back up by id.
 *
 * Rows are read through `todaysReading` rather than `alertReading`, which is
 * what keeps a row with no verdict from being mistaken for a row with nothing
 * to warn about. A project whose contract value was cleared overnight has not
 * recovered, and a sweep that withdrew its record would silence the next
 * genuine warning about it as well as losing the day it was first flagged.
 *
 * Records are looked up by id and default to nothing, so a project with no
 * record is a first warning rather than a row that falls out of the sweep.
 * Records naming a project that is not in the rows are ignored, and that is
 * the case worth being deliberate about: the rows are the *active* projects,
 * so a record against a project that has since been closed or paused is
 * exactly what this skips. It is left standing rather than withdrawn — a
 * closed engagement is not a recovery, and taking its record down would raise
 * the same warning afresh the day somebody reopened it.
 *
 * `today` and the rules arrive once and are handed to every row, so a sweep
 * cannot judge one project against a fortnight and the next against a week,
 * and cannot date half its decisions to yesterday by straddling midnight.
 */
export function sweepAlerts(
  rows: readonly PortfolioRow[],
  records: ReadonlyMap<string, StandingAlert>,
  today: string,
  rules: AlertRules = DEFAULT_ALERT_RULES,
): ProjectAlertDecision[] {
  return rows.map((row) => ({
    projectId: row.project.id,
    decision: decideAlert(
      todaysReading(row),
      records.get(row.project.id) ?? null,
      today,
      rules,
    ),
  }));
}

/**
 * How many projects each outcome came to.
 *
 * Every outcome is present, even at nought, so a caller reading one does not
 * have to tell an outcome nothing reached from an outcome it has misspelled.
 * The same arrangement `countByBand` and `countProjectsByStatus` make.
 *
 * Built off `ALERT_OUTCOMES`, so a seventh outcome is counted the day it is
 * added rather than the day somebody notices it was left out of a summary.
 */
export function countByOutcome(
  swept: readonly ProjectAlertDecision[],
): Record<AlertOutcome, number> {
  const counts = Object.fromEntries(
    ALERT_OUTCOMES.map((outcome) => [outcome, 0]),
  ) as Record<AlertOutcome, number>;

  for (const one of swept) counts[one.decision.outcome] += 1;
  return counts;
}

/**
 * How many of the swept projects are being warned about today.
 *
 * The figure the whole milestone is judged by, and it is deliberately not "how
 * many are flagged". A studio with eleven flagged projects and nothing new to
 * say about any of them should see nought here, and seeing nought is the
 * feature: it is the difference between a page that is worth opening every
 * morning and one that is not.
 */
export function countWarnings(
  swept: readonly ProjectAlertDecision[],
): number {
  return swept.filter((one) => isWarningOutcome(one.decision.outcome)).length;
}

/**
 * Whether recording this sweep would change anything.
 *
 * The question the button on the health page asks. Three of the seven outcomes
 * write a row and one takes a row down; the other three leave the table
 * exactly as it was, so a sweep made up entirely of those is a press that does
 * nothing and should not be offered as though it did.
 *
 * Built from the two predicates rather than a list of outcomes, so an outcome
 * added later is covered by whichever of them claims it rather than by this
 * being updated separately and disagreeing with what the write actually does.
 */
export function hasAlertsToRecord(
  swept: readonly ProjectAlertDecision[],
): boolean {
  return swept.some(
    ({ decision }) =>
      recordsTheWarning(decision.outcome) || clearsTheRecord(decision.outcome),
  );
}
