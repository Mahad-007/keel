import type { StandingAlert } from "@/lib/alerts/standing";
import { buildPortfolio } from "@/lib/health/portfolio";
import type { HealthProject } from "@/lib/health/row";
import type { ProjectScopeLine } from "@/lib/scope";
import type { ProjectLoggedTotals } from "@/lib/time/rollup";

import { buildWeeklyDigest, type WeeklyDigest } from "./digest";

/**
 * The digest, from the rows a studio's tables actually hold.
 *
 * `buildWeeklyDigest` takes portfolio rows, which is right — the digest is a
 * reading of the same assessment the health page ranks, and it must not be a
 * second opinion on it. What it means is that something has to do the two
 * steps in order, and that something was going to be the route handler.
 *
 * So it is here instead, pure, where it can be tested. A route handler cannot
 * be: it needs a request and a database, and the thing most worth asserting
 * about this one is that the digest it serves is the same judgement the health
 * page shows. That is a claim about these two calls in this order, and it is
 * checkable without either.
 *
 * The arguments are in the order the page reads them, and the types are the
 * data layer's own rather than anything shaped for a digest — which is the
 * point: whatever the queries return is what a message is built from, with no
 * translation step in between to go stale.
 *
 * No cap among them. `buildWeeklyDigest` has its own and nobody serving a
 * digest has ever wanted another, so a pass-through parameter here would be a
 * fifth argument whose only value is `undefined` — and an argument nothing
 * passes is an argument the next caller has to work out the meaning of. A
 * sender that needs a shorter message can take it when it exists.
 */
export function weeklyDigestFrom(
  projects: readonly HealthProject[],
  totals: readonly ProjectLoggedTotals[],
  lines: readonly ProjectScopeLine[],
  records: ReadonlyMap<string, StandingAlert>,
  today: string,
): WeeklyDigest {
  return buildWeeklyDigest(
    buildPortfolio(projects, totals, lines),
    records,
    today,
  );
}
