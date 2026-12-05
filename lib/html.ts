/**
 * HTML written as a string: escaping, and the document that wraps it.
 *
 * Every other page in this app is HTML and none of it goes through here,
 * because React escapes what it interpolates and a server component is a
 * better way to write a page than a template literal. A message is not a page.
 * It is sent rather than served, read in a client nobody chose, and the markup
 * it is allowed to use is decided by Outlook rather than by the DOM — so it is
 * built here, as a string, where what comes out is exactly what was written and
 * can be asserted on character by character.
 *
 * That trade has one cost and this module is it. React cannot interpolate an
 * unescaped project name; a template literal can, and a client called
 * `<b>Harbour</b>` would then be bold in somebody's inbox — and a client named
 * by somebody malicious would be rather more than bold. So every value that
 * reaches the markup goes through `escapeHtml`, and nothing in this app builds
 * HTML from a string anywhere else.
 */

/** What HTML is called over HTTP, with the encoding it is written in. */
export const HTML_MEDIA_TYPE = "text/html; charset=utf-8";

/** The five characters that mean something to a parser, and their entities. */
const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** The same five, as one pass over the string. */
const NEEDS_ESCAPING = /[&<>"']/g;

/**
 * A value as text inside markup: the five characters a parser reads as
 * structure, written as entities.
 *
 * The ampersand is in the list and it has to be replaced first, which the
 * single pass guarantees: replacing `<` before `&` would turn `&lt;` into
 * `&amp;lt;` and show a reader the entity rather than the character.
 *
 * Both quote characters are escaped, even though text between two tags needs
 * neither. The reason is that the same function is used for attribute values —
 * a project id in an `href`, a name in a `title` — and a value that ends the
 * attribute early can start a new one, which is the whole of an injected
 * `onclick`. One function that is safe in both positions is worth more than two
 * that are each safe in one, because the day they are mixed up is not the day
 * anybody notices.
 *
 * The apostrophe goes out as `&#39;` rather than `&apos;`: the named entity is
 * HTML5 and the numeric one is understood by everything, including the mail
 * clients that are the reason this module exists at all.
 */
export function escapeHtml(value: string): string {
  return value.replace(
    NEEDS_ESCAPING,
    (match) => HTML_ENTITIES[match] ?? match,
  );
}
