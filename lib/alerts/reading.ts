import type { RiskBand } from "@/lib/health/band";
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
