import { eq } from "drizzle-orm";

import type { AlertReading } from "@/lib/alerts/reading";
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
