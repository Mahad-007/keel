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
