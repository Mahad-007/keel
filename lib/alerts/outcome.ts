/**
 * What today's reading of a project does to the warning standing against it.
 *
 * Every page in Phase 4 so far answers the same question — is this engagement
 * in trouble — and answers it from scratch each time it is opened. That is
 * right for a page: a figure about the present that was cached is a figure
 * that is wrong. It is useless for a warning. A flag that is recomputed every
 * morning says the same thing every morning, and a studio told on Tuesday
 * what it was told on Monday stops reading on Wednesday. The cost of that is
 * the whole wedge: the one project that *is* new goes by in a list of eleven
 * that are not.
 *
 * So a warning needs a memory, and this is the vocabulary of what the memory
 * does with a reading. Seven outcomes, and the first three are warnings while
 * the last four are not:
 *
 *   - `raise` — flagged, and nothing is on record. The first warning.
 *   - `restate` — flagged, and what would be said is not what is on record.
 *     Either it has got worse or it has got worse for a different reason, and
 *     both are news.
 *   - `remind` — flagged, the same as on record, and the record has gone
 *     stale. A warning nobody repeats is a warning nobody remembers.
 *   - `suppress` — flagged, the same as on record, said recently enough. The
 *     outcome this milestone exists for.
 *   - `hold` — on record, and today the figures cannot be read at all. The
 *     warning is neither repeated nor withdrawn, because nothing has been
 *     learned either way.
 *   - `withdraw` — not flagged, and there is a record to take down. The
 *     project recovered, or its thresholds moved, and leaving the row would
 *     suppress the next genuine warning about it.
 *   - `none` — not flagged, nothing on record. The ordinary case, and the one
 *     a healthy studio is made of.
 *
 * Codes rather than sentences, the same arrangement `CREEP_REASONS` makes: the
 * words belong to whatever is reading them, and a code is what a test can
 * assert on without pinning prose.
 */
export const ALERT_OUTCOMES = [
  /** Flagged, with nothing on record. The first warning about it. */
  "raise",
  /** Flagged, and what would be said differs from what is on record. */
  "restate",
  /** Flagged as recorded, but the record is old enough to say again. */
  "remind",
  /** Flagged as recorded, and said recently. Nothing is said today. */
  "suppress",
  /** On record, and the figures cannot be read today. The record stands. */
  "hold",
  /** No longer flagged, so the record on it comes down. */
  "withdraw",
  /** Not flagged and never was. Nothing to say and nothing to store. */
  "none",
] as const;

/** What one reading of one project does to the warning standing against it. */
export type AlertOutcome = (typeof ALERT_OUTCOMES)[number];

/**
 * Whether this outcome puts a warning in front of somebody today.
 *
 * The question the whole milestone turns on, and it is deliberately not "is
 * this project flagged". Five of the seven outcomes belong to a project with a
 * flag or a record behind it and only three of them are warnings — `suppress`
 * is a flag that has already been reported, and `hold` is one nothing could be
 * compared against today. Both are projects to worry about and neither is a
 * thing to say again.
 *
 * Written as "none of the four that say nothing" rather than as a list of the
 * three that do, so an eighth outcome added to the list above is reported by
 * default. That is the right direction to be wrong in: a warning nobody has
 * taught this predicate about should arrive too loudly rather than be folded
 * in with the projects that are fine.
 *
 * `hold` is one of the quiet four, and it is the one that had to be argued.
 * Nothing is being said about a held project today — the figures that would
 * say it cannot be read — so counting it as a warning would put it in the
 * "to report" figure, which a press would then fail to record: the row is
 * stored as it stands, and a count that promised otherwise would read as a
 * press that lost a warning.
 */
export function isWarningOutcome(outcome: AlertOutcome): boolean {
  return (
    outcome !== "suppress" &&
    outcome !== "hold" &&
    outcome !== "withdraw" &&
    outcome !== "none"
  );
}

/**
 * Whether this outcome takes the record on a project down.
 *
 * One outcome, and it is the one that is easiest to leave out. A project that
 * recovers — the client agreed a change order, somebody corrected a week of
 * mis-filed hours, the thresholds moved — stops being flagged, and the row
 * recording the old warning stops being about anything. Leaving it would be
 * worse than tidiness: the next time the project goes over, the reading would
 * match the stale record and be *suppressed*, so a recovery would buy a
 * project permanent silence.
 *
 * `none` does not clear anything, because there is nothing to clear. The two
 * are kept apart rather than folded into "not flagged" so a sweep can report
 * how many projects came off the list, which is the one piece of good news
 * this machinery produces.
 */
export function clearsTheRecord(outcome: AlertOutcome): boolean {
  return outcome === "withdraw";
}

/**
 * Whether this outcome writes a record for the project.
 *
 * Exactly the warnings, and the equality is the rule rather than a
 * coincidence: the record says what was last *said* about a project, not what
 * was last seen. A `suppress` that refreshed the row would push the staleness
 * out by a day every day, and a reminder set fourteen days after the last
 * warning would never arrive for a project somebody opens every morning.
 *
 * Written in terms of `isWarningOutcome` so the two cannot drift apart. If
 * they ever need to differ, the difference should be argued here, in the
 * sentence above, rather than discovered as two lists that no longer agree.
 */
export function recordsTheWarning(outcome: AlertOutcome): boolean {
  return isWarningOutcome(outcome);
}
