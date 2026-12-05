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
 * `no-store` rather than a short max-age. The preview is one studio's week,
 * the URL that produced it is a GET anybody can replay, and a copy of it in a
 * shared cache is a copy nobody knows is there. It also means that pressing
 * reload after logging an hour shows the figures that are now true rather than
 * the ones a cache kept — which for a page whose whole subject is what changed
 * is the difference between a preview and a screenshot.
 *
 * `nosniff` because the plain-text rendering is full of a studio's own prose,
 * and a browser that ignores the stated type and guesses from the content can
 * decide a wall of text is HTML. The type is stated correctly; the header is
 * what makes it binding.
 */
export function digestPreviewResponse(
  rendered: RenderedDigest,
  format: DigestFormat,
): Response {
  return new Response(digestPreviewBody(rendered, format), {
    headers: {
      "Content-Type": DIGEST_MEDIA_TYPES[format],
      "Cache-Control": "no-store",
      "Content-Security-Policy": DIGEST_PREVIEW_CSP,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
