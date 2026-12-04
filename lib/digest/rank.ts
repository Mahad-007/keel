import {
  isAssessedBand,
  riskBandRank,
  type RiskBand,
} from "@/lib/health/band";
import { compareWorseFirst } from "@/lib/health/rank";
import { compareNames } from "@/lib/names";

import type { DigestEntry } from "./entry";
import { digestMovementRank } from "./movement";

/**
 * The order a digest reads in.
 *
 * One list rather than a section per movement. A digest is read top to bottom
 * by somebody deciding what to do on Monday morning, and a message split into
 * five headed groups makes them read five lists to find the worst thing in it
 * — the arrangement that buries a new over-scope project under a heading
 * three-quarters of the way down.
 *
 * So the order is severity first and news second, and the recoveries fall to
 * the bottom of the same list without being filed anywhere special: a project
 * that came good reads as healthy, and healthy sorts last.
 */

/**
 * The band that speaks for an entry.
 *
 * This week's verdict, where there is one. Where there is not — a project
 * whose price or rate went missing — the band on the record, because that is
 * the last thing anybody knew about it and it is what the warning standing
 * against it says. Ranking such an entry by its live band would file an
 * engagement last reported as over scope below every `watch` in the studio, on
 * the strength of a field somebody deleted.
 *
 * `isAssessedBand` is the portfolio's own rule for which bands carry a
 * verdict, asked rather than restated, so what this page ranks by a record and
 * what the health table prints a dash against are the same rows.
 *
 * A recovery keeps its live band, which is the whole reason the condition is
 * written this way round: `healthy` is a verdict, so it wins over the record,
 * and the good news sorts to the bottom where it belongs. Reaching for the
 * record there would rank every recovered project among the ones still in
 * trouble.
 *
 * It falls back to the live band when there is no record either. Not reachable
 * — an entry with no verdict and no record is a project with nothing to report
 * about it, and `digestEntry` answers null for those — but the alternative at
 * this spot is a band of null to rank, and the live band at least sorts
 * somewhere a reader can account for.
 */
export function digestEntryBand(entry: DigestEntry): RiskBand {
  if (isAssessedBand(entry.band)) return entry.band;
  return entry.recordedBand ?? entry.band;
}
