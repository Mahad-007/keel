import type { PortfolioRow } from "@/lib/health/row";

import { alertReading } from "./reading";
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
      alertReading(row),
      records.get(row.project.id) ?? null,
      today,
      rules,
    ),
  }));
}
