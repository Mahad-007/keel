import { beforeEach, describe, expect, it } from "vitest";

import { UNREADABLE, type AlertReading } from "@/lib/alerts/reading";
import { decideAlert } from "@/lib/alerts/rules";
import type { Database } from "@/lib/db";
import { createTestDb } from "@/lib/db/testing";

import { createClient } from "./clients";
import {
  applyAlertDecision,
  clearProjectAlert,
  getProjectAlert,
  listProjectAlerts,
  recordProjectAlert,
  standingAlertsByProject,
} from "./project-alerts";
import { createProject, deleteProject } from "./projects";

let db: Database;
let projectId: string;

/** The warning an over-scope project produces. */
const OVER: AlertReading = { band: "over", reason: "contract-overspent" };

/** The warning a project nearing its contract produces. */
const WATCH: AlertReading = { band: "watch", reason: "contract-nearly-spent" };

beforeEach(async () => {
  db = await createTestDb();
  const clientId = (await createClient({ name: "Harbour Co" }, db)).id;
  projectId = (await createProject({ clientId, name: "Site rebuild" }, db)).id;
});

describe("getProjectAlert", () => {
  it("answers nothing for a project nobody has warned about", async () => {
    expect(await getProjectAlert(projectId, db)).toBeNull();
  });

  it("answers nothing for a project that does not exist", async () => {
    expect(await getProjectAlert("prj_nope", db)).toBeNull();
  });

  it("reads back the warning that was recorded", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);

    const row = await getProjectAlert(projectId, db);

    expect(row?.band).toBe("over");
    expect(row?.reason).toBe("contract-overspent");
  });
});

describe("recordProjectAlert", () => {
  it("stores the warning and hands back the saved row", async () => {
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );

    expect(row.id).toMatch(/^alr_/);
    expect(row.projectId).toBe(projectId);
    expect(row.band).toBe("over");
    expect(row.reason).toBe("contract-overspent");
  });

  it("dates both ends of a first warning to the day it was given", async () => {
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );

    expect(row.firstWarnedOn).toBe("2026-11-25");
    expect(row.lastWarnedOn).toBe("2026-11-25");
  });

  it("counts a first warning as one rather than none", async () => {
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );

    expect(row.warnedCount).toBe(1);
  });

  it("stores a warning the classifier could not explain", async () => {
    const row = await recordProjectAlert(
      { projectId, reading: { band: "over", reason: null }, on: "2026-11-25" },
      db,
    );

    expect(row.reason).toBeNull();
  });

  it("refuses to record a healthy project as a standing warning", async () => {
    await expect(
      recordProjectAlert(
        { projectId, reading: { band: "healthy", reason: null }, on: "2026-11-25" },
        db,
      ),
    ).rejects.toThrow(/flagged band/);
  });

  it("refuses a warning day that is a moment rather than a date", async () => {
    await expect(
      recordProjectAlert(
        { projectId, reading: OVER, on: "2026-11-25T09:00:00.000Z" },
        db,
      ),
    ).rejects.toThrow(/calendar date/);
  });

  it("refuses a warning against a project that does not exist", async () => {
    await expect(
      recordProjectAlert(
        { projectId: "prj_nope", reading: OVER, on: "2026-11-25" },
        db,
      ),
    ).rejects.toThrow();
  });

  it("drops the record when the project it belongs to is deleted", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await deleteProject(projectId, db);

    expect(await getProjectAlert(projectId, db)).toBeNull();
  });
});

describe("recordProjectAlert, repeating a warning", () => {
  it("keeps one row for a project warned about twice", async () => {
    const first = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );
    const second = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-12-09" },
      db,
    );

    expect(second.id).toBe(first.id);
  });

  it("keeps the day the run of warnings began", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-12-09" },
      db,
    );

    expect(row.firstWarnedOn).toBe("2026-11-25");
    expect(row.lastWarnedOn).toBe("2026-12-09");
  });

  it("counts every warning given", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-12-09" }, db);
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-12-23" },
      db,
    );

    expect(row.warnedCount).toBe(3);
  });

  it("replaces what was said with what is being said now", async () => {
    await recordProjectAlert(
      { projectId, reading: WATCH, on: "2026-11-25" },
      db,
    );
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-26" },
      db,
    );

    expect(row.band).toBe("over");
    expect(row.reason).toBe("contract-overspent");
  });

  it("replaces a named reason with one the classifier could not name", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    const row = await recordProjectAlert(
      { projectId, reading: { band: "over", reason: null }, on: "2026-11-26" },
      db,
    );

    expect(row.reason).toBeNull();
  });
});

describe("clearProjectAlert", () => {
  it("takes the record down and says it did", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);

    expect(await clearProjectAlert(projectId, db)).toBe(true);
    expect(await getProjectAlert(projectId, db)).toBeNull();
  });

  it("says there was nothing to take down for an unflagged project", async () => {
    expect(await clearProjectAlert(projectId, db)).toBe(false);
  });

  it("says there was nothing to take down for a missing project", async () => {
    expect(await clearProjectAlert("prj_nope", db)).toBe(false);
  });

  it("leaves other projects' records where they are", async () => {
    const clientId = (await createClient({ name: "Anvil Co" }, db)).id;
    const other = (await createProject({ clientId, name: "Rebrand" }, db)).id;
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await recordProjectAlert(
      { projectId: other, reading: WATCH, on: "2026-11-25" },
      db,
    );

    await clearProjectAlert(projectId, db);

    expect(await getProjectAlert(other, db)).not.toBeNull();
  });

  it("lets a cleared project be warned about afresh", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await clearProjectAlert(projectId, db);
    const row = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-12-20" },
      db,
    );

    expect(row.firstWarnedOn).toBe("2026-12-20");
    expect(row.warnedCount).toBe(1);
  });
});

describe("listProjectAlerts", () => {
  it("answers nothing for a studio with nothing flagged", async () => {
    expect(await listProjectAlerts(db)).toEqual([]);
  });

  it("returns one row per flagged project", async () => {
    const clientId = (await createClient({ name: "Anvil Co" }, db)).id;
    const other = (await createProject({ clientId, name: "Rebrand" }, db)).id;
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await recordProjectAlert(
      { projectId: other, reading: WATCH, on: "2026-11-25" },
      db,
    );

    expect(await listProjectAlerts(db)).toHaveLength(2);
  });

  it("holds one row for a project warned about repeatedly", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-12-09" }, db);

    expect(await listProjectAlerts(db)).toHaveLength(1);
  });

  it("leaves out a project whose record has been taken down", async () => {
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await clearProjectAlert(projectId, db);

    expect(await listProjectAlerts(db)).toEqual([]);
  });
});

describe("standingAlertsByProject", () => {
  it("is empty for a studio with nothing flagged", async () => {
    expect((await standingAlertsByProject(db)).size).toBe(0);
  });

  it("files each warning under the project it is about", async () => {
    const clientId = (await createClient({ name: "Anvil Co" }, db)).id;
    const other = (await createProject({ clientId, name: "Rebrand" }, db)).id;
    await recordProjectAlert({ projectId, reading: OVER, on: "2026-11-25" }, db);
    await recordProjectAlert(
      { projectId: other, reading: WATCH, on: "2026-11-25" },
      db,
    );

    const index = await standingAlertsByProject(db);

    expect(index.get(projectId)?.band).toBe("over");
    expect(index.get(other)?.band).toBe("watch");
  });

  it("has nothing under a project nobody has warned about", async () => {
    expect((await standingAlertsByProject(db)).get(projectId)).toBeUndefined();
  });
});

describe("applyAlertDecision", () => {
  it("writes the record for a first warning", async () => {
    const decision = decideAlert(OVER, null, "2026-11-25");

    const row = await applyAlertDecision(projectId, decision, "2026-11-25", db);

    expect(row?.band).toBe("over");
    expect(await getProjectAlert(projectId, db)).not.toBeNull();
  });

  it("leaves the record untouched when the warning is suppressed", async () => {
    const stored = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );
    const decision = decideAlert(OVER, stored, "2026-11-26");

    expect(decision.outcome).toBe("suppress");
    expect(
      await applyAlertDecision(projectId, decision, "2026-11-26", db),
    ).toBeNull();
    expect((await getProjectAlert(projectId, db))?.lastWarnedOn).toBe(
      "2026-11-25",
    );
  });

  it("moves the record on when the warning is repeated", async () => {
    const stored = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );
    const decision = decideAlert(OVER, stored, "2026-12-09");

    expect(decision.outcome).toBe("remind");
    const row = await applyAlertDecision(projectId, decision, "2026-12-09", db);

    expect(row?.lastWarnedOn).toBe("2026-12-09");
    expect(row?.firstWarnedOn).toBe("2026-11-25");
    expect(row?.warnedCount).toBe(2);
  });

  it("replaces what was said when the warning is restated", async () => {
    const stored = await recordProjectAlert(
      { projectId, reading: WATCH, on: "2026-11-25" },
      db,
    );
    const decision = decideAlert(OVER, stored, "2026-11-26");

    expect(decision.outcome).toBe("restate");
    const row = await applyAlertDecision(projectId, decision, "2026-11-26", db);

    expect(row?.band).toBe("over");
    expect(row?.warnedCount).toBe(2);
  });

  it("takes the record down when the project has recovered", async () => {
    const stored = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );
    const decision = decideAlert(null, stored, "2026-11-26");

    expect(
      await applyAlertDecision(projectId, decision, "2026-11-26", db),
    ).toBeNull();
    expect(await getProjectAlert(projectId, db)).toBeNull();
  });

  it("leaves a held record exactly as it stands", async () => {
    const stored = await recordProjectAlert(
      { projectId, reading: OVER, on: "2026-11-25" },
      db,
    );
    const decision = decideAlert(UNREADABLE, stored, "2026-12-09");

    expect(decision.outcome).toBe("hold");
    expect(
      await applyAlertDecision(projectId, decision, "2026-12-09", db),
    ).toBeNull();
    // Not refreshed and not deleted: the fortnight keeps running from the day
    // the warning was given, so a reminder still arrives on time.
    expect(await getProjectAlert(projectId, db)).toEqual(stored);
  });

  it("writes nothing for a project that was never flagged", async () => {
    const decision = decideAlert(null, null, "2026-11-26");

    expect(
      await applyAlertDecision(projectId, decision, "2026-11-26", db),
    ).toBeNull();
    expect(await listProjectAlerts(db)).toEqual([]);
  });

  it("writes nothing for a warning outcome with no reading behind it", async () => {
    const decision = { ...decideAlert(OVER, null, "2026-11-25"), reading: null };

    expect(
      await applyAlertDecision(projectId, decision, "2026-11-25", db),
    ).toBeNull();
    expect(await listProjectAlerts(db)).toEqual([]);
  });
});
