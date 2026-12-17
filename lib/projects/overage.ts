import { formatCents } from "@/lib/money";
import { formatMinutes } from "@/lib/minutes";
import { hasRate } from "@/lib/rates";

/**
 * The words the overage attribution is read in.
 *
 * `lib/overage/` works out which deliverables consumed a project's overrun and
 * in what order; nothing in it knows what a figure is called, when a figure is
 * worth printing, or what a reader should conclude from the gap between two of
 * them. That is this file.
 *
 * It is the most pointed panel in the app, and the sentences have to carry
 * that. "Build is 8h over, 62% of the overrun" is something somebody reads out
 * to the person who wrote the estimate, so every cell either says a thing the
 * arithmetic supports or says plainly that it cannot — and the three figures
 * the ranking *cannot* explain get the same prominence as the ranking itself,
 * because a table that implied the scope list accounts for the whole overrun
 * would be the one dishonest thing on the page.
 *
 * The division is the one `lib/projects/time-rollup.ts` keeps next door, and
 * several of its sentences are borrowed outright rather than rewritten: a
 * reader holding both panels should not find them disagreeing about what an
 * unsized line is or how a share is rounded.
 */

/**
 * What the four columns of the attribution table are called.
 *
 * "Over by" rather than "Variance": the table has already excluded every line
 * that is not over, so the heading can be the plain words for what the column
 * holds.
 *
 * "What that cost" rather than "Value" or "Amount", because the figure is the
 * overrun priced at the project's rate and not the line's whole cost. A reader
 * who misses that distinction would set this column against the contract value
 * and conclude the engagement was fine.
 *
 * "Share of the overrun" rather than "Share": a bare share invites the reading
 * "share of the project", which is a different and much smaller number.
 *
 * One object rather than four strings in the markup, so the headings and the
 * sentences that say the same things in words cannot drift apart.
 */
export const OVERAGE_COLUMNS = {
  deliverable: "Deliverable",
  over: "Over by",
  cost: "What that cost",
  share: "Share of the overrun",
} as const;
