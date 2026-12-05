import { scopeLinesByProject } from "@/lib/data/deliverables";
import { standingAlertsByProject } from "@/lib/data/project-alerts";
import { listProjectsWithClient } from "@/lib/data/projects";
import { timeTotalsByProject } from "@/lib/data/time-entries";
import { utcCalendarDate } from "@/lib/dates";
import { weeklyDigestFrom } from "@/lib/digest/build";
import { FORMAT_PARAM, parseDigestFormat } from "@/lib/digest/format";
import { renderDigest } from "@/lib/digest/render";
import { digestPreviewResponse } from "@/lib/digest/response";
import { PORTFOLIO_STATUS } from "@/lib/health/route";

/**
 * The weekly digest as it will arrive, at `/digest/preview`.
 *
 * A route handler rather than a page, because what comes back is a *message*
 * rather than a view of one. The HTML the studio receives is a whole document
 * — its own doctype, its own inline styles, no app chrome — and a page would
 * have to render it inside this app's layout, which is the one context nobody
 * will ever read it in. The plain-text rendering could not be a page at all.
 *
 * `?format=text` serves the other half. Both renderings are produced together
 * either way, so the two are always of the same reading of the same week; the
 * param only decides which one goes in the body.
 *
 * Nine lines, and that is the point of the modules it calls. The four reads
 * are the health page's own, in the same order, filtered by the same status —
 * so the message is about the engagements the page ranks rather than a second
 * query's idea of them. What is in the digest is `weeklyDigestFrom`'s, what it
 * says is the renderers', and what the response claims about it is settled in
 * `response.ts`, where all three can be tested without a request.
 *
 * The links come out relative, which is the one decision here that would be
 * wrong in a mail. A preview is served by this app to a browser already on
 * this origin, so a path resolves; an absolute URL would have to be guessed
 * from a header, and a guess behind a proxy is a message full of dead links.
 * Whatever sends the digest knows the origin and passes it.
 */

/**
 * Read at request time. Every figure is a reading of what is true now — an
 * hour logged this morning moves a line up the list — and a version cached at
 * deploy time would preview the studio as it stood at the last release.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const format = parseDigestFormat(
    new URL(request.url).searchParams.get(FORMAT_PARAM),
  );

  const [projects, totals, lines, records] = await Promise.all([
    listProjectsWithClient({ status: PORTFOLIO_STATUS }),
    timeTotalsByProject(),
    scopeLinesByProject(),
    standingAlertsByProject(),
  ]);

  /*
    `utcCalendarDate` is the same day the health page sweeps against and the
    timesheet opens on. It is wrong for part of every day for most of the
    world, and for a digest that costs nothing: the week it picks is the last
    complete one, so the answer only moves at a week boundary, and a reader on
    either side of UTC reads the same seven days.
  */
  const digest = weeklyDigestFrom(
    projects,
    totals,
    lines,
    records,
    utcCalendarDate(new Date()),
  );

  return digestPreviewResponse(renderDigest(digest), format);
}
