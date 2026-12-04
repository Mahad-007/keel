import type { RiskBand } from "@/lib/health/band";
import type { CreepBlindSpot, CreepReason } from "@/lib/scope-creep";

import type { DigestMovement } from "./movement";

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
