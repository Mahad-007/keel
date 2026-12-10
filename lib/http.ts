/**
 * Serving one studio's own data over HTTP: the two headers that are true of
 * every such response, and nothing about any particular one.
 *
 * Both endpoints that exist today — the time log as CSV and the weekly digest
 * as a preview — had derived the same pair from first principles, in a comment
 * each, and the roadmap has at least two more coming: an invoice as CSV and
 * JSON, and a JSON dump of everything. That is the shape `lib/download.ts`
 * warns about in its own first paragraph, and this is the half of it that is
 * not about downloads at all: a preview is read in the browser rather than
 * saved, and it needs both headers for the same reasons.
 *
 * So the rule is stated once, here, rather than argued again at the next
 * endpoint — because the failure it prevents has no symptom. A cached copy of
 * a studio's figures is a copy nobody knows is there, and the response that
 * forgot the header looks exactly like the one that did not.
 */

/**
 * Not cached, anywhere, by anything.
 *
 * `no-store` rather than a short max-age. Every one of these responses is one
 * studio's own figures, the URL that produced it is a GET anybody can replay,
 * and a copy in a shared cache outlives the question that was asked. It also
 * means a reload after logging an hour shows what is now true rather than what
 * a cache kept — which for anything whose subject is what changed is the
 * difference between a reading and a screenshot.
 */
const NO_STORE = "no-store";

/**
 * The stated type is binding, rather than a hint a browser may overrule.
 *
 * These bodies are full of a studio's own prose — a note, a project name, a
 * paragraph about a week — and a browser that ignores the type and guesses
 * from the content can decide a file of commas or a wall of text is HTML. The
 * type is always stated correctly; this is the header that makes it stick.
 */
const NOSNIFF = "nosniff";

/**
 * A response carrying one studio's data: the body, what it is, and whatever
 * else this particular endpoint has to say.
 *
 * The two protective headers go on last, so a caller's extras cannot replace
 * them. That is the point of the function rather than a precaution about the
 * callers there are: a helper whose guarantee can be overridden by passing the
 * right key is a helper that reads as a guarantee and is not one.
 *
 * Everything endpoint-specific stays with the endpoint. A `Content-Disposition`
 * belongs to a download and a `Content-Security-Policy` belongs to a document
 * of markup; neither is true of the other, and a header set here for one of
 * them would be a header the next endpoint inherits without choosing.
 */
export function privateResponse(
  body: string,
  contentType: string,
  headers: Record<string, string> = {},
): Response {
  return new Response(body, {
    headers: {
      ...headers,
      "Content-Type": contentType,
      "Cache-Control": NO_STORE,
      "X-Content-Type-Options": NOSNIFF,
    },
  });
}
