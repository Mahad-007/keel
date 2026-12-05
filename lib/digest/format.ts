import { HTML_MEDIA_TYPE } from "@/lib/html";
import { PLAIN_TEXT_MEDIA_TYPE } from "@/lib/text";

/**
 * Which of the two renderings a request is asking for.
 *
 * The digest is generated as both parts at once, which is right for a message
 * and no use to a person checking one. A preview that only showed the HTML
 * would leave the plain-text half — the one more people read — unreviewed
 * until somebody mailed it, and the way a reader checks it is to ask for it.
 *
 * Two formats rather than a content negotiation. `Accept` is the correct HTTP
 * answer and the wrong one here: a browser asks for HTML whatever is typed in
 * the address bar, so the plain-text part would be unreachable from the one
 * client anybody previews in. A param is a link, which means it is also a
 * bookmark and something to paste into a message.
 */
export const DIGEST_FORMATS = ["html", "text"] as const;

/** One of the two renderings. */
export type DigestFormat = (typeof DIGEST_FORMATS)[number];

/**
 * The rendering a preview shows when nothing says otherwise: HTML.
 *
 * It is what a reader of the message will see in nine clients out of ten, and
 * it is what a browser is for. The plain-text part is a deliberate ask.
 */
export const DEFAULT_DIGEST_FORMAT: DigestFormat = "html";

/** The name of the param carrying the format, so links and the parser agree. */
export const FORMAT_PARAM = "format";

/** Narrows an unknown string — a `?format=` param — to one of the formats. */
export function isDigestFormat(value: unknown): value is DigestFormat {
  return (
    typeof value === "string" &&
    (DIGEST_FORMATS as readonly string[]).includes(value)
  );
}

/**
 * A `?format=` param narrowed to a format, falling back to the default.
 *
 * Falling back rather than refusing, the same way `parseProjectTab` does: a
 * preview is a reading of a digest that exists, and a mistyped param should
 * show the message rather than an error about the param. Which rendering is on
 * screen is obvious from the screen — one is styled and the other is a wall of
 * monospace — so nothing is hidden by landing on the default.
 */
export function parseDigestFormat(value: unknown): DigestFormat {
  return isDigestFormat(value) ? value : DEFAULT_DIGEST_FORMAT;
}

/**
 * What each rendering is called over HTTP.
 *
 * A record over the formats rather than a condition, so a third rendering is a
 * compile error here rather than a response served as HTML because nothing
 * matched. Both carry the charset, because both are full of en dashes and
 * middots and a client left to guess at the encoding renders them as mojibake.
 */
export const DIGEST_MEDIA_TYPES: Record<DigestFormat, string> = {
  html: HTML_MEDIA_TYPE,
  text: PLAIN_TEXT_MEDIA_TYPE,
};

/**
 * What each rendering is called where a reader picks between them.
 *
 * "HTML" and "Plain text", which are the two things somebody checking a
 * message wants named — not "Rich" and "Simple", which say which one is
 * better rather than what either is. A studio whose reader uses a terminal
 * mail client is checking the plain-text part because it is the one they will
 * receive, not because they want the lesser version.
 *
 * A record over the formats, so a third rendering is a compile error in the
 * one file that has to have a word for it.
 */
export const DIGEST_FORMAT_LABELS: Record<DigestFormat, string> = {
  html: "HTML",
  text: "Plain text",
};
