import { todaysReading, UNREADABLE } from "@/lib/alerts/reading";
import type { StandingAlert } from "@/lib/alerts/standing";
import { isAssessedBand, type RiskBand } from "@/lib/health/band";
import type { PortfolioRow } from "@/lib/health/row";
import { hasValuedBurn } from "@/lib/projects/burn-summary";
import type { CreepBlindSpot, CreepReason } from "@/lib/scope-creep";
import { isInWeek, type Week } from "@/lib/time/week";

import { classifyDigestMovement, type DigestMovement } from "./movement";

/**
 * One line of the digest: a project, what has happened to its standing, and
 * the figures behind it.
 *
 * Flat, and every field a number, a string or a code. That is the one
 * structural decision in this file and it is deliberate: a digest is a
 * *message*. It is generated once, for a week that is over, and then rendered
 * twice — Day 042 writes it as HTML and as plain text — so an entry carrying a
 * `BurnSummary` and a `CreepAssessment` would be two renderers each reaching
 * into objects built for a table, and a third reaching for a figure neither of
 * them bothered with.
 *
 * `PortfolioRow` is the other shape, and it is the right one for a page: it
 * nests the whole assessment because a reader who disagrees with a row clicks
 * through to the working. Nobody clicks through a digest. What is in it is
 * what the reader gets, so what is in it is decided here, once, by name.
 *
 * Nothing is formatted. The shares are fractions and the money is cents,
 * because this is still the pure half of the app and a digest whose figures
 * arrived as strings could not be counted, ranked or compared — and Day 042
 * needs the same number written two ways.
 */
export type DigestEntry = {
  /** The project the line is about, for the link a renderer builds. */
  readonly projectId: string;
  /** What the project is called. */
  readonly projectName: string;
  /** Whose engagement it is. */
  readonly clientName: string;
  /** What has happened to its standing since it was last reported. */
  readonly movement: DigestMovement;

  /** Where the project sits now, as the portfolio bands it. */
  readonly band: RiskBand;
  /** The worst comparison behind this week's verdict, or none it could name. */
  readonly reason: CreepReason | null;
  /** The first thing the verdict could not see, or nothing. */
  readonly blindSpot: CreepBlindSpot | null;

  /** What the engagement was agreed for, in cents. */
  readonly contractValueCents: number;
  /** What the hours come to at the resolved rate, or null if unvalued. */
  readonly burnedCents: number | null;
  /** Every minute logged against it, which is the figure behind the money. */
  readonly loggedMinutes: number;
  /** The share of the contract the burn has eaten, or null. */
  readonly consumedShare: number | null;
  /** The share of the estimated work that is done, or null. */
  readonly deliveredShare: number | null;
  /** Consumed less delivered, in share points of a fraction, or null. */
  readonly gap: number | null;

  /** The band the warning on record was given at, or null if none stands. */
  readonly recordedBand: RiskBand | null;
  /** The reason the warning on record named, or null. */
  readonly recordedReason: CreepReason | null;
  /** The day this project was first reported, or null if never. */
  readonly firstReportedOn: string | null;
  /** The day it was most recently reported, or null if never. */
  readonly lastReportedOn: string | null;
  /** How many warnings have been given about it, nought if never. */
  readonly reportedCount: number;
  /** Whether the warning on record was first given inside the digest week. */
  readonly firstReportedInWeek: boolean;
};

/**
 * Whether the warning on record was first given inside the week being
 * digested.
 *
 * The difference between "this went wrong last Tuesday" and "this has been
 * going wrong since September", which is the one thing a weekly message can
 * say that a live page cannot. A reader who sees four standing warnings needs
 * to know which of them started on their watch.
 *
 * False without a record, because nothing has been reported at all — a project
 * flagged for a month that nobody has ever pressed the button on has no first
 * report, in the week or out of it. The movement says that case separately,
 * and says it better: `raised` is "you have not been told about this before".
 *
 * String comparison through `isInWeek`, which `YYYY-MM-DD` makes safe and
 * which does not throw on a stored value that is not a date — a single odd
 * `first_warned_on` should cost one entry its "new this week" mark rather than
 * take down a digest over the whole studio.
 */
export function firstReportedInWeek(
  record: StandingAlert | null,
  week: Week,
): boolean {
  if (record === null) return false;
  return isInWeek(week, record.firstWarnedOn);
}

/**
 * One project's line in the digest, or nothing to report about it.
 *
 * The whole of an entry is assembled here, from one row and one record, so
 * every figure on a line is a reading of the same project at the same moment.
 * That is the discipline `portfolioRow` keeps and it matters more here: a
 * digest is read away from the app, with nothing to check it against, so a
 * line whose money came from one project and whose history came from another
 * is a line nobody could ever catch.
 *
 * Null for a project with nothing to say about it, which is most of a working
 * studio: healthy and never warned about, or not far enough along to assess
 * and never warned about. `classifyDigestMovement` owns that judgement and
 * this does not add to it — in particular it does not drop a project because
 * its figures went missing, which is the one absence that is news.
 *
 * `burnedCents` goes through `hasValuedBurn` rather than being copied, which
 * is the single most important line in this function. An unvalued burn is
 * honestly nought cents — minutes times a rate of nothing — and a digest that
 * mailed "$0.00 burned" beside eighty logged hours would be the most
 * reassuring thing this app could get wrong. Null says there is no figure, and
 * the minutes beside it say why anybody should care.
 *
 * The reason comes off the reading rather than off the assessment, which is
 * the other line worth pointing at. `alertReading` owns which comparison
 * speaks for a flagged project — the first of them, the classifier having put
 * them worst first — and the health page's alert column is written from that
 * choice. Reading `assessment.reasons[0]` here would be a second statement of
 * it, and the day the first narrowed its choice the digest and the page would
 * name different reasons for the same engagement.
 *
 * It is null for the two movements that have no reading: a project whose
 * figures could not be read has no verdict to have a reason, and a recovered
 * one has nothing left to explain. Both carry the recorded reason instead.
 *
 * The recorded band and reason are carried as well as this week's, because the
 * two movements that need them are the two where this week's verdict does not
 * speak for the entry. A recovered project reads `healthy` now; what the
 * reader wants is what it recovered *from*. An unreadable one has no verdict
 * at all; the record is the only thing that says what the warning was about.
 */
export function digestEntry(
  row: PortfolioRow,
  record: StandingAlert | null,
  week: Week,
): DigestEntry | null {
  const reading = todaysReading(row);
  const movement = classifyDigestMovement(reading, record);
  if (movement === null) return null;

  /*
    The warning this week would give, where there is one. `UNREADABLE` is a
    reading that could not be taken rather than a warning with fields missing,
    so it is turned back into an absence here instead of being carried into the
    entry for every later reader to know about.
  */
  const warning = reading === UNREADABLE ? null : reading;
  const { assessment, burn, project } = row;
  const [firstBlindSpot] = assessment.blindSpots;

  return {
    projectId: project.id,
    projectName: project.name,
    clientName: project.clientName,
    movement,

    band: row.band,
    reason: warning?.reason ?? null,
    blindSpot: firstBlindSpot ?? null,

    contractValueCents: project.contractValueCents,
    burnedCents: hasValuedBurn(burn) ? burn.burnedCents : null,
    loggedMinutes: burn.loggedMinutes,
    consumedShare: assessment.consumedShare,
    deliveredShare: assessment.deliveredShare,
    gap: assessment.gap,

    recordedBand: record?.band ?? null,
    recordedReason: record?.reason ?? null,
    firstReportedOn: record?.firstWarnedOn ?? null,
    lastReportedOn: record?.lastWarnedOn ?? null,
    reportedCount: record?.warnedCount ?? 0,
    firstReportedInWeek: firstReportedInWeek(record, week),
  };
}

/**
 * The band that speaks for an entry.
 *
 * Here rather than beside the comparator that sorts on it, because it is a
 * property of an entry and not of an order: the renderer that prints a band
 * against an unreadable or a recovered line needs the same answer, and it
 * should not have to import a ranking to get it.
 *
 * This week's verdict, where there is one. Where there is not — a project
 * whose price or rate went missing — the band on the record, because that is
 * the last thing anybody knew about it and it is what the warning standing
 * against it says. Ranking such an entry by its live band would file an
 * engagement last reported as over scope below every `watch` in the studio, on
 * the strength of a field somebody deleted.
 *
 * `isAssessedBand` is the portfolio's own rule for which bands carry a
 * verdict, asked rather than restated, so the entries read off a record and
 * the rows the health table prints a dash against are the same projects.
 *
 * A recovery keeps its live band, which is the whole reason the condition is
 * written this way round: `healthy` is a verdict, so it wins over the record,
 * and the good news sorts to the bottom where it belongs. Reaching for the
 * record there would rank every recovered project among the ones still in
 * trouble.
 *
 * It falls back to the live band when there is no record either. Not reachable
 * — an entry with no verdict and no record is a project with nothing to report
 * about it, and `digestEntry` answers null for those — but the alternative at
 * this spot is a band of null to rank, and the live band at least sorts
 * somewhere a reader can account for.
 */
export function digestEntryBand(entry: DigestEntry): RiskBand {
  if (isAssessedBand(entry.band)) return entry.band;
  return entry.recordedBand ?? entry.band;
}
