import {
  DEFAULT_DIGEST_FORMAT,
  DIGEST_FORMAT_LABELS,
  FORMAT_PARAM,
  type DigestFormat,
} from "./format";

/**
 * Where the digest preview lives, and what it is called.
 *
 * Its own module, tiny, for the reason `lib/health/route.ts` is one: the
 * health page links here and the route handler serves it, and neither has any
 * business importing a renderer to find out a path. A string written out at
 * two call sites is a string that goes stale at one of them.
 */

/**
 * The preview's path.
 *
 * Under `/digest` rather than under `/health`, even though the health page is
 * where the link to it is. The digest is not a view of the portfolio — it is a
 * message generated from it, about a week that is over, and the roadmap has
 * more of it coming. `/digest/preview` leaves `/digest` free for whatever
 * sending one turns out to need.
 *
 * "Preview" rather than "render" or "html", because that is what it is for: it
 * answers "what will the studio receive on Monday", and the format is a param
 * rather than a path for the same reason — both renderings are previews of one
 * message.
 */
export const DIGEST_PREVIEW_PATH = "/digest/preview";

/**
 * What the preview is called where it is linked from.
 *
 * "Weekly digest" rather than "Digest preview". The link sits under the health
 * table and what a reader wants from it is the message, not the fact that they
 * are looking at a preview of one — which the page they land on says for
 * itself, and which nobody is looking for by name.
 */
export const DIGEST_PREVIEW_TITLE = "Weekly digest";

/**
 * The address of one rendering of the preview.
 *
 * The default format is left out of the URL, so the preview has exactly one
 * canonical address rather than that plus `?format=html` rendering the same
 * bytes. Two spellings of one place is what turns a shared link, a bookmark
 * and a back button into three different histories — the same reasoning
 * `projectTabHref` keeps about the default tab.
 */
export function digestPreviewHref(
  format: DigestFormat = DEFAULT_DIGEST_FORMAT,
): string {
  if (format === DEFAULT_DIGEST_FORMAT) return DIGEST_PREVIEW_PATH;
  return `${DIGEST_PREVIEW_PATH}?${FORMAT_PARAM}=${encodeURIComponent(format)}`;
}

/**
 * What the preview is, in a sentence, where it is linked from.
 *
 * A heading reading "Weekly digest" under a table of risk raises the obvious
 * question — is this a report, a schedule, something that has already been
 * sent — and a link with nothing beside it answers none of them. The sentence
 * says what the message is, which week it is about, and the one fact a reader
 * of this page needs before they click: it is generated from the same
 * assessment as the table, so it cannot disagree with what they have just
 * read.
 *
 * It says nothing about sending, because nothing sends it yet. A sentence
 * promising a Monday mail would be the kind of thing a reader relies on and
 * nobody has built.
 */
export const DIGEST_PREVIEW_BLURB =
  "The message for the last complete week: what is at risk, what changed since it was reported, and what came off the list. Generated from the same assessment as the table above.";

/**
 * What one of the two links is called when it is read aloud rather than
 * looked at.
 *
 * The visible words are "HTML" and "Plain text", which is all a reader
 * scanning the panel needs — the heading above them says what they are links
 * to. A links list has no heading in it. Somebody moving through the page by
 * link hears "HTML", which out of that context is not a thing anybody can act
 * on, and the two links are indistinguishable from any other pair on a page
 * that offered a file two ways.
 *
 * It *adds* rather than replaces, visible words first, for the reason
 * `exportLinkName` does: an accessible name that dropped them would leave
 * somebody driving the page by voice saying "HTML" at a link of that name and
 * having nothing happen.
 */
export function digestPreviewLinkName(format: DigestFormat): string {
  return `${DIGEST_FORMAT_LABELS[format]}, a preview of the weekly digest`;
}
