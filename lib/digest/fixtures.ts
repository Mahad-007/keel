import type { StandingAlert } from "@/lib/alerts/standing";
import type { HealthProject, PortfolioRow } from "@/lib/health/row";
import { MINUTES_PER_HOUR } from "@/lib/minutes";
import { portfolioRow } from "@/lib/health/row";
import type { ScopeLine } from "@/lib/scope";
import { NO_THRESHOLD_OVERRIDES } from "@/lib/thresholds/resolve";
import type { LoggedTotals } from "@/lib/time/rollup";

import { buildWeeklyDigest, type WeeklyDigest } from "./digest";
import type { DigestEntry } from "./entry";
import {
  digestEntryReading,
  digestReading,
  type DigestEntryReading,
  type DigestReading,
} from "./reading";
import { digestWeek } from "./week";

/**
 * A studio, written down, for the digest to be generated against.
 *
 * The milestone asks for the digest to be tested against fixtures rather than
 * against literals built per test, and the reason is what a digest is. Every
 * other pure function in this app answers about one project, so a test can
 * hand it one project. A digest is a claim about a whole studio at once — four
 * at risk, one of them new, one recovered, two engagements nobody can measure
 * — and a claim like that is only testable against a studio somebody can read
 * from top to bottom and count for themselves.
 *
 * So this is nine projects and six records, each one there to produce exactly
 * one outcome, and every figure chosen so the verdict falls out of the app's
 * own default thresholds rather than out of a threshold set to make a test
 * pass. The comment above each says which outcome it is for. A test that
 * disagrees with this file is a test that has found something.
 *
 * It lives beside the code rather than in a test file because more than one
 * test reads it — the entries, the counts, the ranking and the prose are four
 * separate things to get wrong about the same studio — and because a fixture
 * that every test rebuilds is a fixture every test can quietly differ about.
 */

/**
 * A $100 hourly rate in cents, which every valued project here is charged at.
 *
 * One rate across the studio, so the consumed shares below can be read off the
 * hours by anybody checking them: at this rate a hundred hours is ten thousand
 * dollars, and every contract value here is a round number of them.
 *
 * A project passed `null` instead has no rate of its own, and the clients here
 * have no default, so its hours cannot be valued at all — which is the one
 * reading that withholds a verdict without the contract value being missing.
 */
const FIXTURE_RATE_CENTS = 10_000;

/** Ten hours, which is what every line of scope below is estimated at. */
const FIXTURE_LINE_MINUTES = 10 * MINUTES_PER_HOUR;

/**
 * A project for the fixture studio, at the app's own thresholds.
 *
 * Nothing overrides a threshold, which is the point: Day 038 made them
 * configurable per client and per project, and a fixture that configured them
 * would be a studio whose verdicts could not be checked against the constants
 * in `lib/scope-creep.ts`.
 */
function fixtureProject(
  id: string,
  name: string,
  clientName: string,
  contractValueCents: number,
  rateCents: number | null = FIXTURE_RATE_CENTS,
): HealthProject {
  return {
    id,
    name,
    clientId: `cli_${clientName.toLowerCase().replace(/[^a-z]+/g, "_")}`,
    clientName,
    clientArchivedAt: null,
    contractValueCents,
    rateCents,
    clientDefaultRateCents: 0,
    ...NO_THRESHOLD_OVERRIDES,
    clientThresholds: NO_THRESHOLD_OVERRIDES,
  };
}

/**
 * Whole hours logged against a project, as one stretch of work.
 *
 * Through `MINUTES_PER_HOUR` rather than a bare 60, so a reader checking the
 * consumed shares below against the hours above can grep for the one place
 * this app turns one into the other. Every minute here is billable, because
 * nothing in these fixtures is about the split between logged and chargeable.
 */
function loggedHours(hours: number): LoggedTotals {
  const minutes = hours * MINUTES_PER_HOUR;
  return {
    entryCount: hours === 0 ? 0 : 1,
    loggedMinutes: minutes,
    billableMinutes: minutes,
  };
}

/** A scope list of `total` ten-hour lines with the first `done` signed off. */
function scopeLines(total: number, done: number): ScopeLine[] {
  return Array.from({ length: total }, (_unused, index) => ({
    estimatedMinutes: FIXTURE_LINE_MINUTES,
    status: index < done ? ("done" as const) : ("pending" as const),
  }));
}

/** One assessed row of the fixture studio, assessed the way the page does it. */
function assessed(
  project: HealthProject,
  hours: number,
  lines: readonly ScopeLine[],
): PortfolioRow {
  return portfolioRow(project, loggedHours(hours), lines);
}

/**
 * The day the fixture digest is generated on: a Monday.
 *
 * A Monday because that is when a weekly digest would go out, and the week it
 * covers is therefore the seven days immediately before it — `2026-11-30` to
 * `2026-12-06`. Every date on a record below is either inside that week or
 * well outside it, so nothing here depends on the boundary being read one way
 * or the other.
 */
export const FIXTURE_TODAY = "2026-12-07";

/**
 * The nine projects of the fixture studio, with what each one is here to
 * produce.
 *
 * Ids rather than names at the call sites that assert on them, because a name
 * is prose and gets reworded and an id is what the digest carries.
 */
export const FIXTURE_IDS = {
  /** Over scope, never reported: the first warning. */
  raised: "prj_raised",
  /** Over scope, on record at `watch`: the deterioration. */
  worsened: "prj_worsened",
  /** Watched for a different reason than the record names, first seen in the week. */
  changed: "prj_changed",
  /** Over scope, on record as over scope, since September. */
  standing: "prj_standing",
  /** On record, and its contract value has since been cleared. */
  unreadable: "prj_unreadable",
  /** On record, and inside its price again. */
  recovered: "prj_recovered",
  /** Inside its price, never reported. Not in the digest at all. */
  healthy: "prj_healthy",
  /** Hours logged and no rate to value them. Counted, not entered. */
  unvalued: "prj_unvalued",
  /** Set up and not begun. Counted, not entered. */
  unstarted: "prj_unstarted",
  /** Closed, so it is not in the rows — only in the records. */
  closed: "prj_closed",
} as const;

/**
 * The studio's active projects, assessed, in no particular order.
 *
 * Unranked on purpose. The query the page makes returns whatever order the
 * database gives it and `buildPortfolio` ranks it; a digest built from these
 * has to do its own ranking, and a fixture handed over pre-sorted could not
 * show that it did.
 */
export const FIXTURE_ROWS: readonly PortfolioRow[] = [
  /*
    120 hours against a $10,000 contract is 120% of it, and one of four lines
    is signed off — so it is over on the money and 95 points ahead of its
    delivery. Over scope, for the worst reason there is.
  */
  assessed(
    fixtureProject(FIXTURE_IDS.raised, "Site rebuild", "Harbour Co", 1_000_000),
    120,
    scopeLines(4, 1),
  ),
  /*
    210 hours against a $20,000 contract is 105% of it, with three of five
    lines done — 45 points of gap, which is ahead of delivery but not far
    ahead. Over scope, and the record below says `watch`.
  */
  assessed(
    fixtureProject(
      FIXTURE_IDS.worsened,
      "Checkout flow",
      "Harbour Co",
      2_000_000,
    ),
    210,
    scopeLines(5, 3),
  ),
  /*
    120 hours against a $15,000 contract is 80% of it, which is exactly the
    default for nearly spent, and three of four lines are done — 5 points of
    gap, so delivery is not a reason. Watched for the contract alone, where
    the record below is watching the delivery.
  */
  assessed(
    fixtureProject(
      FIXTURE_IDS.changed,
      "Brand refresh",
      "Lantern Studio",
      1_500_000,
    ),
    120,
    scopeLines(4, 3),
  ),
  /*
    100 hours against an $8,000 contract is 125% of it, and every line is
    signed off — so there is no gap to read, and the overspend is the only
    reason. Over scope, which is what the record below already says.
  */
  assessed(
    fixtureProject(
      FIXTURE_IDS.standing,
      "Data migration",
      "Lantern Studio",
      800_000,
    ),
    100,
    scopeLines(4, 4),
  ),
  /*
    60 hours valued at $100 and no contract value, so there is no share for a
    verdict to be about. Unassessed — and there is a warning on record.
  */
  assessed(
    fixtureProject(FIXTURE_IDS.unreadable, "Security audit", "Castle & Co", 0),
    60,
    scopeLines(3, 1),
  ),
  /*
    20 hours against a $12,000 contract is under 17% of it, with half the
    lines done. Inside the price and ahead of its delivery, and a warning on
    record from when it was not.
  */
  assessed(
    fixtureProject(
      FIXTURE_IDS.recovered,
      "Newsletter build",
      "Castle & Co",
      1_200_000,
    ),
    20,
    scopeLines(4, 2),
  ),
  /*
    40 hours against a $20,000 contract with a quarter of the lines done. Fine
    on both axes and never reported, so the digest has nothing to say about it.
  */
  assessed(
    fixtureProject(FIXTURE_IDS.healthy, "Microsite", "Harbour Co", 2_000_000),
    40,
    scopeLines(4, 1),
  ),
  /*
    40 hours logged and no rate anywhere to value them, so the burn cannot be
    read against the $5,000 it was sold for. A field to fill in rather than a
    risk: counted by the digest, not entered in it.
  */
  assessed(
    fixtureProject(
      FIXTURE_IDS.unvalued,
      "Support retainer",
      "Castle & Co",
      500_000,
      null,
    ),
    40,
    scopeLines(2, 0),
  ),
  /*
    Nothing agreed, nothing logged, nothing scoped. Set up this morning.
  */
  assessed(
    fixtureProject(FIXTURE_IDS.unstarted, "Discovery", "Lantern Studio", 0),
    0,
    [],
  ),
];

/**
 * The warnings standing against the studio when the digest is generated.
 *
 * Six records for nine projects, and one of the six names a project that is
 * not in the rows at all — `prj_closed`, an engagement that has since been
 * closed. It is here because that is the ordinary case rather than an error:
 * the rows are the active projects, and a digest that reported on a record
 * with no row would be mailing a warning about work that finished.
 */
export const FIXTURE_RECORDS: ReadonlyMap<string, StandingAlert> = new Map([
  [
    FIXTURE_IDS.worsened,
    {
      band: "watch",
      reason: "contract-nearly-spent",
      firstWarnedOn: "2026-10-12",
      lastWarnedOn: "2026-11-23",
      warnedCount: 4,
    },
  ],
  [
    FIXTURE_IDS.changed,
    {
      band: "watch",
      reason: "burn-ahead-of-delivery",
      firstWarnedOn: "2026-12-02",
      lastWarnedOn: "2026-12-02",
      warnedCount: 1,
    },
  ],
  [
    FIXTURE_IDS.standing,
    {
      band: "over",
      reason: "contract-overspent",
      firstWarnedOn: "2026-09-14",
      lastWarnedOn: "2026-11-30",
      warnedCount: 6,
    },
  ],
  [
    FIXTURE_IDS.unreadable,
    {
      band: "over",
      reason: "contract-overspent",
      firstWarnedOn: "2026-11-09",
      lastWarnedOn: "2026-12-01",
      warnedCount: 3,
    },
  ],
  [
    FIXTURE_IDS.recovered,
    {
      band: "watch",
      reason: "contract-nearly-spent",
      firstWarnedOn: "2026-10-26",
      lastWarnedOn: "2026-12-04",
      warnedCount: 2,
    },
  ],
  [
    FIXTURE_IDS.closed,
    {
      band: "over",
      reason: "contract-overspent",
      firstWarnedOn: "2026-08-03",
      lastWarnedOn: "2026-11-16",
      warnedCount: 9,
    },
  ],
]);

/**
 * The week the fixture digest reports on: `2026-11-30` to `2026-12-06`.
 *
 * Derived rather than written out, so it cannot come to disagree with
 * `FIXTURE_TODAY` — and so a test that wants to know whether a record falls
 * inside the digest week asks the same question the digest asks.
 */
export const FIXTURE_WEEK = digestWeek(FIXTURE_TODAY);

/** The fixture rows by project id, so a lookup is not a scan per assertion. */
const FIXTURE_ROWS_BY_ID = new Map(
  FIXTURE_ROWS.map((row) => [row.project.id, row] as const),
);

/**
 * One row of the fixture studio, by id.
 *
 * Here rather than in each test file, which is the same argument the studio
 * itself makes: three tests had written this lookup and a fourth would have
 * written it again, and four copies of "find the row or throw" is four
 * chances to answer a miss differently.
 *
 * It throws on an id that is not in the studio, because a test asking for a
 * project that is not there has a typo in it — and the alternative is an
 * assertion against `undefined` that reads as a finding about the digest.
 */
export function fixtureRow(id: string): PortfolioRow {
  const row = FIXTURE_ROWS_BY_ID.get(id);
  if (row === undefined) throw new Error(`no fixture row for ${id}`);
  return row;
}

/**
 * A digest entry with everything filled in, for a test that cares about two
 * fields of it.
 *
 * `DigestEntry` has eighteen fields and most tests of the ranking or the
 * counts are about one or two. The alternative written at three call sites was
 * `{ movement: "raised" } as DigestEntry`, and the cast is what makes that
 * worse than verbose: it silences the one error that would catch a field added
 * to the entry and never set — so every one of those tests would go on passing
 * against entries that do not have it.
 *
 * The defaults describe a project over its contract and already reported,
 * which is the dullest entry there is. A test that cares about a figure
 * overrides it and the override is then the only interesting thing on the
 * line.
 */
export function fixtureEntry(fields: Partial<DigestEntry> = {}): DigestEntry {
  return {
    projectId: "prj_1",
    projectName: "Site rebuild",
    clientName: "Harbour Co",
    movement: "standing",
    band: "over",
    reason: "contract-overspent",
    blindSpot: null,
    contractValueCents: 1_000_000,
    burnedCents: 1_200_000,
    loggedMinutes: 120 * MINUTES_PER_HOUR,
    consumedShare: 1.2,
    deliveredShare: 0.25,
    gap: 0.95,
    recordedBand: "over",
    recordedReason: "contract-overspent",
    firstReportedOn: "2026-10-12",
    lastReportedOn: "2026-11-30",
    reportedCount: 4,
    firstReportedInWeek: false,
    ...fields,
  };
}

/**
 * The fixture studio's digest, built the way the app builds one.
 *
 * Three test files had written this call and two had written it twice. Every
 * copy was the same three arguments in the same order, which is exactly the
 * sort of line that stays the same until one of them is updated — and a test
 * asserting about a digest built from different rows than the test beside it
 * is a test that passes for the wrong reason.
 *
 * Built per call rather than once at module load, because a frozen value
 * shared across files is a value one of them can come to depend on having
 * mutated. It is nine rows of pure arithmetic; nothing here is worth caching.
 */
export function fixtureDigest(limit?: number): WeeklyDigest {
  return buildWeeklyDigest(FIXTURE_ROWS, FIXTURE_RECORDS, FIXTURE_TODAY, limit);
}

/**
 * The fixture studio's digest, read, which both renderers are tested on.
 *
 * The base URL is a parameter because the links are the one thing in a reading
 * that depends on something outside the digest, and the two cases a test wants
 * are the preview's relative paths and a sending caller's absolute addresses.
 * Empty by default, which is the preview's case and what nearly every test
 * asserts against.
 */
export function fixtureReading(baseUrl = ""): DigestReading {
  return digestReading(fixtureDigest(), baseUrl);
}

/**
 * One line of the fixture digest, read from fields given by name.
 *
 * `fixtureLine` looks a line up out of the built digest, which is right for a
 * test about a studio the fixtures describe and no use to one that needs a
 * line the fixtures do not have — a project with no contract value, a name
 * nobody can see, a client called ninety characters of one letter. Thirteen
 * tests across three files had written `digestEntryReading(fixtureEntry({…}))`
 * for that, which is the same two calls in the same order every time and the
 * same argument `fixtureDigest` already makes about three.
 */
export function fixtureEntryReading(
  fields: Partial<DigestEntry> = {},
  baseUrl = "",
): DigestEntryReading {
  return digestEntryReading(fixtureEntry(fields), baseUrl);
}

/**
 * One read line of the fixture digest, by the project it is about.
 *
 * By name rather than by index, which is the point of it: the digest is ranked
 * worst first, so an entry's position is a property of the ranking and a test
 * that reached for `entries[2]` would be asserting about the order as well as
 * about the line. The name is what the test actually means.
 *
 * It throws on a project the digest did not list, for the reason `fixtureRow`
 * does: a test naming an absent project has a typo in it, and the alternative
 * is an assertion against `undefined` that reads as a finding about the
 * renderer.
 */
export function fixtureLine(projectName: string): DigestEntryReading {
  const line = fixtureReading().entries.find(
    (entry) => entry.project === projectName,
  );
  if (line === undefined) {
    throw new Error(`no digest line for ${projectName}`);
  }
  return line;
}

/**
 * A studio with engagements and nothing to report about any of them.
 *
 * The quiet week, which is what most weeks are and what four test files
 * needed and built as `buildWeeklyDigest([], new Map(), …)` — an *empty*
 * studio, which is a different thing and is why this exists. A studio with no
 * projects has no list because there is nothing in it; a studio with projects
 * and no findings has no list because there is nothing wrong. The message
 * says different things in the two cases, so a test about one of them must
 * not be written against the other.
 *
 * One healthy project, taken out of the fixture studio rather than written
 * again: inside its price, ahead of its delivery and never reported, which is
 * the row the fixtures already describe as the one the digest has nothing to
 * say about. No records at all, so nothing recovers either.
 */
export function fixtureQuietDigest(): WeeklyDigest {
  return buildWeeklyDigest(
    [fixtureRow(FIXTURE_IDS.healthy)],
    new Map(),
    FIXTURE_TODAY,
  );
}

/**
 * A studio with no projects at all, which is what the app looks like on the
 * day it is installed.
 *
 * Named rather than written out, because the three empty cases — no projects,
 * no findings, a cap of nothing — are easy to reach for interchangeably and
 * the message distinguishes all three. A test that says which one it means
 * cannot quietly come to be about another.
 */
export function fixtureEmptyDigest(): WeeklyDigest {
  return buildWeeklyDigest([], new Map(), FIXTURE_TODAY);
}
