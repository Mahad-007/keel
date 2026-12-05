import { beforeEach, describe, expect, it } from "vitest";

import { createClient } from "@/lib/data/clients";
import {
  createDeliverable,
  scopeLinesByProject,
  setDeliverableStatus,
} from "@/lib/data/deliverables";
import {
  recordProjectAlert,
  standingAlertsByProject,
} from "@/lib/data/project-alerts";
import { createProject, listProjectsWithClient } from "@/lib/data/projects";
import { createTimeEntry, timeTotalsByProject } from "@/lib/data/time-entries";
import type { Database } from "@/lib/db";
import { createTestDb } from "@/lib/db/testing";
import { PORTFOLIO_STATUS } from "@/lib/health/route";
import { MINUTES_PER_HOUR } from "@/lib/minutes";

import { weeklyDigestFrom } from "./build";
import { renderDigest } from "./render";

/**
 * The digest over a studio a database actually holds.
 *
 * The pure tests say what a digest is given rows, and what the renderings say
 * given a digest. Neither can say that the message a reader receives is about
 * their own projects: the hours are totalled in SQL and grouped by an id, the
 * scope lines come off another table grouped by the same id, the rate comes
 * through a join with the client, and the warning on record comes off a
 * fourth query keyed by the same id again.
 *
 * So this is the whole path, in one call per test — four queries, two builds
 * and two renderers — ending in the bytes somebody would be sent. The failure
 * it exists to catch is the one that is silent on both sides of it: a message
 * that reads correctly and has filed one engagement's hours against another's
 * contract.
 */

let db: Database;
/** A client who bills at $100/hr, so an hour is a round $100. */
let clientId: string;

beforeEach(async () => {
  db = await createTestDb();
  const client = await createClient(
    { name: "Harbour Works", defaultRateCents: 10_000 },
    db,
  );
  clientId = client.id;
});

/** An active engagement at the client's rate, priced as given. */
async function activeProject(
  name: string,
  contractValueCents: number,
): Promise<string> {
  const project = await createProject(
    { clientId, name, status: PORTFOLIO_STATUS, contractValueCents },
    db,
  );
  return project.id;
}

/** Whole hours logged against a project, as one stretch of work. */
async function logHours(projectId: string, hours: number): Promise<void> {
  await createTimeEntry(
    {
      projectId,
      minutes: hours * MINUTES_PER_HOUR,
      workedOn: "2026-12-01",
      note: "work",
    },
    db,
  );
}

/** A ten-hour line of scope, done or not. */
async function scopeLine(
  projectId: string,
  title: string,
  done: boolean,
): Promise<void> {
  const line = await createDeliverable(
    { projectId, title, estimatedMinutes: 10 * MINUTES_PER_HOUR },
    db,
  );
  if (done) await setDeliverableStatus(line.id, line.status, "done", db);
}

/** The digest for the week before a day, read off the database. */
async function digestOn(today: string) {
  const [projects, totals, lines, records] = await Promise.all([
    listProjectsWithClient({ status: PORTFOLIO_STATUS }, db),
    timeTotalsByProject(db),
    scopeLinesByProject(db),
    standingAlertsByProject(db),
  ]);

  return weeklyDigestFrom(projects, totals, lines, records, today);
}

describe("weeklyDigestFrom over a real studio", () => {
  it("reports an overspent project nobody has been told about", async () => {
    const projectId = await activeProject("Site rebuild", 1_000_000);
    await logHours(projectId, 120);
    await scopeLine(projectId, "Design", true);
    await scopeLine(projectId, "Build", false);

    const digest = await digestOn("2026-12-07");

    expect(digest.projectsConsidered).toBe(1);
    expect(digest.findings).toBe(1);
    expect(digest.entries).toHaveLength(1);

    const [entry] = digest.entries;
    expect(entry.projectId).toBe(projectId);
    expect(entry.projectName).toBe("Site rebuild");
    expect(entry.clientName).toBe("Harbour Works");
    expect(entry.movement).toBe("raised");
    expect(entry.burnedCents).toBe(1_200_000);
    expect(entry.loggedMinutes).toBe(120 * MINUTES_PER_HOUR);
  });

  it("files each engagement's hours against its own contract", async () => {
    // The failure this whole file exists for: two projects, one client, four
    // queries keyed by id, and a message that would read correctly either way.
    const overspent = await activeProject("Site rebuild", 500_000);
    const comfortable = await activeProject("Microsite", 2_000_000);
    await logHours(overspent, 80);
    await logHours(comfortable, 10);
    await scopeLine(overspent, "Build", false);
    await scopeLine(comfortable, "Build", false);

    const digest = await digestOn("2026-12-07");

    expect(digest.projectsConsidered).toBe(2);
    expect(digest.entries.map((entry) => entry.projectName)).toEqual([
      "Site rebuild",
    ]);
    expect(digest.entries[0].burnedCents).toBe(800_000);
    expect(digest.entries[0].contractValueCents).toBe(500_000);
  });

  it("reads the warning on record as the history of the line", async () => {
    const projectId = await activeProject("Checkout flow", 1_000_000);
    await logHours(projectId, 120);
    await scopeLine(projectId, "Build", false);
    await recordProjectAlert(
      {
        projectId,
        reading: { band: "watch", reason: "contract-nearly-spent" },
        on: "2026-12-02",
      },
      db,
    );

    const digest = await digestOn("2026-12-07");
    const [entry] = digest.entries;

    expect(entry.movement).toBe("worsened");
    expect(entry.recordedBand).toBe("watch");
    expect(entry.recordedReason).toBe("contract-nearly-spent");
    expect(entry.firstReportedOn).toBe("2026-12-02");
    expect(entry.firstReportedInWeek).toBe(true);
    expect(digest.firstReportedInWeek).toBe(1);
  });

  it("renders a studio's own names into both parts of the message", async () => {
    const projectId = await activeProject("Site rebuild", 1_000_000);
    await logHours(projectId, 120);
    await scopeLine(projectId, "Build", false);

    const rendered = renderDigest(await digestOn("2026-12-07"), "");

    for (const part of [rendered.html, rendered.text]) {
      expect(part).toContain("Site rebuild");
      expect(part).toContain("Harbour Works");
      expect(part).toContain("$12,000.00");
    }
    expect(rendered.html).toContain(`href="/projects/${projectId}"`);
    expect(rendered.text).toContain(`/projects/${projectId}`);
  });

  it("produces a digest for a studio with no projects at all", async () => {
    const rendered = renderDigest(await digestOn("2026-12-07"));

    expect(rendered.html).toContain("No active projects.");
    expect(rendered.text).toContain("No active projects.");
  });
});
