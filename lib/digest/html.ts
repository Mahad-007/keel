import { escapeHtml } from "@/lib/html";

import type { DigestFigure } from "./reading";

/**
 * The digest as HTML.
 *
 * Built as a string rather than as a component, which is the opposite of
 * everything else in this app and is the right way round here. A mail client
 * is not a browser: it strips `<head>` styles, ignores half of CSS, and in
 * Outlook's case renders through Word. What survives is inline styles on
 * simple elements, and what that needs is exact control of the markup — which
 * is what a template produces and what JSX, with its whitespace rules and its
 * component boundaries, makes harder to see.
 *
 * It is also not a page. There is no interaction, no state, nothing to
 * hydrate, and no second render — a message is generated once and then it is
 * bytes. A server component would buy nothing and cost the ability to assert
 * on the output character by character, which for something nobody can check
 * after it is sent is the thing worth having.
 *
 * Every value interpolated below goes through `escapeHtml`. A client called
 * `<b>Harbour</b>` would otherwise be bold in somebody's inbox, and a client
 * named by somebody who meant it would be rather more than bold.
 */

/**
 * The styles, inline, one per kind of thing in the message.
 *
 * Inline because a mail client that keeps a `<style>` block is a mail client,
 * not all of them. Gmail strips it from forwarded mail, Outlook rewrites it,
 * and the failure is silent: the message arrives as unstyled serif text at
 * whatever width the window is, which is legible and looks like a mistake.
 *
 * A record rather than literals in the markup, so the same kind of thing is
 * the same size and colour everywhere it appears, and so the house style is
 * one object to read rather than nine attributes to compare.
 *
 * Plain and dense, like the app. A system font stack so it renders as the
 * reader's own interface rather than as a brochure, real line height, one
 * accent of weight on the heading and no colour used to carry meaning —
 * nothing here depends on seeing a shade, because a digest is read in dark
 * mode, in a terminal, and by people who cannot see it at all.
 */
export const DIGEST_HTML_STYLES = {
  body: "margin:0;padding:24px;background:#ffffff;color:#18181b;font:15px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;",
  frame: "max-width:40rem;margin:0 auto;",
  title: "margin:0;font-size:20px;font-weight:600;letter-spacing:-0.01em;",
  week: "margin:2px 0 0;color:#52525b;",
  summary: "margin:16px 0 0;",
  list: "margin:24px 0 0;padding:0 0 0 24px;",
  item: "margin:0 0 20px;padding:0;",
  heading: "margin:0;",
  clause: "margin:4px 0 0;",
  muted: "margin:4px 0 0;color:#52525b;",
  figures: "margin:8px 0 0;color:#52525b;font-variant-numeric:tabular-nums;",
  note: "margin:24px 0 0;color:#52525b;",
  footer: "margin:24px 0 0;padding-top:16px;border-top:1px solid #e4e4e7;",
  link: "color:#18181b;",
} as const;

/** One element, with a style and markup already built, on one line. */
function element(name: string, style: string, content: string): string {
  return `<${name} style="${style}">${content}</${name}>`;
}

/**
 * A paragraph in one of the house styles.
 *
 * The content is markup rather than a value — some paragraphs carry a link or
 * a bold run — so it is not escaped here. Everything that goes into one is
 * escaped where it is interpolated, which is the rule the whole file keeps.
 */
export function paragraphHtml(style: string, content: string): string {
  return element("p", style, content);
}

/**
 * One figure: its label, then its value.
 *
 * The label in the reader's ordinary weight and the value after it, the same
 * way round as the plain-text version. A table of six columns would be the
 * obvious markup and it is the wrong one for a message — six columns at
 * phone width is either six characters each or a horizontal scrollbar, and
 * the figures are the part of a line a reader checks rather than scans.
 */
export function figureHtml(figure: DigestFigure): string {
  return `${escapeHtml(figure.label)} ${escapeHtml(figure.value)}`;
}

/** What separates two figures: the middot the text version uses. */
export const FIGURE_SEPARATOR_HTML = " &middot; ";

/**
 * All six figures of one entry, on one wrapping line.
 *
 * One paragraph rather than the text version's two lines, because markup
 * wraps and plain text does not: a client can break this where it needs to,
 * and breaking it here at three would put a hard break in the middle of a
 * line on a wide screen.
 */
export function figuresHtml(figures: readonly DigestFigure[]): string {
  return paragraphHtml(
    DIGEST_HTML_STYLES.figures,
    figures.map(figureHtml).join(FIGURE_SEPARATOR_HTML),
  );
}
