import Link from "next/link";

import { DIGEST_FORMAT_LABELS, DIGEST_FORMATS } from "@/lib/digest/format";
import {
  digestPreviewHref,
  DIGEST_PREVIEW_BLURB,
  DIGEST_PREVIEW_TITLE,
} from "@/lib/digest/route";

/**
 * The weekly digest, offered from the page it is generated out of.
 *
 * Under the table rather than in the header, because it is not another view of
 * this studio — it is a message about a week that is over, and a reader
 * arrives here wanting to know what is true now. The link belongs where
 * somebody who has finished reading the table would look for it.
 *
 * Both renderings are offered, which is the whole reason this is a panel and
 * not a link. The plain-text part is the one more people read — a terminal
 * mail client, a forwarded ticket, images off — and a preview that only showed
 * the HTML would leave it unchecked until it was sent. Neither is the fallback
 * for the other, so neither is named as one.
 *
 * Ordinary links, because a route handler answering a GET is an ordinary link:
 * no client JavaScript, works with a middle click, and the address a reader
 * pastes into a message is the thing they were looking at.
 */
export function DigestPanel() {
  return (
    <section
      aria-labelledby="digest-preview"
      className="mt-10 max-w-prose border-t border-zinc-200 pt-6 dark:border-zinc-800"
    >
      <h2
        id="digest-preview"
        className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
      >
        {DIGEST_PREVIEW_TITLE}
      </h2>
      <p className="mt-3 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
        {DIGEST_PREVIEW_BLURB}
      </p>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
        {DIGEST_FORMATS.map((format) => (
          <li key={format}>
            <Link
              href={digestPreviewHref(format)}
              className="text-sm text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {DIGEST_FORMAT_LABELS[format]}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
