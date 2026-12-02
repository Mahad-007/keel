import { NO_FIGURE } from "@/lib/health/words";

import type { AlertOutcome } from "./outcome";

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
 * `none` is the dash the figure columns use, not a word. A project that has
 * never been flagged has nothing in this column, and "Not flagged" on nine
 * rows out of eleven would be nine lines of text saying that the table is
 * fine — which the verdict column has already said.
 *
 * A record over every outcome, so a seventh added to the rules is a compile
 * error here rather than a blank cell on a page.
 */
export const ALERT_OUTCOME_LABELS: Record<AlertOutcome, string> = {
  raise: "New",
  restate: "Changed",
  remind: "Due again",
  suppress: "Reported",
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
