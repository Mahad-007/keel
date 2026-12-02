import { riskBandRank } from "@/lib/health/band";

import type { AlertReading } from "./reading";
import type { StandingAlert } from "./standing";

/**
 * Whether today's warning says what the record already says.
 *
 * The predicate the suppression rests on, and the reason it is two fields
 * rather than one. The band alone is too coarse: a project warned about at
 * `watch` for nearing its contract and then at `watch` for running ahead of
 * its delivery is being told two different things to do, and only the second
 * of them is about the scope list. The reason alone is too fine in the other
 * direction — it moves without the band, and a reader who has been told the
 * worst thing has been told the worst thing.
 *
 * So: the same band *and* the same reason. Anything else is a warning that
 * would read differently from the one on record, which is the definition of
 * news.
 *
 * A null reason on either side is a value and not a gap. It means "flagged,
 * with no comparison the classifier could name", and a reading with a reason
 * is genuinely different from a record without one: the second warning can say
 * why and the first could not.
 */
export function sameWarning(
  reading: AlertReading,
  record: StandingAlert,
): boolean {
  return reading.band === record.band && reading.reason === record.reason;
}

/**
 * Whether today's warning is worse than the one on record.
 *
 * Not a rule — `sameWarning` decides whether anything is said at all, and a
 * warning that changed is restated whichever way it moved. This is for the
 * sentence underneath. "Worse than when it was last reported" and "no longer
 * as bad as it was" are opposite pieces of news and a reader needs to be told
 * which, and a restatement that said only "changed" would leave the one thing
 * they want to know off the page.
 *
 * `riskBandRank` is the portfolio's own ordering, asked rather than restated,
 * so what this page calls worse and what the table above it sorts by cannot
 * come apart. Lower is worse there, so the comparison runs the other way round
 * from the way it reads.
 *
 * Only the band, not the reason. The reasons within a band are different
 * comparisons rather than degrees of one — nearing a contract and running
 * ahead of delivery are both `watch`, and neither is a worse way to be
 * watched. A project that moved between them has changed what it is being
 * warned about, which is what `sameWarning` already says.
 */
export function isWorseWarning(
  reading: AlertReading,
  record: StandingAlert,
): boolean {
  return riskBandRank(reading.band) < riskBandRank(record.band);
}
