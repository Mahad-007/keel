/**
 * What has happened to a project's standing since anybody was last told about
 * it.
 *
 * Day 040 stored what has already been said about each project so the same
 * warning is not repeated every morning. That record is what makes a digest
 * possible at all: without it a weekly summary is the health page with a date
 * on it, and the one thing a reader of a weekly message wants to know — what
 * is *new* — cannot be answered.
 *
 * So a digest entry is not a verdict, it is a movement: the verdict set
 * against what was on record when the week began. Six of them, and they are
 * six different sentences, not six degrees of one.
 */

/**
 * The movements, worst news first.
 *
 * The order is the one a reader would want them read out in, and it is used
 * twice — to rank two entries inside a band, and to count the digest up — so
 * it is stated once here rather than at either call site.
 *
 *   - `raised` — flagged, and nothing has ever been reported about it. The
 *     first anybody hears of this engagement being in trouble, which is the
 *     single most important line a digest can carry.
 *   - `worsened` — flagged, on record, and worse than the record says. The
 *     warning was given and the project has deteriorated since.
 *   - `changed` — flagged, on record, and saying something different without
 *     being worse. Either the comparison that flagged it moved, or the verdict
 *     eased while still being a finding. Both are news; neither is an alarm.
 *   - `standing` — flagged, on record, saying exactly what the record says.
 *     The engagement is in trouble and has been reported. Most of a bad
 *     quarter is this.
 *   - `unreadable` — on record, and this week the figures cannot be read at
 *     all. Not a recovery and not a repeat: a project whose price or rate went
 *     missing, which is worth a line because the warning standing against it
 *     can no longer be checked.
 *   - `recovered` — not flagged, and a warning stood against it. The good
 *     news, and last for that reason: good news at the front of a digest is
 *     how the bad news in it gets skipped.
 *
 * Codes rather than sentences, the same arrangement `ALERT_OUTCOMES` and
 * `CREEP_REASONS` make: the words belong to whatever is reading them, and a
 * code is what a test can assert on without pinning prose.
 */
export const DIGEST_MOVEMENTS = [
  /** Flagged, with nothing ever reported about it. */
  "raised",
  /** Flagged worse than the warning on record. */
  "worsened",
  /** Flagged differently from the warning on record, but no worse. */
  "changed",
  /** Flagged exactly as the warning on record says. */
  "standing",
  /** A warning stands and this week's figures could not be read. */
  "unreadable",
  /** No longer flagged, with a warning standing against it. */
  "recovered",
] as const;

/** What has happened to one project's standing since it was last reported. */
export type DigestMovement = (typeof DIGEST_MOVEMENTS)[number];
