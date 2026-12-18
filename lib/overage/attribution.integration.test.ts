import { beforeEach, describe, expect, it } from "vitest";

import { createClient } from "@/lib/data/clients";
import {
  createDeliverable,
  deleteDeliverable,
  listDeliverables,
} from "@/lib/data/deliverables";
import { createProject, getProjectWithClient } from "@/lib/data/projects";
import { createTimeEntry, listTimeEntries } from "@/lib/data/time-entries";
import type { Database } from "@/lib/db";
import { createTestDb } from "@/lib/db/testing";
import { resolveJoinedRate } from "@/lib/rates";
import { rollUpProject, type ProjectRollup } from "@/lib/time/rollup";

import {
  accountedShare,
  attributeOverage,
  reconciledVarianceMinutes,
  type OverageAttribution,
} from "./attribution";

/**
 * The attribution over rows a database actually holds.
 *
 * `attribution.test.ts` says what the account comes to given a rollup. What it
 * cannot say is that the rollup it was given is one a real project produces:
 * the estimates are a column on the deliverables table, the hours are rows on
 * another table pointing back at it through a nullable foreign key, and the
 * rate is joined through the client. Every bucket in the account is a claim
 * about how those three fit together.
 *
 * The reconciliation is the assertion that matters. A bucket nobody thought of
 * shows up as a sum that no longer equals the variance the rollup reports, and
 * a fixture cannot find that — a fixture holds the buckets the author already
 * knew about.
 */

let db: Database;
/** A client who bills at $200/hr by default, so an hour is a round $200. */
let clientId: string;

beforeEach(async () => {
  db = await createTestDb();
  const client = await createClient(
    { name: "Lantern Group", defaultRateCents: 20_000 },
    db,
  );
  clientId = client.id;
});

/**
 * The attribution as the time tab assembles it: one read of the scope list,
 * one read of the entries, and the rate off the joined project row.
 *
 * Through `rollUpProject` and `attributeOverage` rather than built here, which
 * is the point of the test — a hand-built rollup would prove only that this
 * file knows the shape.
 */
async function attributionFor(projectId: string): Promise<{
  rollup: ProjectRollup;
  attribution: OverageAttribution;
}> {
  const [project, lines, entries] = await Promise.all([
    getProjectWithClient(projectId, db),
    listDeliverables(projectId, db),
    listTimeEntries(projectId, db),
  ]);
  if (project === null) throw new Error("no such project");
  const rollup = rollUpProject(lines, entries);
  return {
    rollup,
    attribution: attributeOverage(rollup, resolveJoinedRate(project)),
  };
}

describe("the attribution over real rows", () => {
  it("ranks the deliverables that consumed the overage", async () => {
    const project = await createProject(
      { clientId, name: "Portal rebuild", contractValueCents: 1_000_000 },
      db,
    );
    const discovery = await createDeliverable(
      { projectId: project.id, title: "Discovery", estimatedMinutes: 300 },
      db,
    );
    const build = await createDeliverable(
      { projectId: project.id, title: "Build", estimatedMinutes: 600 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Launch", estimatedMinutes: 300 },
      db,
    );

    // Discovery took eight hours against five; the build took eighteen against
    // ten; launch has not started.
    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: discovery.id,
        minutes: 480,
        workedOn: "2026-11-02",
      },
      db,
    );
    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: build.id,
        minutes: 1_080,
        workedOn: "2026-11-09",
      },
      db,
    );

    const { attribution } = await attributionFor(project.id);

    expect(
      attribution.ranked.map((line) => [line.title, line.overrunMinutes]),
    ).toEqual([
      ["Build", 480],
      ["Discovery", 180],
    ]);
    // Eleven hours over at $200/hr, and the launch estimate still unspent.
    expect(attribution.overrunCents).toBe(220_000);
    expect(attribution.absorbedMinutes).toBe(300);
    expect(accountedShare(attribution)).toBe(1);
  });

  it("reconciles with the variance the rollup reports", async () => {
    const project = await createProject(
      { clientId, name: "Brand refresh", contractValueCents: 400_000 },
      db,
    );
    const build = await createDeliverable(
      { projectId: project.id, title: "Build", estimatedMinutes: 600 },
      db,
    );
    const feedback = await createDeliverable(
      { projectId: project.id, title: "Client feedback", estimatedMinutes: 0 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Handover", estimatedMinutes: 240 },
      db,
    );

    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: build.id,
        minutes: 900,
        workedOn: "2026-11-02",
      },
      db,
    );
    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: feedback.id,
        minutes: 450,
        workedOn: "2026-11-03",
      },
      db,
    );
    // An afternoon of email, against the project itself.
    await createTimeEntry(
      { projectId: project.id, minutes: 120, workedOn: "2026-11-04" },
      db,
    );

    const { rollup, attribution } = await attributionFor(project.id);

    expect(attribution.overrunMinutes).toBe(300);
    expect(attribution.unsizedMinutes).toBe(450);
    expect(attribution.unattributedMinutes).toBe(120);
    expect(attribution.absorbedMinutes).toBe(240);
    expect(reconciledVarianceMinutes(attribution)).toBe(rollup.varianceMinutes);
  });

  /*
    The one bucket a single read cannot produce. The foreign key is `set null`,
    so deleting a deliverable turns its entries into unattributed time rather
    than stray time — the only way minutes point at a line the page does not
    have is the two reads happening either side of the deletion, which is what
    `describeStrayTime` says happened and what this sets up deliberately.
  */
  it("keeps time pointing at a line the scope read lost", async () => {
    const project = await createProject(
      { clientId, name: "Campaign site", contractValueCents: 600_000 },
      db,
    );
    const build = await createDeliverable(
      { projectId: project.id, title: "Build", estimatedMinutes: 600 },
      db,
    );
    const cut = await createDeliverable(
      { projectId: project.id, title: "Explainer video", estimatedMinutes: 120 },
      db,
    );
    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: build.id,
        minutes: 900,
        workedOn: "2026-11-02",
      },
      db,
    );
    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: cut.id,
        minutes: 90,
        workedOn: "2026-11-03",
      },
      db,
    );

    // The time list first, then the deletion, then the scope list: the stale
    // read the caveat is about, in the order it happens.
    const entries = await listTimeEntries(project.id, db);
    await deleteDeliverable(cut.id, db);
    const lines = await listDeliverables(project.id, db);
    const projectRow = await getProjectWithClient(project.id, db);
    if (projectRow === null) throw new Error("no such project");

    const rollup = rollUpProject(lines, entries);
    const attribution = attributeOverage(rollup, resolveJoinedRate(projectRow));

    expect(attribution.unmatchedMinutes).toBe(90);
    // In none of the three buckets a figure is drawn from: not an overrun,
    // because the estimate it was measured against is gone; not unsized,
    // because no line on this list carries it; not unattributed, because the
    // entry does name a deliverable.
    expect(attribution.overrunMinutes).toBe(300);
    expect(attribution.unsizedMinutes).toBe(0);
    expect(attribution.unattributedMinutes).toBe(0);
    expect(attribution.ranked.map((line) => line.title)).toEqual(["Build"]);
    // The rollup's variance is taken over every entry, so it holds the stray
    // minutes and the reconciliation has to as well.
    expect(reconciledVarianceMinutes(attribution)).toBe(rollup.varianceMinutes);
    expect(rollup.varianceMinutes).toBe(390);
  });

  it("has nothing to rank on a project inside every estimate", async () => {
    const project = await createProject(
      { clientId, name: "Small site", contractValueCents: 200_000 },
      db,
    );
    const build = await createDeliverable(
      { projectId: project.id, title: "Build", estimatedMinutes: 600 },
      db,
    );
    await createTimeEntry(
      {
        projectId: project.id,
        deliverableId: build.id,
        minutes: 300,
        workedOn: "2026-11-02",
      },
      db,
    );

    const { attribution } = await attributionFor(project.id);

    expect(attribution.ranked).toEqual([]);
    expect(attribution.overrunMinutes).toBe(0);
    expect(attribution.absorbedMinutes).toBe(300);
  });
});
