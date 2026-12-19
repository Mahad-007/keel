import { formatMinutes } from "@/lib/minutes";
import { formatCents } from "@/lib/money";
import type { PanelFigure } from "@/lib/projects/figure";
import type { EffectiveRate } from "@/lib/rates";
import type { PriceRemedy } from "@/lib/remedy/price";
import type { RateRemedy } from "@/lib/remedy/rate";
import { contractIsOverspent, type Remedies } from "@/lib/remedy/remedies";
import type { ScopeRemedy } from "@/lib/remedy/scope";
import type { RemedySubject } from "@/lib/remedy/subject";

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
    return "Nothing below would bring this project back to healthy on its own. Each row says why, and the figures the verdict was reached from are in the burn summary above.";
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

/**
 * What stands in the value column when a lever has no answer.
 *
 * The same two words for all three rows, because they say the same thing and a
 * reader scanning the column should not have to read three phrasings of it. The
 * row's note is where the three differ — a price nothing can clear and an
 * overspend no delivery can undo are different facts with different things to
 * do about them, and neither is a figure.
 *
 * Words rather than a dash, which would read as a figure the panel failed to
 * work out rather than a change that does not exist.
 */
export const NO_REMEDY_VALUE = "Nothing would";

/**
 * The repricing, as a line of the panel.
 *
 * The target in the value column and the difference in the note, which is the
 * way round the panel's other figures go: the value is what the engagement
 * would be worth, and how far that is from today is the sentence under it.
 *
 * The label says "contract value" rather than "price" because that is the field
 * it is a figure for. A reader who decides to act on this row is going to open
 * the project form and look for the words on it.
 */
export function priceRemedyFigure(
  remedy: PriceRemedy,
  contractedCents: number,
): PanelFigure {
  return {
    label: "Contract value",
    value:
      remedy.contractedCents === null
        ? NO_REMEDY_VALUE
        : formatCents(remedy.contractedCents),
    note: describePriceRemedy(remedy, contractedCents),
  };
}

/**
 * How to read the rate figure.
 *
 * The reduction is the content of this row, and it is the one figure in the
 * panel that is somebody's own money. Raising the price asks a client for the
 * gap; lowering the rate absorbs it. The arithmetic does not prefer either, and
 * neither does this sentence — it names the choice and leaves it, because which
 * one is right is a judgement about a relationship and the panel has no view
 * about that.
 *
 * The hours the reduction applies to are in the sentence because a rate cut is
 * retrospective here: it is not what the next hour bills at, it is what every
 * hour already logged would have to have billed at. "$54.00/hr less" sounds
 * survivable until it is $54.00 across a hundred hours.
 *
 * A target of nothing an hour is called what it is. It really is the answer —
 * no positive rate fits these hours inside this price — and the reading of it
 * is that the rate is not the lever, which is more useful than a figure of
 * $0.00 that a reader would have to interpret.
 *
 * The absences are kept apart, because the three mean different things: a rate
 * nobody has set is a form to fill in, a project set not to bill by the hour is
 * a decision somebody already made, and a rate below zero is a row to repair.
 * One sentence covering all three would send two of those readers to the wrong
 * place.
 */
export function describeRateRemedy(
  remedy: RateRemedy,
  rate: EffectiveRate,
  loggedMinutes: number,
): string {
  if (remedy.rateCents === null || remedy.reductionCents === null) {
    if (rate.source === "none") {
      return "No rate is set on this project or its client, so there is nothing to bring down. The verdict above names the field.";
    }
    if (rate.cents === 0) {
      return "This project is set not to bill by the hour, so its hours are already valued at nothing.";
    }
    if (rate.cents < 0) {
      return "The rate on this project is below zero, which is a row to repair rather than a figure to lower.";
    }
    return "No rate would clear this on its own.";
  }
  if (remedy.rateCents === 0) {
    return `Only writing the ${formatMinutes(loggedMinutes)} logged off entirely would fit them inside the agreed price. That is a write-off rather than a rate, so on this project the rate is not the lever.`;
  }
  if (remedy.reductionCents === 0) {
    return "The rate these hours are valued at already fits them inside the agreed price.";
  }
  return `${formatCents(remedy.reductionCents)}/hr less than the ${formatCents(rate.cents)}/hr these hours are valued at, across all ${formatMinutes(loggedMinutes)} of them. That is money given up rather than asked for, which is the choice between this row and the one above it.`;
}

/**
 * The rate, as a line of the panel.
 *
 * `/hr` on the value, matching the rate override on the record above and the
 * implied rate on the scope tab, so the three rates a reader meets on one
 * project read as the same kind of figure.
 */
export function rateRemedyFigure(
  remedy: RateRemedy,
  rate: EffectiveRate,
  loggedMinutes: number,
): PanelFigure {
  return {
    label: "Hourly rate",
    value:
      remedy.rateCents === null
        ? NO_REMEDY_VALUE
        : `${formatCents(remedy.rateCents)}/hr`,
    note: describeRateRemedy(remedy, rate, loggedMinutes),
  };
}

/**
 * How to read the delivery figure.
 *
 * The one row whose caveat is bigger than its figure, and the caveat has to be
 * in it. Delivering the work takes hours, those hours burn at the same rate as
 * every other hour, and the burn is half of what flagged the project — so the
 * figure is what would close the gap *if the remaining work lands near its
 * estimate*, which on a project already flagged for running ahead of its
 * delivery is the assumption most likely to fail. A row that printed "another
 * 9h signed off" without saying so would be the most quietly misleading line in
 * the app.
 *
 * Finishing the list gets its own sentence, because it is a different piece of
 * news. A figure short of the total says the gap closes partway through; a
 * figure at the total says nothing short of the whole list would do, which
 * happens when the money axis is what flagged the project — four fifths of the
 * price spent is a flag right up until the last line lands, and a success the
 * moment it does.
 *
 * Three ways to have no answer, and they are three different conversations: a
 * project whose money has gone, a list nobody has sized, and a list with open
 * lines the estimate cannot see. Only the first is about the engagement; the
 * other two are about the scope list, and a reader sent to go and size a
 * deliverable when the money has already gone has been sent to the wrong place.
 *
 * The overspend is asked first for exactly that reason. An unsized line still
 * open is the reason *the search* came back empty, but on a project past its
 * contract it is not the reason the lever cannot help: finishing the list
 * silences the nearly-spent comparison and nothing else, so an overspent project
 * stays overspent however much of its list lands. Naming the unsized line there
 * would send somebody to fill in an estimate that changes nothing.
 *
 * The subject rather than the progress alone, because two of these three
 * sentences need something the minutes do not carry — whether the money has gone,
 * and whether there is a scope list at all.
 */
export function describeScopeRemedy(
  remedy: ScopeRemedy,
  subject: RemedySubject,
): string {
  const { progress } = subject;
  const outstanding = progress.totalMinutes - progress.deliveredMinutes;

  if (remedy.deliveredMinutes === null || remedy.additionalMinutes === null) {
    if (contractIsOverspent(subject)) {
      return "No amount of delivery would clear this. The money agreed has already gone, and signing off the rest of the work does not bring it back.";
    }
    if (subject.readings.lineCount === 0) {
      return "Nothing has been agreed as a deliverable on this project, so there is no delivered share to move. A scope list is what would make this figure readable.";
    }
    if (progress.totalMinutes <= 0) {
      return "Nothing on the scope list carries an estimate, so there is no delivered share to move. Sizing the list is what would make this figure readable.";
    }
    if (progress.unestimatedUndeliveredCount > 0) {
      return "Some lines are still open with no estimate on them, so signing off every estimated minute would still not finish the list — and on this project it is finishing it that would clear the flag.";
    }
    return "No amount of delivery would clear this on its own.";
  }
  if (remedy.additionalMinutes === 0) {
    return "The work already signed off is enough — the gap between the money and the work is not what flagged this.";
  }
  if (remedy.additionalMinutes >= outstanding) {
    return `The whole of the ${formatMinutes(outstanding)} still outstanding. Nothing short of finishing the list would do it, because what flagged this project is the price rather than the pace — and a list finished inside its price is a job done rather than a project in trouble.`;
  }
  return `Another ${formatMinutes(remedy.additionalMinutes)} of the agreed estimate signed off, out of the ${formatMinutes(outstanding)} still outstanding. The hours that work takes burn at the same rate as every other hour, so this closes the gap only if the remaining work lands near its estimate.`;
}

/**
 * The delivered estimate, as a line of the panel.
 *
 * The value is where the delivered total would have to get to, not how much
 * more that is — the same way round as the other two rows, and the figure that
 * can be checked against the scope tab, where the delivered column adds up to
 * exactly this.
 */
export function scopeRemedyFigure(
  remedy: ScopeRemedy,
  subject: RemedySubject,
): PanelFigure {
  return {
    label: "Delivered estimate",
    value:
      remedy.deliveredMinutes === null
        ? NO_REMEDY_VALUE
        : formatMinutes(remedy.deliveredMinutes),
    note: describeScopeRemedy(remedy, subject),
  };
}

/**
 * The three levers as the panel's three rows, in the order a reader meets the
 * decision.
 *
 * The price first, because it is the only one that does not cost the person
 * reading it anything: the gap between what the work took and what it was sold
 * for is the client's to cover first, and a panel that led with the rate would
 * be suggesting they absorb it before they have asked.
 *
 * The rate second, because it is the same gap from the other side and reads as
 * the alternative to the row above it — which is what it is.
 *
 * The delivery last, because it is the only one that changes no figure anybody
 * agreed. It is also the one most likely to be already happening, which is
 * exactly why it goes at the bottom: a reader who stops after two rows has read
 * the two changes that need a decision.
 *
 * Built from one subject rather than from loose figures, so a row cannot be
 * priced against a rate another row did not use.
 */
export function remedyFigures(
  remedies: Remedies,
  subject: RemedySubject,
): PanelFigure[] {
  return [
    priceRemedyFigure(remedies.price, subject.contractedCents),
    rateRemedyFigure(remedies.rate, subject.rate, subject.loggedMinutes),
    scopeRemedyFigure(remedies.scope, subject),
  ];
}

/**
 * What every figure above is measured against, under all of them.
 *
 * Two things a reader has to know before they quote any of these, and both are
 * easy to forget once a figure is in front of them.
 *
 * The thresholds are the first. A remedy is the least change that clears a
 * *flag*, and the flag fires at a figure somebody chose — four fifths of the
 * contract by default, something else if this project or its client says so. A
 * reader who moves the threshold and finds the remedy has moved should know
 * that before they find it, not after.
 *
 * The hours are the second, and the more expensive one. These figures are
 * worked out against the hours logged so far, and an engagement that is still
 * running will log more — so a repricing that clears the flag today is a
 * repricing that clears it today. The projection panel is where the rest of the
 * hours are guessed at; this panel does not guess.
 */
export const REMEDY_IS_AGAINST_LOGGED_HOURS =
  "Every figure here is measured against the thresholds at the foot of this tab and the hours logged so far — not the hours this project will end up taking. Move a threshold and these figures move with it; log another week and they move again.";
