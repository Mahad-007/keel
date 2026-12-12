import { privateResponse } from "@/lib/http";

import { DIGEST_MEDIA_TYPES, type DigestFormat } from "./format";
import type { RenderedDigest } from "./render";

/**
 * The digest preview as an HTTP response: which rendering, as what, with the
 * headers a page full of somebody's project names needs.
 *
 * Separate from the route handler so it can be tested without a database or a
 * request, the same arrangement `timeLogCsvResponse` keeps. The route's job is
 * then the two lines that cannot be tested that way — read the params, ask the
 * data layer — and everything a reader actually receives is settled here.
 */

/**
 * What a preview may load: nothing.
 *
 * The digest's markup has no scripts, no images and no stylesheets — it is
 * text, inline styles and links — so a policy of `none` with styles allowed
 * describes exactly what it uses. `'unsafe-inline'` for the styles is the
 * whole point of them: a mail client strips a `<style>` block, so every rule
 * is a `style` attribute, and a policy that forbade those would render the
 * preview as something nobody will receive.
 *
 * It is defence in depth rather than the defence. The escaping is the defence,
 * and it is tested against the names that would break it. This is here because
 * the one thing this route does is serve a studio's own project and client
 * names back as HTML, and a header that costs a line is worth having under an
 * escaping function that must never be wrong.
 *
 * `base-uri`, `form-action` and `frame-ancestors` are in it because
 * `default-src` does not cover any of them. A `<base>` tag injected into a
 * document can repoint every relative link in it, which is exactly the shape
 * of this message. And `frame-ancestors` is the one that is about the response
 * rather than its contents: without it this document — a whole page of one
 * studio's project names, client names and figures — can be embedded by any
 * origin that cares to, and this app sets no framing policy anywhere else for
 * it to inherit.
 *
 * `'none'` rather than `'self'` on all three. The preview is read as a page of
 * its own, linked from the health page and opened; nothing in this app frames
 * it, nothing navigates from it but its own links, and a policy that permits
 * what no caller needs is a policy that will be read as permission.
 */
export const DIGEST_PREVIEW_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

/**
 * One rendering of the digest, as a response.
 *
 * `privateResponse` for the two headers that are true of every response built
 * from a studio's own data — not cached and not sniffed — which were argued
 * here and again in `timeLogCsvResponse` before they were stated once. The
 * policy stays, because it is the one header in this response that is about
 * *this* body: a document of markup, with no script in it and nothing to
 * fetch.
 *
 * `rendered[format]` picks the body, which works because `RenderedDigest` is
 * keyed by the formats themselves — and it is as exhaustive as a record over
 * them would be: a third rendering is a compile error here until the type
 * carries it, rather than a response that quietly serves the HTML. The record
 * this replaced said the same thing by mapping each key onto itself.
 */
export function digestPreviewResponse(
  rendered: RenderedDigest,
  format: DigestFormat,
): Response {
  return privateResponse(rendered[format], DIGEST_MEDIA_TYPES[format], {
    "Content-Security-Policy": DIGEST_PREVIEW_CSP,
  });
}
