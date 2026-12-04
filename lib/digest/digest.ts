import type { RiskBand } from "@/lib/health/band";
import type { Week } from "@/lib/time/week";

import type { DigestEntry } from "./entry";
import type { DigestMovement } from "./movement";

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
  /** How many of them were first reported inside the week being covered. */
  readonly firstReportedInWeek: number;
};
