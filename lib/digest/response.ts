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
 * Which rendering goes in the body.
 *
 * A record over the formats rather than a condition, so a third rendering is a
 * compile error here rather than a response that quietly serves the HTML.
 */
export function digestPreviewBody(
  rendered: RenderedDigest,
  format: DigestFormat,
): string {
  const bodies: Record<DigestFormat, string> = {
    html: rendered.html,
    text: rendered.text,
  };
  return bodies[format];
}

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
 * `base-uri` and `form-action` are in it because `default-src` does not cover
 * them: a `<base>` tag injected into a document can repoint every relative
 * link in it, which is exactly the shape of this message.
 */
export const DIGEST_PREVIEW_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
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
 */
export function digestPreviewResponse(
  rendered: RenderedDigest,
  format: DigestFormat,
): Response {
  return privateResponse(
    digestPreviewBody(rendered, format),
    DIGEST_MEDIA_TYPES[format],
    { "Content-Security-Policy": DIGEST_PREVIEW_CSP },
  );
}
