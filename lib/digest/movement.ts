import { UNREADABLE, type TodaysReading } from "@/lib/alerts/reading";
import { isWorseWarning, sameWarning } from "@/lib/alerts/severity";
import type { StandingAlert } from "@/lib/alerts/standing";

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

/**
 * How far down the digest a movement sits: nought for the worst news.
 *
 * An index into `DIGEST_MOVEMENTS` rather than a number written out per
 * movement, so the list above is the single statement of the order and this
 * cannot disagree with it. The same arrangement `riskBandRank` makes, and for
 * the same reason: a comparison sorts on the difference, so the figures only
 * have to be in the right order and not mean anything on their own.
 *
 * Every movement is in the list, so the index is never -1 — which would sort
 * an unknown movement above `raised` and put the one entry nobody could
 * explain at the top of the message.
 */
export function digestMovementRank(movement: DigestMovement): number {
  return DIGEST_MOVEMENTS.indexOf(movement);
}

/**
 * Whether this movement is a project to worry about rather than one that has
 * stopped being one.
 *
 * The figure the digest's headline turns on: "4 projects at risk" is a count
 * of findings, and a recovery in it would be a studio told that a project it
 * fixed is still a problem. Every other movement is a finding — including
 * `standing`, which is the dullest line in a digest and still an engagement
 * burning past what it was sold for, and including `unreadable`, where the
 * warning stands and nothing this week could check it.
 *
 * Written as "not the one movement that is good news" rather than as a list of
 * the five that are findings, so a seventh movement added above counts as a
 * finding by default. That is the right direction to be wrong in: a movement
 * nobody has taught this predicate about should be reported rather than
 * quietly folded in with the projects that came good.
 */
export function isDigestFinding(movement: DigestMovement): boolean {
  return movement !== "recovered";
}

/**
 * Whether this movement is news — something the studio has not been told.
 *
 * Not the same question as whether it is a finding, and the difference is what
 * a digest is for. A `standing` warning is a finding and is not news: it was
 * reported when it was raised and the record says so. A recovery is news and
 * is not a finding. The three in between are both.
 *
 * `unreadable` is news, and it is the one that had to be argued. Nothing was
 * learned about the engagement this week — that is what makes it unreadable —
 * but *that* is the news: a project whose contract value or rate went missing
 * has a warning standing against it that can no longer be checked, and the
 * reader is the only one who can put the field back. A digest that counted it
 * as nothing new would be a digest that went quiet exactly when its own
 * figures stopped working.
 */
export function isDigestNews(movement: DigestMovement): boolean {
  return movement !== "standing";
}

/**
 * What has happened to one project: this week's reading set against the
 * warning on record.
 *
 * Six branches and a seventh answer, in the order a reader would ask them:
 *
 *   1. **Unreadable, with a record.** The figures say nothing either way, and
 *      a warning stands. Asked first, because it is the branch that looks like
 *      every other one and is none of them — an unreadable project has not
 *      recovered, has not got worse and has not stayed the same.
 *   2. **Unreadable, with nothing on record.** Nothing has been said and
 *      nothing can be read, so there is nothing to put in a digest. A project
 *      with no price is a form to fill in, not a finding, and the digest
 *      counts those separately rather than listing them as risks.
 *   3. **Not flagged, with a record.** It came good. Asked before the
 *      comparisons, because a recovery is a recovery whatever the record says
 *      and comparing a reading that does not exist against one that does is
 *      how good news comes to be reported as a change.
 *   4. **Not flagged, nothing on record.** The ordinary case, and the one a
 *      healthy studio is made of. Nothing to report.
 *   5. **Flagged, nothing on record.** The first warning.
 *   6. **Flagged, against a record.** The same thing, something worse, or
 *      something different. `sameWarning` and `isWorseWarning` own those two
 *      questions and this does not second-guess either — what the digest calls
 *      worse has to be what the health page's alert column calls worse, or a
 *      reader who opens the page after reading the message finds it disagrees.
 *
 * Null is "nothing to report about this project", which is most of a studio.
 * It is a return value rather than a seventh movement because a digest's
 * entries are what it has to say, and a movement meaning "no movement" would
 * be one every reader of a list had to filter out for itself.
 *
 * Total over the three readings and the two states of the record, so there is
 * no project a digest has no answer for. A sweep across a studio cannot afford
 * a case that falls through: a flagged project left out of the digest is a
 * warning nobody is told about, which is the one failure this phase exists to
 * prevent.
 */
export function classifyDigestMovement(
  reading: TodaysReading,
  record: StandingAlert | null,
): DigestMovement | null {
  if (reading === UNREADABLE) return record === null ? null : "unreadable";
  if (reading === null) return record === null ? null : "recovered";
  if (record === null) return "raised";
  if (sameWarning(reading, record)) return "standing";
  return isWorseWarning(reading, record) ? "worsened" : "changed";
}

/**
 * Whether this movement is something that developed during the week.
 *
 * News *and* still a finding, which is the set the digest's opening line
 * enumerates: the first warning, the deterioration, the change of reason, the
 * figures that stopped working. A standing warning is a finding and not news;
 * a recovery is news and not a finding; these four are both.
 *
 * Composed from the two predicates rather than naming the two movements it
 * leaves out, which is the whole reason it exists. The opening line spelled
 * out `!== "standing" && !== "recovered"` for itself, and a seventh movement
 * would have been classified correctly by both predicates and silently
 * misclassified there — the one place in this directory that restated a rule
 * the file beside it owns.
 */
export function isDigestDevelopment(movement: DigestMovement): boolean {
  return isDigestNews(movement) && isDigestFinding(movement);
}
