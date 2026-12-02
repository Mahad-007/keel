import { eq } from "drizzle-orm";

import { db, type Database } from "@/lib/db";
import { projectAlerts, type ProjectAlert } from "@/lib/db/schema";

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
