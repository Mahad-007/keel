import { formatCents } from "@/lib/money";
import type { PriceRemedy } from "@/lib/remedy/price";
import type { Remedies } from "@/lib/remedy/remedies";

/**
 * The calculator in words: three figures, each with the sentence that makes it
 * actionable.
 *
 * `lib/remedy/` works out what it would take and says nothing about it. This
 * turns each answer into a line of a figures panel, and the sentences are not
 * decoration — a target rate of $80.00/hr means nothing without the $150.00 it
 * comes down from, and "another 9h signed off" means nothing without the fact
 * that it is the whole of what is left on the list.
 *
 * The one judgement in this file is which absences are worth printing. A lever
 * with no answer is kept and explained rather than dropped, because the absence
 * is half of what a reader came for: somebody waiting for the work to land on
 * an overspent project needs to be told that no amount of delivery brings the
 * money back, and a row that quietly disappeared would leave them waiting.
 */

/** What the panel is called, which is the question it answers. */
export const REMEDY_HEADING = "What would it take";

/**
 * How many of the three levers have an answer.
 *
 * The count the lead sentence turns on, taken from the targets rather than the
 * differences: a target of nought an hour is an answer — a grim one, and the
 * rate row says so — while a missing target is a lever that does not apply to
 * this project at all.
 */
export function reachableRemedyCount(remedies: Remedies): number {
  return [
    remedies.price.contractedCents,
    remedies.rate.rateCents,
    remedies.scope.deliveredMinutes,
  ].filter((target) => target !== null).length;
}

/**
 * The sentence above the figures: what they are, and what they are not.
 *
 * Two things have to be said before any figure means anything, and neither is
 * obvious from the numbers. The first is that each one is a whole answer on its
 * own — a reader who saw three rows would otherwise read them as three steps of
 * one plan and conclude the project needs all of it. The second is that each is
 * the *least* that would do it, which is what makes the figure quotable: a
 * number that merely happens to work is not one anybody can defend to a client.
 *
 * The count leads because it is the one thing that changes between projects. An
 * overspent project usually has two levers and not three, and a reader who is
 * told "two of the three" knows before they read a row that one of them is going
 * to be an absence.
 */
export function describeRemedyLead(remedies: Remedies): string {
  const reachable = reachableRemedyCount(remedies);

  if (reachable === 0) {
    return "Nothing below would bring this project back to healthy on its own. Each row says why, and the figures the verdict was reached from are in the burn summary underneath.";
  }

  const opener =
    reachable === 3
      ? "Any one of these three changes"
      : reachable === 1
        ? "One of these three changes"
        : "Two of these three changes";

  return `${opener} would bring this project back to healthy, and each figure is the least that would do it. They are alternatives rather than a plan: nothing here assumes two of them happen at once, or that anything else about the project changes.`;
}

/**
 * How to read the repricing figure.
 *
 * The target on its own is a number with no context — $30,000.01 could be a
 * rise of a hundred dollars or a trebling, and which of those it is decides
 * whether anybody makes the call. So the note carries the difference and the
 * price it is a difference from, which is the comparison a reader would
 * otherwise do in their head against a figure two panels down.
 *
 * It also says what does *not* change, because that is the thing most easily
 * misread. Raising the price does not undo an hour or deliver a line; it moves
 * the figure the hours are measured against, and a reader who took it for a
 * repair rather than a repricing would think the project had been fixed.
 *
 * A project with no price agreed gets its own sentence. "Nothing more than the
 * $0.00 agreed" is arithmetically the same statement and reads as a rounding
 * error — the honest reading is that nobody has priced the engagement, and the
 * figure is what pricing it would have to start at.
 */
export function describePriceRemedy(
  remedy: PriceRemedy,
  contractedCents: number,
): string {
  if (remedy.contractedCents === null || remedy.additionalCents === null) {
    return "No contract value would clear this. The tolerance this project is judged by leaves no room above the work delivered so far, so raising the price moves the verdict no distance at all — the figures it is judged by are at the foot of this tab.";
  }
  if (remedy.additionalCents === 0) {
    return "The price agreed already covers the hours logged against it.";
  }
  if (contractedCents <= 0) {
    return `No price has been agreed on this project, so the whole of it. The hours already logged do not change; what changes is that there is finally a figure to measure them against.`;
  }
  return `${formatCents(remedy.additionalCents)} more than the ${formatCents(contractedCents)} agreed. The hours already logged do not change — what changes is the price they are measured against.`;
}
