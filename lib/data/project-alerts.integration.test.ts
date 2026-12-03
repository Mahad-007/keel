import { beforeEach, describe, expect, it } from "vitest";

import { countWarnings } from "@/lib/alerts/sweep";
import type { Database } from "@/lib/db";
import { createTestDb } from "@/lib/db/testing";
import { PORTFOLIO_STATUS } from "@/lib/health/route";

import { createClient } from "./clients";
import { createDeliverable } from "./deliverables";
import {
  getProjectAlert,
  listProjectAlerts,
  sweepProjectAlerts,
} from "./project-alerts";
import { createProject, transitionProject, updateProject } from "./projects";
import { createTimeEntry } from "./time-entries";

/**
 * A sweep over rows a database actually holds.
 *
 * `lib/alerts/sweep.test.ts` says what the rules come to given rows and
 * records. `project-alerts.test.ts` says what each write does to the table.
 * Neither can say that running the sweep twice on one day stays quiet the
 * second time, because that is a statement about the whole path: three studio
 * reads, a portfolio, six rules and an upsert, with the record written by the
 * first run being the thing the second one is suppressed against.
 *
 * Which is the milestone. Everything else here is machinery; this is the
 * behaviour somebody asked for.
 */

let db: Database;
/** A client who bills at $100/hr by default, so an hour is a round $100. */
let clientId: string;

beforeEach(async () => {
  db = await createTestDb();
  clientId = (
    await createClient(
      { name: "Harbour Works", defaultRateCents: 10_000 },
      db,
    )
  ).id;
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

/** `hours` hours of work on one day, at the project's resolved rate. */
async function logHours(projectId: string, hours: number): Promise<void> {
  await createTimeEntry(
    { projectId, minutes: hours * 60, workedOn: "2026-11-20" },
    db,
  );
}

/** A scope list of `total` ten-hour lines, `done` of them delivered. */
async function agreeScope(
  projectId: string,
  total: number,
  done: number,
): Promise<void> {
  for (let index = 0; index < total; index += 1) {
    await createDeliverable(
      {
        projectId,
        title: `Line ${index + 1}`,
        estimatedMinutes: 600,
        status: index < done ? "done" : "pending",
      },
      db,
    );
  }
}

/** $8,000 of a $10,000 contract burned for a quarter of the work. */
async function overScopeProject(name: string): Promise<string> {
  const id = await activeProject(name, 1_000_000);
  await logHours(id, 80);
  await agreeScope(id, 4, 1);
  return id;
}

describe("sweeping a studio's warnings", () => {
  it("records the first warning about an over-scope project", async () => {
    const id = await overScopeProject("Site rebuild");

    const sweep = await sweepProjectAlerts("2026-12-02", undefined, db);

    expect(countWarnings(sweep.decisions)).toBe(1);
    const row = await getProjectAlert(id, db);
    expect(row?.band).toBe("over");
    expect(row?.firstWarnedOn).toBe("2026-12-02");
  });

  it("says nothing the second time it runs on the same day", async () => {
    await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-12-02", undefined, db);

    const again = await sweepProjectAlerts("2026-12-02", undefined, db);

    expect(countWarnings(again.decisions)).toBe(0);
    expect(again.decisions[0].decision.outcome).toBe("suppress");
  });

  it("says nothing on any of the next thirteen mornings", async () => {
    await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-11-25", undefined, db);

    for (const day of ["2026-11-26", "2026-12-01", "2026-12-08"]) {
      expect(countWarnings((await sweepProjectAlerts(day, undefined, db)).decisions))
        .toBe(0);
    }
  });

  it("repeats the warning once the fortnight is up", async () => {
    const id = await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-11-25", undefined, db);

    const sweep = await sweepProjectAlerts("2026-12-09", undefined, db);

    expect(sweep.decisions[0].decision.outcome).toBe("remind");
    const row = await getProjectAlert(id, db);
    expect(row?.firstWarnedOn).toBe("2026-11-25");
    expect(row?.lastWarnedOn).toBe("2026-12-09");
    expect(row?.warnedCount).toBe(2);
  });

  it("warns again when the verdict gets worse", async () => {
    const id = await activeProject("Site rebuild", 1_000_000);
    await logHours(id, 85);
    await agreeScope(id, 4, 3);
    await sweepProjectAlerts("2026-12-02", undefined, db);
    expect((await getProjectAlert(id, db))?.band).toBe("watch");

    await logHours(id, 40);
    const sweep = await sweepProjectAlerts("2026-12-03", undefined, db);

    expect(sweep.decisions[0].decision.outcome).toBe("restate");
    expect((await getProjectAlert(id, db))?.band).toBe("over");
  });

  it("takes the record down once the project recovers", async () => {
    const id = await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-12-02", undefined, db);

    // A re-negotiated price trebling the contract brings the burn inside it.
    await updateProject(id, { contractValueCents: 3_000_000 }, db);

    const sweep = await sweepProjectAlerts("2026-12-03", undefined, db);

    expect(sweep.decisions[0].decision.outcome).toBe("withdraw");
    expect(await getProjectAlert(id, db)).toBeNull();
  });

  it("holds the record when the price comes off a flagged project", async () => {
    const id = await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-11-25", undefined, db);

    // Not a recovery: the hours are still logged and the work is still over.
    // There is simply no price left to measure them against, so the burn
    // cannot be read and the verdict is withheld.
    await updateProject(id, { contractValueCents: 0 }, db);
    const sweep = await sweepProjectAlerts("2026-12-03", undefined, db);

    expect(sweep.decisions[0].decision.outcome).toBe("hold");
    const row = await getProjectAlert(id, db);
    expect(row?.firstWarnedOn).toBe("2026-11-25");
    expect(row?.lastWarnedOn).toBe("2026-11-25");
    expect(row?.warnedCount).toBe(1);
  });

  it("warns again, rather than afresh, once the price is put back", async () => {
    const id = await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-11-25", undefined, db);
    await updateProject(id, { contractValueCents: 0 }, db);
    await sweepProjectAlerts("2026-12-03", undefined, db);

    // The record stood through the gap, so the fortnight is counted from the
    // warning that was actually given rather than from a first warning raised
    // against a row the earlier one had been deleted from.
    await updateProject(id, { contractValueCents: 1_000_000 }, db);
    const sweep = await sweepProjectAlerts("2026-12-09", undefined, db);

    expect(sweep.decisions[0].decision.outcome).toBe("remind");
    expect((await getProjectAlert(id, db))?.firstWarnedOn).toBe("2026-11-25");
  });

  it("leaves a paused project's record standing rather than withdrawing it", async () => {
    const id = await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-12-02", undefined, db);

    await transitionProject(id, "paused", {}, db);
    const sweep = await sweepProjectAlerts("2026-12-03", undefined, db);

    expect(sweep.decisions).toEqual([]);
    expect(await getProjectAlert(id, db)).not.toBeNull();
  });

  it("warns about each flagged engagement separately", async () => {
    await overScopeProject("Site rebuild");
    await overScopeProject("Rebrand");
    const fine = await activeProject("Brochure", 1_000_000);
    await logHours(fine, 30);
    await agreeScope(fine, 4, 1);

    const sweep = await sweepProjectAlerts("2026-12-02", undefined, db);

    expect(sweep.decisions).toHaveLength(3);
    expect(countWarnings(sweep.decisions)).toBe(2);
    expect(await listProjectAlerts(db)).toHaveLength(2);
  });

  it("dates every record it writes to the day it was given", async () => {
    await overScopeProject("Site rebuild");
    await overScopeProject("Rebrand");

    const sweep = await sweepProjectAlerts("2026-12-02", undefined, db);

    expect(sweep.on).toBe("2026-12-02");
    for (const row of await listProjectAlerts(db)) {
      expect(row.firstWarnedOn).toBe("2026-12-02");
    }
  });

  it("refuses a sweep day that is a moment rather than a date", async () => {
    await expect(
      sweepProjectAlerts("2026-12-02T09:00:00.000Z", undefined, db),
    ).rejects.toThrow(/calendar date/);
  });

  it("repeats at whatever interval the rules set", async () => {
    await overScopeProject("Site rebuild");
    await sweepProjectAlerts("2026-12-02", { remindAfterDays: 2 }, db);

    const sweep = await sweepProjectAlerts(
      "2026-12-04",
      { remindAfterDays: 2 },
      db,
    );

    expect(sweep.decisions[0].decision.outcome).toBe("remind");
  });
});
