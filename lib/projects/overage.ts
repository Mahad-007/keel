import { describeEstimate } from "@/lib/deliverables/list";
import { formatCents } from "@/lib/money";
import { formatMinutes } from "@/lib/minutes";
import {
  accountedShare,
  reconciledVarianceMinutes,
  type OverageAttribution,
} from "@/lib/overage/attribution";
import type { OverageLine } from "@/lib/overage/lines";
import { isNegativeRate, type EffectiveRate } from "@/lib/rates";

import {
  BURN_NOT_VALUED_LABEL,
  describeRateBasis,
  RATE_UNKNOWN_TAIL,
} from "./burn-summary";
import type { PanelFigure } from "./figure";
import {
  deliverablesHave,
  deliverablesPhrase,
  formatSharePercent,
} from "./scope-summary";
import {
  AGAINST_NO_DELIVERABLE_LABEL,
  describeLogged,
  describeStrayMinutes,
  READ_A_MOMENT_APART,
} from "./time-rollup";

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
 * holds — and the cells under it are a bare duration, because the heading says
 * "over" once and repeating it on every row would be nine copies of a word the
 * reader has already been given. That is the opposite choice from the rollup
 * table's variance cell, which carries "over" and "left" and "under" because
 * the sign and the status between them pick one of three.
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

/**
 * What a line's overrun came to, as its cell reads — or the reason it has no
 * amount.
 *
 * `BURN_NOT_VALUED_LABEL` with no rate anywhere, which is the same four words
 * the burn panel puts where its own amount would go. The alternative is
 * "$0.00" beside eight hours over, which is the one figure on this panel that
 * would be a lie: the hours cost what they cost, and what is missing is the
 * number that says how much.
 *
 * Asked of where the rate came from rather than of whether it is positive,
 * which is the same question `describeBurned` asks and deliberately not the
 * one `hasRate` answers. A rate overridden to nothing *is* a rate: the hours on
 * that project really are worth nought, which is a decision somebody made and
 * a figure worth printing. Only the absence of any rate at all has no amount to
 * show, and `UNRATED` is the one value that reports it.
 */
export function describeOverrunCost(
  cents: number,
  rate: EffectiveRate,
): string {
  if (rate.source === "none") return BURN_NOT_VALUED_LABEL;
  return formatCents(cents);
}

/**
 * What a line that is the entire overrun reads, in place of a percentage.
 *
 * "100%" is correct and tells a reader less than four words can. The single
 * most useful thing about a one-line overrun is that there is nothing else to
 * look at, and a reader scanning a column of percentages for the big number
 * has to get to the bottom of the table to learn it.
 */
export const WHOLE_OVERRUN_LABEL = "All of it";

/**
 * One line's share of the overrun, as its cell reads.
 *
 * `formatSharePercent` rather than a second rounding written here, so this
 * column and the scope summary's delivered share treat the same near-misses
 * the same way — "less than 1%" where a line contributed a few minutes of a
 * forty-hour overrun, rather than a nought that reads as nothing at all.
 *
 * Null stays null and the cell stays empty. It happens only where there is no
 * overrun to take a share of, and a project with no overrun has no table: a
 * row can only reach this column by having gone over, which is what fixes the
 * denominator above nought. Printing a placeholder for a state the filter
 * already excluded would be a cell nobody can produce and everybody has to
 * read past.
 */
export function describeOverageShare(share: number | null): string | null {
  if (share === null) return null;
  if (share === 1) return WHOLE_OVERRUN_LABEL;
  return formatSharePercent(share);
}

/**
 * The working behind one row's overrun: what the line was sized at and what it
 * has taken.
 *
 * An accusation needs its arithmetic beside it. "Eight hours over" is a claim a
 * reader either believes or does not; "5h estimated · 13h logged" is the claim
 * with the subtraction shown, and this is a table that gets read out to the
 * person who wrote the estimate.
 *
 * Both figures go through the functions the other two panels use —
 * `describeEstimate` from the scope list and `describeLogged` from the rollup —
 * so a line this row sizes at four hours is sized at four hours on both of the
 * tables a reader can hold it against.
 *
 * A middle dot between them, the same separator the rollup's comparison cell
 * and the day headings use for figures that qualify one another.
 */
export function describeOverrunWorking(
  line: Pick<OverageLine, "estimatedMinutes" | "loggedMinutes">,
): string {
  return `${describeEstimate(line.estimatedMinutes)} · ${describeLogged(
    line.loggedMinutes,
  )}`;
}

/**
 * What an unfinished line adds to its own figures.
 *
 * The one thing a row cannot say with numbers: an overrun on a delivered line
 * is what it cost, and an overrun on a line still open is what it has cost *so
 * far*. The same eight hours, and a reader deciding whether to raise a change
 * order needs to know which they are holding — the open one is still spending.
 *
 * Nothing at all on a finished line, rather than "Delivered". The rows are
 * mostly open, so a note on every one of those is a note on most of the table
 * and the word a reader would be scanning for is the exception. Saying it only
 * where it changes the reading keeps it worth reading.
 */
export function describeStanding(delivered: boolean): string | null {
  if (delivered) return null;
  return "Still open, so this can grow";
}

/**
 * One row of the attribution table, already in words.
 *
 * Every cell is a string by the time it reaches the markup, for the reason
 * `RollupRow` gives: two of them are sometimes a sentence rather than a figure
 * — "No rate set", "All of it" — and a component deciding that per cell would
 * be making the same judgement in two places with no test over either.
 *
 * The id travels with the row as its key. Two deliverables can share a title —
 * "Revision round" twice is ordinary — so keying on the title would make React
 * reuse the wrong row the moment the ranking moved one of them.
 */
export type OverageRow = {
  readonly deliverableId: string;
  readonly title: string;
  /** The estimate and the logged total the overrun was derived from. */
  readonly working: string;
  /** What an unfinished line adds to its figures, or null when it is done. */
  readonly standing: string | null;
  /** How far past its estimate the line ran, as an exact duration. */
  readonly over: string;
  readonly cost: string;
  /** This line's part of the overrun, or null where there is none to take. */
  readonly share: string | null;
};

/**
 * One ranked line as the table shows it.
 *
 * The rate is a separate argument rather than a field on the line, because it
 * is a fact about the project and not about the deliverable — one rate priced
 * every row, and a rate per line would invite a caller to believe otherwise.
 * It is the attribution that carries it, which is where the panel gets it from.
 */
export function overageRow(line: OverageLine, rate: EffectiveRate): OverageRow {
  return {
    deliverableId: line.deliverableId,
    title: line.title,
    working: describeOverrunWorking(line),
    standing: describeStanding(line.delivered),
    over: formatMinutes(line.overrunMinutes),
    cost: describeOverrunCost(line.overrunCents, rate),
    share: describeOverageShare(line.share),
  };
}

/**
 * The working behind the headline figure: how many lines it is spread across,
 * at what rate, and what that comes to.
 *
 * The same shape the burn panel's working takes, and for the same reason: an
 * amount of money is a product of two numbers neither of which is in the cell,
 * so without the working it is a figure a reader either trusts blindly or
 * ignores. "Across 3 deliverables, at $150.00/hr, the project's own rate —
 * $1,650.00" is a sentence somebody can check.
 *
 * With no rate anywhere it stops short of an amount and says so, in
 * `describeBurned`'s own words rather than a second copy of them: the hours
 * are a fact and are still worth stating, what they came to is not known, and
 * a figure of nought there would be the one lie on the panel.
 *
 * `describeRateBasis` rather than a rate formatted here, so the two panels on
 * one project name the same rate the same way and on the same authority.
 */
export function describeOverrunTotal(
  attribution: OverageAttribution,
): string {
  const across = `Across ${deliverablesPhrase(attribution.ranked.length)}`;
  if (attribution.rate.source === "none") {
    return `${across}, and ${describeRateBasis(
      attribution.rate,
    )} — ${RATE_UNKNOWN_TAIL}`;
  }
  return `${across}, at ${describeRateBasis(
    attribution.rate,
  )} — ${formatCents(attribution.overrunCents)}.`;
}

/**
 * How much of the time beyond the estimates the ranking speaks for.
 *
 * The sentence that decides how much weight the table under it carries. Eleven
 * hours attributed out of twelve is a ranking that answers the question;
 * eleven out of fifty is a ranking of a fifth of the problem, and a reader not
 * told which they are holding will act on the top row either way.
 *
 * Where the ranking accounts for all of it the sentence says so rather than
 * saying nothing. "All of it" is the reassurance that makes the rest of the
 * panel safe to read quickly, and it costs one clause; an absent sentence
 * would leave a reader to infer completeness from the absence of a warning,
 * which is the wrong way round.
 *
 * Null only where there is no share at all, which is a project with no overrun
 * — and that project has no panel. `formatSharePercent` for the rest, as
 * everywhere else on the page.
 */
export function describeAccountedShare(
  attribution: OverageAttribution,
): string | null {
  const share = accountedShare(attribution);
  if (share === null) return null;
  if (share === 1) {
    return "Every hour this project spent beyond its estimates is on a line that had one.";
  }
  return `That is ${formatSharePercent(
    share,
  )} of the time this project spent beyond its estimates; the figures below hold the rest.`;
}

/**
 * What the lines that went over have consumed, as the first line of the panel.
 *
 * First, because every figure under it is either a part of what it does not
 * explain or a qualification of how far it can be trusted. It is also the only
 * figure here somebody takes into a conversation — "we are eleven hours over,
 * and here is where" — and a panel built to answer one question should open
 * with the answer.
 *
 * The note carries both halves of the working: what the figure is made of, and
 * how much of the problem it is. Two sentences rather than one, because they
 * are answers to different objections and a reader stopping after the first has
 * still learned the arithmetic.
 */
export function overrunFigure(
  attribution: OverageAttribution,
): PanelFigure {
  const accounted = describeAccountedShare(attribution);
  const working = describeOverrunTotal(attribution);
  return {
    label: "Over the estimates",
    value: formatMinutes(attribution.overrunMinutes),
    note: accounted === null ? working : `${working} ${accounted}`,
  };
}

/**
 * Where the project stands against its estimates once every bucket is
 * counted, in words.
 *
 * The figure a reader will reach for to check this panel against the rollup
 * above it, and the reason it is built from `reconciledVarianceMinutes` rather
 * than quoted: the sum of the four buckets *is* the rollup's variance, so a
 * sentence built this way cannot drift from the table a reader is holding it
 * against. Quoting the rollup's own figure would be the same number by a route
 * that could come apart.
 *
 * Three readings, because the net is not always over. A project eleven hours
 * over on one line and thirteen under on another is, overall, two hours inside
 * its estimates — and saying so is the honest frame for the ranking rather
 * than a contradiction of it. The line still overran; the engagement absorbed
 * it.
 *
 * The sign is taken off before formatting, because the direction is in the
 * word — a reader scanning for "-2h" would read it as a deficit.
 */
export function describeOverallStanding(
  attribution: OverageAttribution,
): string {
  const net = reconciledVarianceMinutes(attribution);
  if (net > 0) return `${formatMinutes(net)} over its estimates`;
  if (net < 0) return `${formatMinutes(-net)} inside its estimates`;
  return "exactly on its estimates";
}

/**
 * The estimate the other lines did not need, as a line of the panel.
 *
 * Second, because it is the figure that most often explains why the headline
 * above it is bigger than the project's own variance. A reader who has just
 * read "11h over the estimates" and is about to read a rollup that says the
 * project is two hours over needs this row between the two.
 *
 * The note says what it is and then where the project actually stands, which
 * is the subtraction a reader would otherwise do on paper and get wrong — the
 * unsized hours and the unattributed ones are in it too, and they pull the
 * other way.
 */
export function absorbedFigure(
  attribution: OverageAttribution,
): PanelFigure {
  return {
    label: "Unspent on other lines",
    value: formatMinutes(attribution.absorbedMinutes),
    note: `Estimate the lines inside their own sizing did not need, which pays for part of the overrun above. Overall this project is ${describeOverallStanding(
      attribution,
    )}.`,
  };
}

/**
 * The hours against lines nobody sized, as a line of the panel.
 *
 * Third, because it is the biggest hole the ranking can have and the one with
 * a fix. A scope list grows a row called "Client feedback" that nobody
 * estimates, three weeks of time goes against it, and not a minute of that can
 * be called an overrun of anything — the work is real, the hours are real, and
 * there is no number saying how many of them were the plan.
 *
 * The note names the count as well as the hours, because the two sizes of this
 * problem call for different things. One unsized line with half a day on it is
 * a row to go and size; six of them holding three quarters of the project is a
 * scope list that was never written down properly, and no ranking will fix it.
 *
 * `deliverablesHave` is the scope summary's phrasing for exactly this count, so
 * the caveat here and the one on the scope tab agree about how to say it.
 */
export function unsizedFigure(attribution: OverageAttribution): PanelFigure {
  return {
    label: "Against unsized lines",
    value: formatMinutes(attribution.unsizedMinutes),
    note: `${deliverablesHave(
      attribution.unestimatedCount,
    )} no estimate, so these hours cannot be called an overrun of anything. Sizing those lines is what would bring them into the ranking above.`,
  };
}

/**
 * The hours against the project itself rather than any line, as a line of the
 * panel.
 *
 * Last, because it is the figure the ranking has least to say about: there is
 * no deliverable to attribute it to and nothing on the scope list to go and
 * fix. The call, the invoicing, the afternoon of email — real work, outside
 * the agreement's accounting of itself.
 *
 * `AGAINST_NO_DELIVERABLE_LABEL` is the rollup's own fourth figure's label,
 * imported rather than repeated. A reader who scrolls from one panel to the
 * other should find the same words over the same number rather than wondering
 * whether two figures are two things, and a copied string is how that stops
 * being so.
 *
 * The note says what to do about it, which is attribute as you log rather than
 * go back and reattribute: this figure is history, and the only version of it
 * anybody can improve is next month's.
 */
export function unattributedFigure(
  attribution: OverageAttribution,
): PanelFigure {
  return {
    label: AGAINST_NO_DELIVERABLE_LABEL,
    value: formatMinutes(attribution.unattributedMinutes),
    note: "Logged against the project itself, so there is no line to hold it against. Attributing entries as they are logged is what keeps this figure small.",
  };
}

/**
 * The panel's figures, in the order they are read.
 *
 * The overrun first, because it is the answer. Then the three buckets it
 * cannot speak for, each only when it holds something: a row reading "None"
 * states a fact, and three of them under every clean project would teach a
 * reader to stop looking at the column — the headline's own note already says
 * the ranking accounts for all of it in exactly that case, which is the same
 * news in the place somebody is already reading.
 *
 * That gate is the only thing deciding it, which is why the three values are
 * `formatMinutes` outright. A spelling of nought to go underneath — "None", as
 * the rollup's own cells carry — would be a second answer to the same question
 * in the same file, and a safety net into the layout the paragraph above
 * argues against: drop the gate by accident and the panel would quietly grow
 * the three empty rows rather than break.
 *
 * The order among the three is by how much a reader can do about them:
 * unspent estimate explains the arithmetic, unsized lines are a thing to go and
 * fix, and time against no deliverable is a habit to change. None of the three
 * is a defect, which is why they are figures rather than caveats.
 *
 * One array rather than four calls from the panel, so the order is a decision
 * made once in the place that explains it — the arrangement `rollupFigures`
 * and `scopeSummaryFigures` keep, and these render through the same row.
 */
export function overageFigures(
  attribution: OverageAttribution,
): PanelFigure[] {
  const figures = [overrunFigure(attribution)];
  if (attribution.absorbedMinutes > 0) {
    figures.push(absorbedFigure(attribution));
  }
  if (attribution.unsizedMinutes > 0) figures.push(unsizedFigure(attribution));
  if (attribution.unattributedMinutes > 0) {
    figures.push(unattributedFigure(attribution));
  }
  return figures;
}

/**
 * The table's rows, in the order the ranking put them.
 *
 * One call for the panel, beside `overageFigures` and `overageProblems`, so
 * all three of the panel's derivations read the same way and the component is
 * a map of one over the other and nothing else.
 *
 * It takes the attribution rather than the lines and a rate, which is the
 * point: the rate on the record is the rate those lines were priced at, so a
 * row cannot be built with a different one. A panel holding both could pass
 * the wrong rate and every amount in the column would be wrong by a factor
 * nobody could see, since the hours beside them would still be right.
 */
export function overageRows(attribution: OverageAttribution): OverageRow[] {
  return attribution.ranked.map((line) => overageRow(line, attribution.rate));
}

/**
 * The line above the table: how much of the scope list is in it, and what
 * order it is in.
 *
 * The count first, because it is the figure that frames everything under it.
 * Two lines of nineteen going over is an engagement with two problems; eleven
 * of nineteen is an engagement whose estimates were written in an afternoon,
 * and the top row means something different in each case.
 *
 * Then the order, stated rather than left to be inferred. A reader who does not
 * know a table is sorted will read the first row as the first row rather than
 * as the worst, and this is the one table in the app that *is* sorted — the
 * rollup next door deliberately keeps the agreed order, which makes saying so
 * here more necessary rather than less.
 *
 * Why the order is in minutes is worth the clause it costs: a reader looking at
 * a money column and a ranking will assume the ranking follows the money, and
 * on an unrated project every one of those amounts is missing while the order
 * still holds.
 *
 * The scope list of one gets its own sentence. "One of the 1 deliverables" is
 * the kind of phrasing that makes a reader distrust everything around it.
 */
export function describeOverageTable(
  attribution: OverageAttribution,
): string {
  const order =
    "Worst first, by how far each line ran past its estimate — the order is in hours, so it reads the same way on a project with no rate.";
  const over = attribution.ranked.length;

  if (attribution.lineCount === 1) {
    return `The only deliverable on the scope list has gone past what it was sized at. ${order}`;
  }
  const counted =
    over === 1
      ? `One of the ${attribution.lineCount} deliverables on the scope list has gone past what it was sized at.`
      : `${over} of the ${attribution.lineCount} deliverables on the scope list have gone past what they were sized at.`;
  return `${counted} ${order}`;
}

/**
 * Why a line nobody has touched may be sitting at the top of the ranking, when
 * one is.
 *
 * A negative estimate. Nothing in the app writes one — the estimate field
 * refuses it — so the row was written straight to the database, and nothing
 * here repairs it: a line sized at minus two hours with nothing logged against
 * it has a variance of plus two hours, which this panel reads as two hours of
 * overrun and will rank accordingly.
 *
 * The consequence is worse here than on the rollup next door, which is why the
 * sentence is its own rather than borrowed. There a bad row is one confusing
 * cell among nineteen in the order the scope was agreed; here it can be the
 * top row, the largest share, and the line somebody takes into a conversation
 * with a client.
 *
 * Counted off the lines rather than inferred from the figures, for the reason
 * `describeNegativeEstimates` gives: a cancelling pair hides in every total.
 * It points at the scope list, because that is where the row is visible and
 * where it can be fixed.
 */
export function describeBackwardsEstimates(
  attribution: OverageAttribution,
): string | null {
  if (attribution.negativeEstimateCount === 0) return null;
  return `${deliverablesHave(
    attribution.negativeEstimateCount,
  )} an estimate below zero, so this ranking may be led by a line nobody has worked on — sized below nothing, a line reads as over before a minute is logged against it. The form will not accept one, so the row was written straight to the database; the scope list shows which.`;
}

/**
 * Why every amount on the panel reads as a saving, when they do.
 *
 * A rate below zero. `lib/rates.ts` values an hour at it without complaint and
 * `burnedCents` multiplies through, so the hours in the ranking stay correct
 * and every amount beside them comes out negative — and a column of negative
 * money reads as a credit, which is the exact opposite of what the row is
 * saying. This is the one panel in the app that prices an overrun per
 * deliverable, so it is the one where the inversion is most likely to be acted
 * on.
 *
 * Its own sentence rather than `describeNegativeRate` borrowed from the burn
 * panel, because the damage here is narrower and saying otherwise would be
 * worse than saying nothing: there, every figure on the panel inverts; here,
 * the durations are untouched and only the money turns round. A reader told
 * the whole panel is nonsense would stop reading a ranking that is still true.
 *
 * `describeRateBasis` names the rate and which row holds it, as on the burn
 * panel, because the fix is on one of two different pages.
 */
export function describeInvertedRate(
  attribution: OverageAttribution,
): string | null {
  if (!isNegativeRate(attribution.rate)) return null;
  return `The hours are valued at ${describeRateBasis(
    attribution.rate,
  )}, which no form in the app will accept, so the row was edited directly. The durations in this ranking are sound and the amounts beside them are not: at a rate below zero an overrun prices as a credit, so the worst line reads as the biggest saving.`;
}

/**
 * Why the buckets do not add up to the project's variance, when they do not.
 *
 * Time attributed to a line this page was not given — the scope list and the
 * time list read a moment apart, with a deliverable added or dropped between
 * them. It should never happen, and when it does the minutes are in no bucket
 * here at all: not an overrun, because there is no estimate they were measured
 * against; not unsized, because the line they point at is not on this list; not
 * unattributed, because they do have a line. They are in the project's logged
 * total on the rollup above and nowhere on this panel, so without a sentence
 * the figures are simply short by that much — which is worse than the stale
 * read that caused it, because a reader would conclude the arithmetic is wrong.
 *
 * It says exactly that, rather than claiming the figures hold them. The
 * reconciliation does count them — they are in the share the headline admits it
 * cannot explain, and in the net the unspent figure quotes — but no figure a
 * reader can see has them in its value, and a caveat that said otherwise would
 * send somebody looking for a number that is not there.
 *
 * Which figures upstream still carry them is worth naming precisely, because a
 * reader reconciling the two panels will take the sentence at its word. Two of
 * the rollup's do: its logged total, which is every entry whatever it points
 * at, and its figure against the estimate, which is that same total less what
 * the scope list was sized at. Naming only the first would send somebody to
 * reconcile against the second believing it stray-free, and they would come
 * away with this panel's arithmetic looking wrong by exactly the stray figure.
 *
 * And it stops short of claiming the stray minutes are the whole of that gap,
 * because they are not: the hours against no deliverable are outside the rows
 * for the same reason and are ordinarily the larger half. A sentence that said
 * "this is why those two disagree with their rows" would be wrong on every
 * project that has both, and wrong in the direction that sends a reader
 * looking for an arithmetic error — which is the thing this caveat exists to
 * stop.
 *
 * It ends with `READ_A_MOMENT_APART`, the rollup's own closing sentence: the
 * same reading in the same words, because the two panels are drawn from two
 * readings of the same pair of lists and either can be the stale one.
 */
export function describeStrayTime(
  attribution: OverageAttribution,
): string | null {
  if (attribution.unmatchedMinutes === 0) return null;
  return `${describeStrayMinutes(
    attribution.unmatchedMinutes,
  )}, so no figure above holds it and no row below accounts for it. The rollup's logged total still includes it, and so does the rollup's figure against the estimate, because both are taken over every entry rather than summed from the rows — this figure and the hours against no deliverable are what those two hold and the rows do not. ${READ_A_MOMENT_APART}`;
}

/**
 * Everything wrong with this attribution that a reader needs told, in the
 * order they would meet it.
 *
 * In the order of what they damage. The backwards estimate first, because it
 * decides which rows are in the table at all and in what order. The inverted
 * rate second, because it turns one column of a table whose rows are sound.
 * The stray time last, because it leaves every figure correct and merely
 * short. All three are about how to read the figures rather than about the
 * project, and all three are almost always absent — an array, so the panel
 * renders what there is without asking which.
 *
 * Gathered here rather than in the component because deciding what counts as a
 * problem is a rule about the data, and the panel's job is to set the type.
 */
export function overageProblems(attribution: OverageAttribution): string[] {
  return [
    describeBackwardsEstimates(attribution),
    describeInvertedRate(attribution),
    describeStrayTime(attribution),
  ].filter((problem): problem is string => problem !== null);
}

/**
 * What the whole panel is and is not, said once underneath it.
 *
 * The money column makes this necessary in a way the rollup's closing sentence
 * was not. An amount in dollars beside a deliverable invites exactly one
 * reading — that this is what the line has cost the engagement over and above
 * what it was sold for — and that is not what the figure is. It is the overrun
 * priced at the rate the hours bill at, which says what the extra work was
 * worth and nothing at all about whether the contract could absorb it. A
 * project can be eleven hours past its estimates and comfortably inside its
 * price, because the quote had margin in it; another can be dead on its
 * estimates and over its contract, because the estimates were optimistic when
 * the price was agreed.
 *
 * So it ends by saying where the other question is answered, the arrangement
 * `ROLLUP_IS_HOURS_ONLY` has: the overview tab sets these same hours against
 * the contract value, and a reader who has just been shown a priced overrun
 * should be told in the same breath which figure is the one about the money
 * they agreed.
 *
 * One sentence under everything rather than a caveat on each row, the same
 * arrangement the rollup and the scope summary keep.
 */
export const OVERAGE_IS_AGAINST_ESTIMATES =
  "These amounts are the overrun priced at the project's rate, not the amount the contract is over. An estimate is a guess made before the work started, so a line past it is somewhere to look rather than something to answer for — and whether the overrun matters depends on what the project was agreed for. The Overview tab sets these same hours against the contract value.";
