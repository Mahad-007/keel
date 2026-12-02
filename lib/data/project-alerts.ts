import { eq, sql } from "drizzle-orm";

import {
  clearsTheRecord,
  recordsTheWarning,
} from "@/lib/alerts/outcome";
import type { AlertReading } from "@/lib/alerts/reading";
import type { AlertDecision } from "@/lib/alerts/rules";
import { db, type Database } from "@/lib/db";
import { projectAlerts, type ProjectAlert } from "@/lib/db/schema";
import { newId } from "@/lib/id";

import { calendarDate, flaggedBand, requiredText } from "./fields";

/**
 * Data access for `project_alerts`: the warning standing against each project.
 *
 * Plain async functions, one optional database handle each, and nothing
 * outside this file touches Drizzle for a warning. The table is written one
 * way, cleared one way and read two ways, which is the shape of the milestone:
 * record what was said, take it down when it stops being true, and read back
 * either one project's record or the whole studio's.
 *
 * None of the rules are here. `lib/alerts/` decides what today's reading does
 * to a record and this applies it, the same division `lib/burn.ts` keeps from
 * `lib/data/burn-snapshots.ts`. What this file owns is the columns and what
 * happens when a project is warned about twice.
 */

/**
 * The warning on record against one project, or nothing.
 *
 * Null rather than a thrown error for a project with no record, because that
 * is the ordinary case rather than a problem: most projects are not flagged,
 * and the absence is exactly the reading `decideAlert` needs to raise a first
 * warning.
 *
 * Nothing checks that the project exists. A project that does not exist has no
 * record either, and the two answer the same way — which is right, because the
 * caller is asking what is on file and not whether the engagement is real.
 */
export async function getProjectAlert(
  projectId: string,
  database: Database = db,
): Promise<ProjectAlert | null> {
  const [row] = await database
    .select()
    .from(projectAlerts)
    .where(eq(projectAlerts.projectId, projectId))
    .limit(1);

  return row ?? null;
}

/**
 * What recording a warning needs: the project, what was said, and the day.
 *
 * The reading and the day are separate arguments because they are separate
 * facts, unlike `NewBurnSnapshotInput` where the day is part of the point. A
 * burn reading dated to the wrong day is not a reading of anything; a warning
 * is a warning whichever day it was given on, and the day is when somebody was
 * told.
 *
 * `on` is passed in rather than read from the clock here, for the reason
 * `decideAlert` takes `today`: a sweep across a studio has to be able to say
 * that the hundred records it wrote were all written as of the same day, and a
 * function that asked the clock per row could straddle midnight.
 */
export type NewProjectAlertInput = {
  /** The project being warned about. Must already exist. */
  readonly projectId: string;
  /** What is being said about it: the band and the comparison behind it. */
  readonly reading: AlertReading;
  /** The day the warning is being given on, as a calendar date. */
  readonly on: string;
};

/**
 * The columns a warning writes, guarded.
 *
 * The band goes through `flaggedBand` rather than straight to the column.
 * `RiskBand` has five values and only two of them are findings, so the type
 * alone would let a sweep store "healthy" as a standing warning — a row that
 * suppresses nothing, reads as a flag everywhere it is counted, and would have
 * to be reasoned about by every later caller.
 *
 * Both days are the same day on a first write, and that is not a redundancy:
 * `first_warned_on` is the column the upsert below refuses to move, so it is
 * the one that still says when this ran of warnings began after a dozen
 * repeats.
 *
 * `warnedCount` starts at one rather than nought. The row exists because a
 * warning was given, so nought would be a record of no warnings, and the
 * sentence under a row would read "warned 0 times" on the day it was raised.
 */
function projectAlertValues(
  input: NewProjectAlertInput,
): typeof projectAlerts.$inferInsert {
  const on = calendarDate(input.on, "warning day");

  return {
    id: newId("alr"),
    projectId: requiredText(input.projectId, "warning project"),
    band: flaggedBand(input.reading.band, "warning band"),
    reason: input.reading.reason,
    firstWarnedOn: on,
    lastWarnedOn: on,
    warnedCount: 1,
  };
}

/**
 * What a repeated warning takes from the warning that repeated it, and what it
 * keeps.
 *
 * Three columns move and two do not, and the two are the point. `id` stays, so
 * the row is the same standing warning better informed rather than a new one —
 * the same reasoning `REFRESHED_FROM_THE_READING` keeps. `first_warned_on`
 * stays, because it is the only column that can still say when this run of
 * warnings began: a project warned about every fortnight since September would
 * otherwise read as having been flagged this morning, which is the opposite of
 * the news.
 *
 * `warned_count` is incremented in SQL off the stored row rather than
 * interpolated from a value the caller read earlier. Two sweeps racing would
 * otherwise both read two and both write three, and a count that loses
 * increments is a count nobody can quote.
 *
 * `band` and `reason` are read off `excluded` — SQLite's name for the row the
 * insert offered — rather than interpolated, so the same statement could
 * record several projects' warnings at once without setting every one of them
 * to whichever row the object was built from.
 */
const REPEATED_WARNING = {
  band: sql`excluded.band`,
  reason: sql`excluded.reason`,
  lastWarnedOn: sql`excluded.last_warned_on`,
  warnedCount: sql`${projectAlerts.warnedCount} + 1`,
};

/**
 * Records that a project was warned about today, and hands back the row.
 *
 * An upsert, because a project has one standing warning. A project flagged in
 * September and flagged again today has not acquired a second warning: it has
 * the same one, repeated, and the row says what was last said and how many
 * times. Two rows would be two things to suppress against, and whichever the
 * query read first would decide whether this morning's flag was news.
 *
 * It writes what it is told. Whether a warning should be given at all is
 * `decideAlert`'s judgement and `applyAlertDecision` is what applies it —
 * keeping them apart is what lets a sweep record a reminder and a restatement
 * through the same narrow write, and what lets this be tested without a
 * portfolio.
 *
 * Nothing checks that the project exists, because the foreign key does.
 */
export async function recordProjectAlert(
  input: NewProjectAlertInput,
  database: Database = db,
): Promise<ProjectAlert> {
  const [row] = await database
    .insert(projectAlerts)
    .values(projectAlertValues(input))
    .onConflictDoUpdate({
      target: projectAlerts.projectId,
      set: REPEATED_WARNING,
    })
    .returning();

  return row;
}

/**
 * Takes the record on a project down, and says whether there was one.
 *
 * A delete rather than a cleared column, because there is nothing to keep. The
 * row says what a project was last warned about; a project that is no longer
 * flagged was last warned about nothing, and a row saying that is a row every
 * read of the table has to skip. The history of flags belongs to Day 087's
 * audit log, not to a lookup whose whole job is to be fast and small.
 *
 * Taking it down is not tidiness. A stale record left behind after a recovery
 * would match the next genuine flag and `decideAlert` would suppress it, so
 * recovering once would buy a project permanent silence — which is the one
 * failure of this machinery nobody would notice, because its symptom is an
 * absence.
 *
 * Returns whether a record was taken down, so a sweep can report how many
 * projects came off the list. False for a project with no record and for a
 * project that does not exist: both had nothing standing against them, which
 * is the same answer to the question asked.
 */
export async function clearProjectAlert(
  projectId: string,
  database: Database = db,
): Promise<boolean> {
  const cleared = await database
    .delete(projectAlerts)
    .where(eq(projectAlerts.projectId, projectId))
    .returning({ id: projectAlerts.id });

  return cleared.length > 0;
}

/**
 * Every standing warning in the studio.
 *
 * One query rather than one per project, which is the read the health page
 * makes. A studio with forty open engagements would otherwise spend forty
 * round trips to learn which of its rows were news, and the page would get
 * slower the more work there was to worry about.
 *
 * Unscoped and unordered, because there is nothing to scope or order by: there
 * is one row per flagged project, the flagged projects are the few, and the
 * caller matches them to its own rows by id rather than reading them down a
 * page. The page does not get this cheaply by accident — the whole table is
 * the records that are standing, since a recovery takes its row down.
 *
 * Phase 8 is where this acquires an owner. Until then it reads the whole
 * table, which is the whole studio.
 */
export async function listProjectAlerts(
  database: Database = db,
): Promise<ProjectAlert[]> {
  return database.select().from(projectAlerts);
}

/**
 * The standing warnings, indexed by the project each is about.
 *
 * The shape every caller actually wants, because a record is only ever asked
 * for against a row that is already in hand: the health page holds a portfolio
 * and needs to know, per row, whether what it is about to say has been said.
 * A list would mean a linear scan per project, which is the quiet way a page
 * over forty engagements does sixteen hundred comparisons.
 *
 * The row satisfies `StandingAlert` structurally, so nothing is converted on
 * the way through. That is what the pure rules were written against a
 * structural type for: the record goes from the driver to `decideAlert`
 * without a mapping in between that could file one project's warning under
 * another.
 */
export async function standingAlertsByProject(
  database: Database = db,
): Promise<Map<string, ProjectAlert>> {
  const rows = await listProjectAlerts(database);
  return new Map(rows.map((row) => [row.projectId, row] as const));
}

/**
 * Applies what a decision came to: records the warning, takes the record
 * down, or does nothing at all.
 *
 * The one place the rules meet the table, and it is deliberately the narrowest
 * thing that could be: three branches over the predicates in
 * `lib/alerts/outcome.ts`, with no opinion of its own about which outcome
 * means what. A function here that decided anything would be a second
 * classifier, and it would be the one the database believed.
 *
 * `suppress` and `none` write nothing, which is the whole milestone. The
 * suppression is why the record is not refreshed on a quiet day: the row says
 * what was last *said*, so touching it on a reading nobody saw would push the
 * fortnight out by a day every day and a reminder would never arrive for a
 * studio that opens the page each morning.
 *
 * Returns the row if one was written, and null otherwise — which covers both a
 * record taken down and a reading nothing happened on. A caller that needs to
 * tell those apart has the decision in hand and should ask it, not this.
 *
 * `on` is the day the decision was made as of, which is the same day it was
 * made against. Passed through rather than read from the clock so a sweep over
 * a studio cannot straddle midnight and date half its records to yesterday.
 */
export async function applyAlertDecision(
  projectId: string,
  decision: AlertDecision,
  on: string,
  database: Database = db,
): Promise<ProjectAlert | null> {
  if (clearsTheRecord(decision.outcome)) {
    await clearProjectAlert(projectId, database);
    return null;
  }

  /*
    The reading is non-null on every outcome that records a warning —
    `decideAlert` reaches all three of them only from a flagged reading — but
    the type does not say so, and a cast here would be a claim that outlives
    whoever checked it. Treated as nothing to write instead, which is the safe
    direction: a warning that was not stored is repeated tomorrow, where a
    warning stored as a band nobody read would be suppressed for ever.
  */
  if (!recordsTheWarning(decision.outcome) || decision.reading === null) {
    return null;
  }

  return recordProjectAlert(
    { projectId, reading: decision.reading, on },
    database,
  );
}
