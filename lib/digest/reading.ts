import { NO_FIGURE } from "@/lib/health/words";
import { formatCents } from "@/lib/money";
import {
  hasContractValue,
  NO_CONTRACT_VALUE_LABEL,
} from "@/lib/projects/detail";

import type { DigestEntry } from "./entry";

/**
 * One digest line, read: every string a renderer prints, decided once.
 *
 * The same arrangement `portfolioReading` makes for a table row and
 * `alertCell` for a cell, and here it is doing more work than either, because
 * there are two renderers rather than one. An HTML line and a plain-text line
 * are the same claims in two layouts — and a renderer that formatted a share
 * for itself would be a second rounding, which is how a reader comes to be
 * mailed "80%" and shown "79%" for the same project in the same message.
 *
 * So nothing below this point knows what a cent or a fraction is. The HTML
 * renderer lays strings out in markup, the text renderer lays the same strings
 * out in columns, and the one thing they cannot do is disagree.
 */

/**
 * What the hours have cost, as a digest line reads it, or a dash.
 *
 * `burnedCents` is already null for an unvalued burn — `digestEntry` puts it
 * through `hasValuedBurn` precisely so no later reader has to know that an
 * unvalued burn is honestly nought cents — so this is the dash convention
 * applied to an absence that has already been decided.
 *
 * It is worth saying what the null is protecting against, because the same
 * figure is the single most reassuring thing this app could get wrong: a
 * digest reading "$0.00 burned" beside eighty logged hours is a message that
 * tells a studio an engagement is free. The dash says there is no figure, and
 * the logged hours on the line beside it say why anybody should care.
 *
 * A valued burn of nought prints as $0.00, because that is a measurement: the
 * rate is set and nobody has logged anything against it yet.
 */
export function digestBurned(entry: DigestEntry): string {
  const { burnedCents } = entry;
  return burnedCents === null ? NO_FIGURE : formatCents(burnedCents);
}

/**
 * What the engagement was agreed for, as a digest line reads it.
 *
 * `NO_CONTRACT_VALUE_LABEL` rather than the dash, which is the one place this
 * file departs from the figure convention and it is the project page's
 * departure, borrowed. "Not set" is a fact about a form somebody has not
 * filled in; a dash says a figure could not be read. The distinction is the
 * whole of an unreadable entry — the warning standing against it cannot be
 * checked because this field is empty, and a reader has to know it is a field
 * rather than a measurement.
 *
 * `hasContractValue` asked rather than a test on the number, so the digest and
 * the burn panel agree about what nought in that column means: a contract
 * value of zero is a project nobody priced, not an engagement agreed for
 * nothing.
 */
export function digestContracted(entry: DigestEntry): string {
  const { contractValueCents } = entry;
  return hasContractValue(contractValueCents)
    ? formatCents(contractValueCents)
    : NO_CONTRACT_VALUE_LABEL;
}
