import type { BurnSummary } from "@/lib/burn";
import type { ScopeProgress } from "@/lib/remedy/progress";
import type { RemedySubject } from "@/lib/remedy/subject";
import {
  deliveredEstimatedMinutes,
  totalEstimatedMinutes,
  unestimatedUndeliveredCount,
  type ScopeLine,
} from "@/lib/scope";
import type { CreepThresholds } from "@/lib/scope-creep";

import { projectCreepReadings } from "./creep-readings";

/**
 * One project's burn and scope list, in the shape the calculator takes.
 *
 * The same arrangement `creep-readings.ts` keeps with the classifier, and for
 * the same reason: `lib/remedy/` is pure arithmetic over plain numbers so it
 * can be called with a literal in a test, and something has to know how a
 * burn summary and a list of deliverables become those numbers. This is that
 * something, and it is beside the module that already does it for the verdict
 * so the two cannot come to read the same project differently.
 */

/**
 * The scope list as minutes, with the lines the minutes cannot account for.
 *
 * Three readings of one list, taken together so they are three readings of one
 * list. The delivered total and the whole total come from the same sum through
 * the same filter — that is `lib/scope.ts`'s guarantee, and it is what lets the
 * lever treat the difference between them as the work outstanding — and the
 * count is the one fact neither total carries.
 */
export function projectScopeProgress(
  lines: readonly ScopeLine[],
): ScopeProgress {
  return {
    deliveredMinutes: deliveredEstimatedMinutes(lines),
    totalMinutes: totalEstimatedMinutes(lines),
    unestimatedUndeliveredCount: unestimatedUndeliveredCount(lines),
  };
}

/**
 * Everything the calculator needs about one project.
 *
 * The readings go through `projectCreepReadings`, which is the same call the
 * banner's verdict is reached from — so the project a remedy is worked out for
 * is the project the banner flagged, down to which shares were thrown out as
 * unreadable. Rebuilding them here would be a second opinion about a burn
 * nobody could value, and the two opinions would end up an inch apart on the
 * same tab.
 *
 * The money figures are taken off the summary rather than recomputed, for the
 * same reason: `summariseBurn` already guarantees its burn, its remainder and
 * its share are consistent with each other, and a subject that divided its own
 * would be able to quote a repricing against a burn the panel above does not
 * show.
 *
 * The thresholds are handed in rather than resolved here. The page resolves
 * them once for the whole tab, and a module that reached for a row would be a
 * second answer to what this project's tolerance is — the one thing a remedy
 * cannot afford, because the figure it quotes is only defensible at the figure
 * the verdict was reached at.
 */
export function projectRemedySubject(
  summary: BurnSummary,
  lines: readonly ScopeLine[],
  thresholds: CreepThresholds,
): RemedySubject {
  return {
    readings: projectCreepReadings(summary, lines),
    thresholds,
    contractedCents: summary.contractedCents,
    burnedCents: summary.burnedCents,
    loggedMinutes: summary.loggedMinutes,
    rate: summary.rate,
    progress: projectScopeProgress(lines),
  };
}
