import { HEALTH_PATH } from "@/lib/health/route";
import { projectPath } from "@/lib/projects/detail";

/**
 * Where a digest's links point.
 *
 * Every other link in this app is a path, because every other link is clicked
 * on a page that was served from the same origin. A digest is read somewhere
 * else — a mail client, a forwarded ticket, a chat message — where `/projects/
 * prj_x` resolves against nothing at all. So the links have to be absolute,
 * which means the renderers have to be told where the app lives, which means
 * it is an argument rather than a constant: a studio on its own domain, a
 * preview served from localhost and a test all need different answers and
 * none of them is knowable here.
 *
 * The base is allowed to be empty, and that is the preview route's case rather
 * than a degenerate one. A preview is served by the app, to a browser already
 * on the right origin, so a relative path is correct there and an absolute one
 * built from a guessed origin would be worse than correct — it would work
 * until somebody put the app behind a proxy.
 */

/** A trailing slash on the base, which would double up against the path. */
const TRAILING_SLASH = /\/+$/;

/**
 * A path made absolute against a base, or left alone where there is no base.
 *
 * The join is one line and it is the slash that makes it worth a function:
 * `https://keel.example/` and `/projects/prj_x` concatenate to a double slash,
 * which most servers treat as a different path and some treat as a protocol-
 * relative URL. Trimming the base rather than the path, because the path is
 * what `projectPath` built and it is rooted by construction.
 *
 * An empty base hands the path straight back, so the same renderer produces
 * relative links for the preview and absolute ones for a message without
 * either caller knowing which it asked for.
 */
export function digestUrl(baseUrl: string, path: string): string {
  const base = baseUrl.replace(TRAILING_SLASH, "");
  return base === "" ? path : `${base}${path}`;
}

/**
 * Where one project's line in the digest points.
 *
 * `projectPath` rather than a path written out here, so an id that needs
 * escaping is escaped once, in the one place this app builds that address.
 * Nothing this app generates needs it; a digest is also the one place an id
 * ends up in somebody else's inbox, which is the wrong place to find out.
 *
 * The project rather than its health tab or its burn panel, because a reader
 * who clicks a digest line has not decided what to do yet — they want the
 * engagement, with its banner at the top saying the same thing the line said.
 */
export function digestProjectUrl(baseUrl: string, projectId: string): string {
  return digestUrl(baseUrl, projectPath(projectId));
}

/**
 * Where the digest sends a reader who wants the whole list.
 *
 * The health page, which is the one view that ranks every active engagement
 * the same way the digest ranks the twelve it printed. It is the destination
 * `describeOmitted` names in prose — "the health page ranks them all" — and
 * this is that sentence's link, so the two cannot come to point at different
 * pages.
 */
export function digestHealthUrl(baseUrl: string): string {
  return digestUrl(baseUrl, HEALTH_PATH);
}
