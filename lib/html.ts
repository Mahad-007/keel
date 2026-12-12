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

/**
 * What a caller decides about the document around its markup.
 *
 * A bag rather than positional arguments, which is the shape `WrapOptions`
 * settled on for the same reason: everything in here is a thing the caller
 * may or may not have an opinion about, and positionally the second opinion
 * is reached by passing the empty string for the first. One of them is a
 * style and the other is a declaration in the head, so there is also no order
 * they read in.
 */
export type HtmlDocumentOptions = {
  /**
   * What to put on `<body>`, or nothing to leave the element bare.
   *
   * The one piece of styling this module will emit, and it is the caller's
   * because the caller is the only one who knows whether the browser's 8px
   * margin on `<body>` matters to its markup.
   */
  readonly bodyStyle?: string;

  /**
   * Which colour schemes the markup is written for — `light`, `dark`, or both
   * — or nothing to say nothing.
   *
   * A declaration about the document rather than a style, which is why it is
   * the caller's and not this module's: whether a piece of markup works in a
   * dark scheme is a fact about the colours in it, and only whoever wrote
   * them knows.
   *
   * What it buys is the client *not* intervening. A mail client or a browser
   * asked to show a light document in a dark interface will otherwise do its
   * own transform on the colours — inverting a background, or darkening one
   * and leaving the text colour where the author set it — and the failure is
   * the one nobody tests for, because it only happens on somebody else's
   * machine. A document that says which schemes it supports is left alone in
   * those it does.
   */
  readonly colorScheme?: string;
};

/**
 * The schemes a document declares support for, as the two metas that say so,
 * or no lines at all where the caller named none.
 *
 * Two spellings of one fact, which is not redundancy. `color-scheme` is the
 * standard name, honoured by browsers and by the clients that follow them;
 * `supported-color-schemes` is the name Apple shipped first and Apple Mail
 * still reads. A document declaring one and not the other is a document whose
 * colours are left alone in some of the clients that would otherwise rewrite
 * them, which is the worst of the three outcomes available.
 *
 * In the head rather than as a `color-scheme` declaration in the body style,
 * because a mail client that strips a style attribute would take the
 * declaration with it — and because this is a statement about the document
 * rather than a property of an element.
 */
function colorSchemeMeta(colorScheme: string): readonly string[] {
  if (colorScheme === "") return [];

  const content = escapeHtml(colorScheme);
  return [
    `<meta name="color-scheme" content="${content}">`,
    `<meta name="supported-color-schemes" content="${content}">`,
  ];
}

/**
 * The document a standalone piece of markup needs around it.
 *
 * A doctype, because without one a browser renders in quirks mode — which for
 * a message is the difference between the spacing that was designed and
 * whatever Netscape did in 1997. A charset, because the app writes en dashes
 * and pound signs and a client guessing at the encoding gets them wrong. A
 * language, because a screen reader needs to know which one to pronounce.
 *
 * Nothing else: no stylesheet, no script, no styling of its own. Which styles
 * a message carries is a decision about that message, and a document wrapper
 * that set a font would be setting it for everything that ever used this
 * function. The digest brings its own, inline, where a mail client will not
 * strip it.
 *
 * The two options are the exceptions, and both are options rather than
 * defaults for the same reason: each is a fact about the caller's markup that
 * the caller alone knows. Left out, neither is emitted and nothing is decided
 * on anybody's behalf.
 *
 * A browser gives `<body>` an 8px margin, and the caller is the only one who
 * knows whether that matters — for a message whose own markup paints a
 * background, it is a strip of the browser's canvas around the whole thing,
 * which in dark mode is a frame nobody designed. And whether markup works in
 * a dark scheme is a fact about the colours in it, which is `colorScheme`'s
 * half of the same argument: see `colorSchemeMeta` for what declaring it
 * prevents a client from doing.
 *
 * The title is escaped and the body is not, which is the asymmetry to be
 * careful about: a title is a value, and a body is markup that has already
 * been built — escaping it here would show a reader their own tags. Every
 * value that goes into a body goes through `escapeHtml` where it is
 * interpolated.
 *
 * `bodyStyle` is escaped as well, which costs nothing and settles a question
 * this module should not leave to its callers. Declarations are written in
 * CSS, and CSS has no use for any of the five characters — a property named
 * with a `<` is not a property. What the escaping removes is the one way a
 * caller could reach outside the attribute: a string ending the quote can
 * start an event handler beside it, in a same-origin document full of a
 * studio's own names. Every caller today passes a constant from the file it is
 * written in, so nothing about the output changes; the point is that the next
 * one cannot derive a style from stored data and get a script.
 *
 * An entity inside the attribute still works, which is why this is free rather
 * than a trade: the HTML parser decodes `&#39;` before the CSS parser sees the
 * value, so `font-family:'Segoe UI'` renders as it was written.
 *
 * It ends in one newline, which is the argument `digestText` already makes
 * about the other half of the same message: this is a whole file rather than a
 * block to be joined with others, every tool that reads one expects a final
 * newline, and a terminal printing a file without one leaves the prompt on the
 * last line of it. The two parts of a message should not differ about that.
 */
export function htmlDocument(
  title: string,
  body: string,
  { bodyStyle = "", colorScheme = "" }: HtmlDocumentOptions = {},
): string {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    ...colorSchemeMeta(colorScheme),
    `<title>${escapeHtml(title)}</title>`,
    "</head>",
    bodyStyle === "" ? "<body>" : `<body style="${escapeHtml(bodyStyle)}">`,
    body,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}
