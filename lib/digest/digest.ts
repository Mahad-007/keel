import type { StandingAlert } from "@/lib/alerts/standing";
import type { RiskBand } from "@/lib/health/band";
import { countByBand } from "@/lib/health/portfolio";
import type { PortfolioRow } from "@/lib/health/row";
import type { Week } from "@/lib/time/week";

import {
  countByMovement,
  countDigestFindings,
  countDigestNews,
  countFirstReportedInWeek,
} from "./counts";
import { digestEntry, type DigestEntry } from "./entry";
import { DIGEST_ENTRY_LIMIT, limitDigestEntries } from "./limit";
import type { DigestMovement } from "./movement";
import { rankDigestEntries } from "./rank";
import { digestWeek } from "./week";

/**
 * The weekly digest: what happened to the studio's engagements, for a week
 * that is over.
 *
 * Pure, and that is the reason it is here rather than in the data layer or in
 * the route that will mail it. A digest is the one thing this app produces
 * that nobody can check: it is read in a mail client, away from the figures,
 * by somebody who will act on it without opening anything. So the whole of it
 * — what is in it, what order it is in, what is counted and what is left out
 * — has to be decided by a function that can be handed a studio and asked.
 *
 * It is also the one thing that is generated rather than rendered. Every page
 * in this app is a reading of now, correct for as long as it is on screen. A
 * digest is a snapshot, and a snapshot of the wrong week is worse than no
 * digest at all.
 */

/**
 * A week of the studio, summarised.
 *
 * Nine fields, and they fall into three groups: which week this is about, what
 * the studio looks like, and what there is to say about it.
 *
 * The counts are over every entry the week produced, including the ones the
 * cap left out, because they are claims about the studio and not about the
 * message. "4 projects at risk" has to stay true of a studio with forty of
 * them, where `omittedEntries` is the field that says the list is short.
 *
 * Nothing is formatted and nothing is prose. Day 042 writes the same digest as
 * HTML and as plain text, and a digest carrying sentences would be one that
 * had already chosen the words both of them had to use.
 */
export type WeeklyDigest = {
  /** The week being reported on: the last complete one. */
  readonly week: Week;
  /** The day the digest was generated on, which is after the week it covers. */
  readonly generatedOn: string;

  /** How many active projects were looked at. */
  readonly projectsConsidered: number;
  /** How many of them are in each band, which is the shape of the studio. */
  readonly bands: Record<RiskBand, number>;

  /** The entries, worst first, capped at a dozen lines. */
  readonly entries: readonly DigestEntry[];
  /** How many entries ranked below the last listed one and were left out. */
  readonly omittedEntries: number;

  /** How many entries each movement came to, over every entry. */
  readonly movements: Record<DigestMovement, number>;
  /** How many of them are projects to worry about, over every entry. */
  readonly findings: number;
  /** How many of them say something the studio has not been told. */
  readonly news: number;
  /** How many still at risk were first reported inside the week covered. */
  readonly firstReportedInWeek: number;
};

/**
 * Every entry the week produced, ranked worst first and not yet capped.
 *
 * One entry per row that has something to say about itself, in the digest's
 * own order rather than the portfolio's. The rows arrive ranked by risk —
 * `buildPortfolio` ranks them — and that order is nearly right and not right:
 * a digest leads with news inside a band, and a portfolio has no idea what has
 * already been reported.
 *
 * Records are looked up by id and default to nothing, so a project with no
 * record is a first warning rather than a row that falls out of the digest.
 * Records naming a project that is not in the rows are ignored, and that is
 * the case worth being deliberate about: the rows are the *active* projects,
 * so a record against an engagement that has since been closed or paused is
 * exactly what this skips. `sweepAlerts` skips it for the same reason, and the
 * two have to agree — a digest reporting on a closed project would be a
 * warning about work that is finished, mailed to somebody who cannot act on
 * it.
 *
 * Exported because the counts are claims about all of these and the list is
 * capped, so there is no way to get back from a digest to the entries it was
 * counted from. A test that wants the thirteenth-worst project asks here.
 */
export function digestEntries(
  rows: readonly PortfolioRow[],
  records: ReadonlyMap<string, StandingAlert>,
  week: Week,
): DigestEntry[] {
  const entries = rows.flatMap((row) => {
    const entry = digestEntry(row, records.get(row.project.id) ?? null, week);
    return entry === null ? [] : [entry];
  });

  return rankDigestEntries(entries);
}

/**
 * The digest for the week before a given day.
 *
 * The one call anything outside this directory makes. Rows and records in, a
 * whole message's worth of decisions out, and every figure in it a reading of
 * the same studio at the same moment — which is the guarantee a mail cannot
 * offer any other way, because nobody reading it can check.
 *
 * `today` is a day rather than a clock, like every other figure in this app
 * counted in days. It decides the week, and a digest that read `new Date()`
 * could not be generated for last week in a test, could not be regenerated
 * after a failed send, and could straddle midnight halfway through and report
 * two different periods in one message.
 *
 * Takes the portfolio rows rather than reading them, for the reason the
 * portfolio takes its projects rather than deciding which ones to show: which
 * engagements a digest is about is a question about the studio — the active
 * ones — and it is answered by the query, in SQL, where it is cheap. A filter
 * here would be a second opinion applied after the rows had been read.
 *
 * The counts come off every entry and the list comes off the first twelve, in
 * that order, so a studio with forty projects in trouble is told it has forty
 * rather than being told it has twelve.
 */
export function buildWeeklyDigest(
  rows: readonly PortfolioRow[],
  records: ReadonlyMap<string, StandingAlert>,
  today: string,
  limit: number = DIGEST_ENTRY_LIMIT,
): WeeklyDigest {
  const week = digestWeek(today);
  const entries = digestEntries(rows, records, week);
  const { listed, omitted } = limitDigestEntries(entries, limit);

  return {
    week,
    generatedOn: today,

    projectsConsidered: rows.length,
    bands: countByBand(rows),

    entries: listed,
    omittedEntries: omitted,

    movements: countByMovement(entries),
    findings: countDigestFindings(entries),
    news: countDigestNews(entries),
    firstReportedInWeek: countFirstReportedInWeek(entries),
  };
}
