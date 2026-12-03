import type { ScopeHealth } from "@/lib/scope-creep";

/**
 * Where a project sits in the portfolio's order.
 *
 * `lib/scope-creep.ts` answers one project at a time, and its answer has four
 * values rather than three: `over`, `watch`, `healthy`, and null when the burn
 * could not be read at all. On a project page that null is a banner saying so.
 * On a page whose whole job is an order, it has to be a rung — a list cannot
 * sort an absence.
 *
 * So a band is the verdict with the absence named. Nothing is added and
 * nothing is decided: `riskBand` is a total function from the classifier's
 * four answers onto these four, and the only judgement in this file is where
 * the fourth one goes.
 */

/**
 * The bands, worst first — which is the order the page reads in.
 *
 * `over` and `watch` lead because they are findings: the comparison was made
 * and it came out badly, and somebody has a conversation to have this week.
 *
 * `unassessed` comes third, above healthy and below both flags. That placement
 * is the one argument in this module, and it runs both ways:
 *
 *   - **Above healthy**, because a withheld verdict is not a clean bill of
 *     health. The project that gets one is the project with hours logged and
 *     no rate to value them, or no price to measure them against — which is
 *     exactly the engagement nobody is watching, and sorting it in with the
 *     healthy ones would bury it under the projects that are fine. The whole
 *     reason `classifyScopeCreep` returns null rather than `healthy` is that
 *     the two must not collapse, and a ranking that put them together would
 *     undo that at the last step.
 *   - **Below both flags**, because a flagged project is a known problem and
 *     an unassessed one is an unknown. Somebody who reads three rows should
 *     have read the three engagements that are measurably in trouble; the row
 *     that says "fill in a field and I will tell you" is the next thing to do,
 *     not the first.
 *
 * `healthy` is fourth, which is where most of a working studio's projects are.
 * A portfolio read top-down is then the list of things to do, and it runs out
 * rather than ending.
 *
 * `unstarted` is last, below even the healthy ones, and it is the other
 * argument in this module. An engagement with no price, no hours and no scope
 * list is a row somebody created this morning: it has no verdict, like an
 * unassessed project, and ranking it with those would put every new project at
 * the top of the page above the engagements that are failing. That is the
 * banner's own judgement — `hasScopeHealthToShow` refuses to render a verdict
 * for this case at all — and the portfolio cannot refuse, because the milestone
 * is every active project. So it ranks it last instead: nothing to assess, and
 * nothing to do about it until somebody agrees a price or logs an hour.
 */
export const RISK_BANDS = [
  "over",
  "watch",
  "unassessed",
  "healthy",
  "unstarted",
] as const;

/** Where one project sits in the order. */
export type RiskBand = (typeof RISK_BANDS)[number];

/**
 * The band that stands for a verdict the classifier withheld.
 *
 * Named rather than written as a string where it is needed, because it is the
 * one band that is not also a `ScopeHealth` — so it is the one a comparison
 * against a verdict has to special-case, and a misspelling of it would be a
 * band that sorts last by accident.
 */
export const UNASSESSED_BAND = "unassessed" as const satisfies RiskBand;

/**
 * The band for an engagement that has not begun.
 *
 * Named for the same reason `UNASSESSED_BAND` is: it is the second band that
 * is not also a `ScopeHealth`, so it is the second one a comparison against a
 * verdict has to spell out, and a misspelling of it would be a band that sorts
 * wherever `indexOf` puts a string it cannot find.
 */
export const UNSTARTED_BAND = "unstarted" as const satisfies RiskBand;

/**
 * Which band a verdict puts a project in.
 *
 * The verdicts pass straight through, because the bands are named after them
 * on purpose: a reader who has met "Over scope" on a project page meets the
 * same word at the top of the portfolio, and the two cannot drift because they
 * are the same value. Only the absence is translated, and it is translated two
 * ways.
 *
 * `assessable` is whether there is anything on this project for a verdict to
 * have been about: a price agreed, an hour logged, or a line of scope written
 * down. It is `hasScopeHealthToShow` at the call site, which is the banner's
 * own rule — so a row the project page would show no verdict for is a row this
 * page ranks last, and the two agree about what a new project is by sharing
 * the predicate rather than by each having an opinion.
 *
 * It is only ever consulted for a withheld verdict, which is not a coincidence
 * worth relying on but is worth stating: a project with no price and no hours
 * has no consumed share, and a project with no consumed share has no verdict.
 * The condition is written the other way round anyway — a verdict wins over
 * the predicate — so a reading that disagreed could not produce a row ranked
 * `unstarted` while its own page argued it was over scope.
 *
 * Total over the classifier's four answers, so there is no sixth outcome for a
 * page to render nothing for.
 */
export function riskBand(
  health: ScopeHealth | null,
  assessable: boolean,
): RiskBand {
  if (health !== null) return health;
  return assessable ? UNASSESSED_BAND : UNSTARTED_BAND;
}

/**
 * Whether the classifier reached a verdict about this project at all.
 *
 * Three of the five bands are verdicts and two are the absence of one, and the
 * difference is not a matter of degree. `over`, `watch` and `healthy` are
 * answers to "how is this engagement doing"; `unassessed` and `unstarted` are
 * the two ways there is no answer — a project with hours and no rate to value
 * them, and a project with nothing on it yet.
 *
 * Worth a predicate of its own because the distinction decides something
 * outside this page. A warning on record is repeated or taken down according
 * to what today's figures say, and "the figures say this project is fine" and
 * "the figures do not say" are opposite instructions: the first is a recovery
 * and the second is a reason to leave the record exactly as it stands. Asking
 * here rather than listing the two bands in `lib/alerts/` keeps the two pages
 * agreeing about which rows have a verdict.
 */
export function isAssessedBand(band: RiskBand): boolean {
  return band !== UNASSESSED_BAND && band !== UNSTARTED_BAND;
}

/**
 * Whether a band is one of the two the classifier reached by flagging
 * something.
 *
 * The question a count asks — "three of eleven active projects are flagged" —
 * and it is not the same as "not healthy": an unassessed project has not been
 * flagged, it has been skipped, and counting it as a finding would overstate
 * what the page knows. `over` and `watch` are findings; the other three are
 * not.
 *
 * Written as "assessed, and not the one assessment that is good news" rather
 * than as a list of the two that are findings, so a fourth verdict added to
 * the classifier counts as a finding by default. That is the right direction
 * to be wrong in: a new verdict nobody has taught this page about would be
 * reported rather than quietly folded in with the projects that are fine.
 *
 * Built on `isAssessedBand` rather than repeating the two bands it excludes,
 * so "has no verdict" is stated once and the two predicates cannot come to
 * disagree about which bands those are.
 */
export function isFlaggedBand(band: RiskBand): boolean {
  return isAssessedBand(band) && band !== "healthy";
}

/**
 * How far down the order a band sits: nought for the worst.
 *
 * An index into `RISK_BANDS` rather than a number written out per band, so the
 * list above is the single statement of the order and this cannot disagree
 * with it. A comparison sorts on the difference, so the figures only have to
 * be in the right order and not mean anything on their own.
 *
 * Every band is in the list, so the index is never -1 — which would sort an
 * unknown band above `over` and put the one row nobody could explain at the
 * top of the page.
 */
export function riskBandRank(band: RiskBand): number {
  return RISK_BANDS.indexOf(band);
}
