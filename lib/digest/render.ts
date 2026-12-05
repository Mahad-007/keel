import type { WeeklyDigest } from "./digest";
import { digestHtml } from "./html";
import { digestReading } from "./reading";
import { digestText } from "./text";

/**
 * The digest, rendered both ways at once.
 *
 * A message is two parts and a subject, not three things that happen to be
 * about the same week. A mail client picks whichever part it can show, a
 * reader forwards whichever one they have, and the two have to say the same
 * thing — so they are produced together, from one reading, by one call.
 *
 * The alternative is a caller that asks for HTML and a caller that asks for
 * text, each building its own reading of the same digest. Two readings of one
 * `WeeklyDigest` are identical today, because everything below is pure; what
 * they would not survive is the first figure that came off a clock or a
 * default that moved. Doing it once removes the question.
 */

/** The digest as a message: a subject and both bodies. */
export type RenderedDigest = {
  /** What it is called where it arrives. */
  readonly subject: string;
  /** The HTML part: a whole document, inline styles, no script. */
  readonly html: string;
  /** The plain-text part: wrapped, indented, with the links written out. */
  readonly text: string;
};

/**
 * Both renderings of one digest.
 *
 * The reading is built once and handed to both renderers, which is the whole
 * point of this module: the words are chosen once and laid out twice. Two
 * renderers each reading the digest for themselves would be two chances to
 * round a share differently, and nobody reading the message could tell which
 * of the two parts they had.
 *
 * `baseUrl` is threaded straight through, defaulting to relative links. A
 * caller sending this somewhere gives the origin; the preview route, served
 * from that origin already, gives nothing.
 */
export function renderDigest(
  digest: WeeklyDigest,
  baseUrl = "",
): RenderedDigest {
  const reading = digestReading(digest, baseUrl);

  return {
    subject: reading.subject,
    html: digestHtml(reading),
    text: digestText(reading),
  };
}
