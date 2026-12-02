import { isFlaggedBand, type RiskBand } from "@/lib/health/band";
import type { PortfolioRow } from "@/lib/health/row";
import type { CreepReason } from "@/lib/scope-creep";

/**
 * What would be warned about one project today: the band, and the worst
 * comparison that reached it.
 *
 * The same two fields `StandingAlert` keeps, and deliberately so — the
 * comparison between a reading and a record is a comparison of like with like,
 * and a reading that carried a figure the record did not would be a reading
 * the record could never match. The consumed share is a figure of exactly that
 * kind: it moves every time an hour is logged, so a record holding it would
 * differ from every reading taken after it and the suppression would never
 * fire.
 *
 * So what is compared is what is *said*, not what is measured. Two mornings
 * at "over scope, because the burn has passed the contract value" are one
 * warning, whether the burn moved eight percent overnight or not. The figures
 * are on the page beside it and on the project's own page behind it; the
 * warning is the sentence.
 */
export type AlertReading = {
  /** The band the warning would be given at. Always a flagged one. */
  readonly band: RiskBand;
  /** The worst comparison behind it, or none the classifier could name. */
  readonly reason: CreepReason | null;
};

/**
 * What today's portfolio row would warn about, or nothing.
 *
 * Null for a row that is not flagged, which is three of the five bands: a
 * healthy project, one that has not started, and one whose burn could not be
 * read at all. The last is the interesting refusal. An unassessed project is
 * not reassuring — it is a project with no rate or no price, and the portfolio
 * ranks it above the healthy ones for that reason — but it is not a *finding*
 * either, and a warning raised on it would be a warning about a blank form
 * rather than about an engagement. `isFlaggedBand` is the portfolio's own rule
 * for that distinction, asked here rather than restated, so the rows this page
 * prints in bold are exactly the rows that get warned about.
 *
 * The reason is the first of the assessment's, which the classifier has
 * already put worst first. One rather than all of them, because the record
 * this is compared against holds one: a project flagged for two comparisons
 * and later for only the worse of the two has not changed what it is being
 * warned about, and restating it would be a second warning with the same
 * headline.
 *
 * Null when a flagged row has no reasons at all. That cannot come out of
 * `assessScopeCreep` — a verdict is derived from its reasons — but the type
 * allows it, and a reading that threw here would take down a sweep over the
 * whole studio for one row nobody could explain.
 */
export function alertReading(row: PortfolioRow): AlertReading | null {
  if (!isFlaggedBand(row.band)) return null;

  const [worst] = row.assessment.reasons;
  return { band: row.band, reason: worst ?? null };
}
