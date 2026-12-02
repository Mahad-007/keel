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
 * does with a reading. Six outcomes, and the first three are warnings while
 * the last three are not:
 *
 *   - `raise` — flagged, and nothing is on record. The first warning.
 *   - `restate` — flagged, and what would be said is not what is on record.
 *     Either it has got worse or it has got worse for a different reason, and
 *     both are news.
 *   - `remind` — flagged, the same as on record, and the record has gone
 *     stale. A warning nobody repeats is a warning nobody remembers.
 *   - `suppress` — flagged, the same as on record, said recently enough. The
 *     outcome this milestone exists for.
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
 * this project flagged". Four of the six outcomes belong to a flagged project
 * and only three of them are warnings — `suppress` is a flag that has already
 * been reported, which is a project to worry about and not a thing to say
 * again.
 *
 * Written as "none of the three that say nothing" rather than as a list of the
 * three that do, so a seventh outcome added to the list above is reported by
 * default. That is the right direction to be wrong in: a warning nobody has
 * taught this predicate about should arrive too loudly rather than be folded
 * in with the projects that are fine.
 */
export function isWarningOutcome(outcome: AlertOutcome): boolean {
  return outcome !== "suppress" && outcome !== "withdraw" && outcome !== "none";
}
