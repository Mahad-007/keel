import { beforeEach, describe, expect, it } from "vitest";

import { summariseBurn } from "@/lib/burn";
import { createClient } from "@/lib/data/clients";
import {
  createDeliverable,
  listDeliverables,
  setDeliverableStatus,
} from "@/lib/data/deliverables";
import { createProject, getProjectWithClient } from "@/lib/data/projects";
import { createTimeEntry, projectTimeTotals } from "@/lib/data/time-entries";
import type { Database } from "@/lib/db";
import { createTestDb } from "@/lib/db/testing";
import { resolveJoinedRate } from "@/lib/rates";
import { readsHealthy, withContractedCents } from "@/lib/remedy/apply";
import {
  needsRemedy,
  whatWouldItTake,
  type Remedies,
} from "@/lib/remedy/remedies";
import type { RemedySubject } from "@/lib/remedy/subject";
import { DEFAULT_CREEP_THRESHOLDS } from "@/lib/scope-creep";

import { remedyFigures } from "./remedy";
import { projectRemedySubject } from "./remedy-subject";

/**
 * The calculator over rows a database actually holds.
 *
 * `lib/remedy/` says what the figures are given readings, and the grid in
 * `round-trip.test.ts` says they really clear the flag. Neither can say the
 * figures are about the reader's project: the burn comes off a rate joined
 * through the client, minutes totalled in SQL and a price on the project row,
 * and the delivery comes off a status column on another table entirely.
 *
 * So this walks the whole path the overview tab walks — six modules, three
 * tables and a join — and ends at the sentence on screen. The failure it exists
 * to catch is the quiet one: a figure that is arithmetically perfect and worked
 * out from somebody else's rate.
 */

let db: Database;
/** A client who bills at $200/hr by default, so an hour is a round $200. */
let clientId: string;

beforeEach(async () => {
  db = await createTestDb();
  const client = await createClient(
    { name: "Harbour Works", defaultRateCents: 20_000 },
    db,
  );
  clientId = client.id;
});

/** The subject as the overview tab assembles one, from three reads. */
async function subjectFor(projectId: string): Promise<RemedySubject> {
  const [project, totals, lines] = await Promise.all([
    getProjectWithClient(projectId, db),
    projectTimeTotals(projectId, db),
    listDeliverables(projectId, db),
  ]);
  if (project === null) throw new Error("no such project");

  return projectRemedySubject(
    summariseBurn(totals, project.contractValueCents, resolveJoinedRate(project)),
    lines,
    DEFAULT_CREEP_THRESHOLDS,
  );
}

/** What the panel would show for this project. */
async function remediesFor(projectId: string): Promise<Remedies> {
  return whatWouldItTake(await subjectFor(projectId));
}

describe("the calculator over real rows", () => {
  it("prices an overspent project back inside its contract", async () => {
    // $10,000 agreed, 40 hours estimated, half of it signed off; 60 hours
    // logged at the client's $200 is $12,000 — 120% of the price for 50% of
    // the work.
    const project = await createProject(
      { clientId, name: "Portal rebuild", contractValueCents: 1_000_000 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Discovery", estimatedMinutes: 1_200 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Build", estimatedMinutes: 1_200 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 3_600, workedOn: "2026-11-02" },
      db,
    );
    const [discovery] = await listDeliverables(project.id, db);
    await setDeliverableStatus(discovery.id, discovery.status, "done", db);

    const subject = await subjectFor(project.id);
    expect(needsRemedy(subject)).toBe(true);

    const remedies = whatWouldItTake(subject);
    // Half delivered caps the burn at 75% of the price: $12,000 / 0.75 is
    // $16,000, and the cent past it is what clears an inclusive threshold.
    expect(remedies.price.contractedCents).toBe(1_600_001);
    expect(remedies.price.additionalCents).toBe(600_001);
    // The same gap from the other side, and against the price actually agreed
    // rather than the one above: 60 hours inside 75% of $10,000 is $125/hr.
    expect(remedies.rate.rateCents).toBe(12_499);
    expect(remedies.rate.reductionCents).toBe(7_501);
  });

  it("values the hours at the client's default rate, not at nothing", async () => {
    // No override on the project, so the $200/hr arrives through the join. Get
    // that wrong and the burn is nought and there is nothing to remedy at all.
    const project = await createProject(
      { clientId, name: "Retainer work", contractValueCents: 400_000 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Audit", estimatedMinutes: 600 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Fixes", estimatedMinutes: 600 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 1_200, workedOn: "2026-11-03" },
      db,
    );

    const remedies = await remediesFor(project.id);
    expect(needsRemedy(await subjectFor(project.id))).toBe(true);
    expect(remedies.rate.rateCents).toBeLessThan(20_000);
  });

  it("works a project's own rate override rather than the client's", async () => {
    const project = await createProject(
      {
        clientId,
        name: "Discounted build",
        contractValueCents: 400_000,
        rateCents: 10_000,
      },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Phase one", estimatedMinutes: 1_200 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Phase two", estimatedMinutes: 1_200 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 2_400, workedOn: "2026-11-04" },
      db,
    );

    const remedies = await remediesFor(project.id);
    // Forty hours at the project's $100 is $4,000, not the client's $8,000.
    expect(remedies.rate.rateCents).toBeLessThan(10_000);
    expect(remedies.rate.reductionCents).toBeLessThan(10_000);
  });

  it("counts delivery off the status column, not off the estimates", async () => {
    // $10,000 agreed, 20 hours estimated in four equal lines; 35 hours logged
    // is $7,000, and nothing is signed off.
    const project = await createProject(
      { clientId, name: "Brand refresh", contractValueCents: 1_000_000 },
      db,
    );
    for (const title of ["One", "Two", "Three", "Four"]) {
      await createDeliverable(
        { projectId: project.id, title, estimatedMinutes: 300 },
        db,
      );
    }
    await createTimeEntry(
      { projectId: project.id, minutes: 2_100, workedOn: "2026-11-05" },
      db,
    );

    const before = await remediesFor(project.id);
    expect(before.scope.additionalMinutes).toBe(540);

    // Sign one of the four lines off. The delivered total the gap closes at is
    // a fact about the burn and does not move; what is left to do falls by
    // exactly that line's estimate, because the lever reads the same status
    // column the scope tab does.
    const lines = await listDeliverables(project.id, db);
    const [first] = lines;
    await setDeliverableStatus(first.id, first.status, "done", db);

    const after = await remediesFor(project.id);
    expect(after.scope.deliveredMinutes).toBe(before.scope.deliveredMinutes);
    expect(after.scope.additionalMinutes).toBe(240);
  });

  it("answers a figure the project really reads healthy at", async () => {
    const project = await createProject(
      { clientId, name: "Site build", contractValueCents: 500_000 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Design", estimatedMinutes: 900 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Build", estimatedMinutes: 900 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 1_500, workedOn: "2026-11-06" },
      db,
    );

    const subject = await subjectFor(project.id);
    const { price } = whatWouldItTake(subject);
    expect(price.contractedCents).not.toBeNull();
    expect(
      readsHealthy(
        withContractedCents(
          subject.readings,
          subject.burnedCents,
          price.contractedCents ?? 0,
        ),
        subject.thresholds,
      ),
    ).toBe(true);
  });

  it("puts the project's own figures in the panel's three rows", async () => {
    const project = await createProject(
      { clientId, name: "Shop front", contractValueCents: 1_000_000 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Catalogue", estimatedMinutes: 1_200 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Checkout", estimatedMinutes: 1_200 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 2_100, workedOn: "2026-11-07" },
      db,
    );

    const subject = await subjectFor(project.id);
    const figures = remedyFigures(whatWouldItTake(subject), subject);

    expect(figures.map((figure) => figure.label)).toEqual([
      "Contract value",
      "Hourly rate",
      "Delivered estimate",
    ]);
    expect(figures[0]?.note).toContain("$10,000.00 agreed");
    expect(figures[1]?.note).toContain("$200.00/hr");
    expect(figures[2]?.note).toContain("40h still outstanding");
  });

  it("has nothing to answer about a project that is going fine", async () => {
    const project = await createProject(
      { clientId, name: "Small job", contractValueCents: 1_000_000 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Phase one", estimatedMinutes: 600 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Phase two", estimatedMinutes: 600 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 600, workedOn: "2026-11-08" },
      db,
    );
    const [first] = await listDeliverables(project.id, db);
    await setDeliverableStatus(first.id, first.status, "done", db);

    expect(needsRemedy(await subjectFor(project.id))).toBe(false);
  });

  it("has nothing to answer about hours no rate can value", async () => {
    const bare = await createClient({ name: "No default rate" }, db);
    const project = await createProject(
      { clientId: bare.id, name: "Unpriced hours", contractValueCents: 500_000 },
      db,
    );
    await createDeliverable(
      { projectId: project.id, title: "Phase one", estimatedMinutes: 1_200 },
      db,
    );
    await createTimeEntry(
      { projectId: project.id, minutes: 4_800, workedOn: "2026-11-09" },
      db,
    );

    expect(needsRemedy(await subjectFor(project.id))).toBe(false);
  });
});
