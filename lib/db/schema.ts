import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import {
  BURN_SNAPSHOT_ORIGINS,
  DEFAULT_BURN_SNAPSHOT_ORIGIN,
} from "@/lib/burndown/origin";
import {
  DEFAULT_DELIVERABLE_STATUS,
  DELIVERABLE_STATUSES,
} from "@/lib/deliverables/status";
import { RISK_BANDS } from "@/lib/health/band";
import {
  DEFAULT_PROJECT_STATUS,
  PROJECT_STATUSES,
} from "@/lib/projects/status";
import { RATE_SOURCES } from "@/lib/rates";
import { CREEP_REASONS } from "@/lib/scope-creep";
import { RUNNING_TIMER_SLOT } from "@/lib/time/timer";

/**
 * Schema grows one table at a time as the roadmap advances. Two conventions
 * hold everywhere:
 *   - ids are cuid-ish text, generated in the data layer, never autoincrement
 *   - money is stored in whole cents as an integer, never a float
 */

const timestamps = {
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(current_timestamp)`),
};

/**
 * The five configurable thresholds, as the same five nullable columns on every
 * row that can carry them.
 *
 * Spread into both `clients` and `projects`, like `timestamps`, because the
 * resolution chain reads them off either row and the two have to be spelled the
 * same way: a project column named differently from its client's is a project
 * that silently never inherits.
 *
 * Nullable with no default, and NULL means "not set here" rather than a figure.
 * That is the one thing the column has to be able to say — the whole point of
 * the chain is that a project defers to its client and a client defers to the
 * app — and it is why these are not the not-null-zero that `defaultRateCents`
 * is: zero is a threshold somebody could mean, so it cannot also be the
 * absence of one.
 *
 * Integers in the unit the form takes: whole percent, or whole days. The
 * fraction the classifiers compare against is derived at the boundary by
 * `lib/thresholds/scale.ts`, so no float is stored and no column holds a figure
 * the settings page could not show.
 *
 * The field names are deliberately the keys `ThresholdKey` publishes, so a row
 * read out of either table satisfies `ThresholdOverrides` as it stands — no
 * mapping layer, and nothing to forget to extend when a sixth setting arrives.
 */
const thresholdOverrides = {
  /** Share of the contract at which the project is worth watching. */
  nearlySpentPercent: integer("nearly_spent_percent"),
  /** Points of the contract the burn may run ahead of the delivery. */
  aheadOfDeliveryPercent: integer("ahead_of_delivery_percent"),
  /** The gap at which it is over rather than merely watched. */
  farAheadOfDeliveryPercent: integer("far_ahead_of_delivery_percent"),
  /** Days the recent burn pace is measured over. */
  recentRateWindowDays: integer("recent_rate_window_days"),
  /** How far the recent pace must part from the average to be reported. */
  paceShiftPercent: integer("pace_shift_percent"),
};

export const clients = sqliteTable("clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  company: text("company"),
  notes: text("notes"),
  /** Default billing rate in cents per hour. Projects may override it. */
  defaultRateCents: integer("default_rate_cents").notNull().default(0),
  /**
   * The thresholds every one of this client's projects is judged by unless the
   * project says otherwise. A threshold is agreed with a client — a retainer
   * and a fixed-price build have different tolerances — so this is the rung of
   * the chain that does most of the work.
   */
  ...thresholdOverrides,
  archivedAt: text("archived_at"),
  ...timestamps,
});

export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;

/**
 * A project is one engagement for one client: the thing scope is agreed on,
 * time is logged against, and creep is measured against.
 *
 * `contractValueCents` is what was agreed for the whole project, not a rate.
 * `rateCents` is the per-hour override, and NULL means "use the client's
 * default" rather than "free" — which is why it is nullable while the client's
 * own rate is a not-null zero.
 *
 * `startedAt` and `closedAt` record the lifecycle rather than duplicating the
 * status: a closed project still has to say when it ran.
 */
export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    name: text("name").notNull(),
    status: text("status", { enum: PROJECT_STATUSES })
      .notNull()
      .default(DEFAULT_PROJECT_STATUS),
    /** The whole agreed value of the engagement, in cents. */
    contractValueCents: integer("contract_value_cents").notNull().default(0),
    /** Hourly rate override in cents. NULL defers to the client's default. */
    rateCents: integer("rate_cents"),
    /** When the work actually began; NULL while the project is still a draft. */
    startedAt: text("started_at"),
    /** When it was closed; NULL for anything still open. */
    closedAt: text("closed_at"),
    /**
     * This project's own thresholds, overriding its client's. The rung that
     * exists for the engagement that is not like the others — the favour, the
     * rush job, the fixed-price build for a client who otherwise retains — and
     * a NULL here defers to the client rather than meaning a threshold of
     * nothing, exactly as `rateCents` does one field above.
     */
    ...thresholdOverrides,
    ...timestamps,
  },
  /** Every project list is either "all of them" or "this client's". */
  (table) => [index("projects_client_id_idx").on(table.clientId)],
);

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

/**
 * Every status a project has ever been in, and why it moved.
 *
 * The project row carries the status it is in now, which is all any list or
 * badge needs — and it is exactly the thing that answers "when did this close?"
 * by overwriting the previous answer. An engagement that was paused for two
 * months, resumed, and closed twice is a story the `status` column cannot tell,
 * and it is the story anybody arguing about a late invoice actually wants.
 *
 * Append-only: rows are written by `transitionProject` and never updated. A
 * trail that can be edited is not a trail.
 *
 * `fromStatus` is NULL for the row written when the project is created, which
 * is the one event with nothing before it. Every other row has both ends, so
 * the trail can be read without consulting the row above it.
 */
export const projectStatusEvents = sqliteTable(
  "project_status_events",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** The status left behind. NULL only on the project's opening event. */
    fromStatus: text("from_status", { enum: PROJECT_STATUSES }),
    toStatus: text("to_status", { enum: PROJECT_STATUSES }).notNull(),
    /**
     * Why, in the words of whoever moved it. Optional for most moves and
     * required to reopen a closed project — the whole point of the guard is
     * that reopening leaves a sentence behind.
     */
    reason: text("reason"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  /** The trail is only ever read one project at a time. */
  (table) => [
    index("project_status_events_project_id_idx").on(table.projectId),
  ],
);

export type ProjectStatusEvent = typeof projectStatusEvents.$inferSelect;
export type NewProjectStatusEvent = typeof projectStatusEvents.$inferInsert;

/**
 * One line of a project's agreed scope: a thing to be delivered, what it was
 * estimated at, and where it stands.
 *
 * This is the contract side of the product. Time is logged against a project
 * and attributed to a deliverable, and the gap between what a deliverable was
 * estimated at and what it has cost is the measurement the whole scope-creep
 * phase is built on. A project without deliverables can only say it is over
 * budget; a project with them can say which part of the work ate it.
 *
 * `estimatedMinutes` is whole minutes, never hours — the repo's time unit —
 * and zero means "not estimated yet" rather than "free", because no real
 * deliverable takes no time. Scope summaries flag the zeroes rather than
 * quietly totalling them as nothing.
 *
 * `sortOrder` is a position, not a priority: dense integers from zero that the
 * data layer renumbers, because the order a scope list is read in is the order
 * the two parties agreed it in. Ties are impossible by construction, so the
 * list cannot shuffle between reloads.
 *
 * Rows cascade with the project. A deliverable is part of an engagement, not
 * a record of one, so there is nothing to keep once the project is gone.
 */
export const deliverables = sqliteTable(
  "deliverables",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** The detail behind the title. NULL when the title said it all. */
    description: text("description"),
    /** The estimate in whole minutes. Zero means nobody has estimated it. */
    estimatedMinutes: integer("estimated_minutes").notNull().default(0),
    status: text("status", { enum: DELIVERABLE_STATUSES })
      .notNull()
      .default(DEFAULT_DELIVERABLE_STATUS),
    /** Position in the project's list, dense from zero. */
    sortOrder: integer("sort_order").notNull(),
    ...timestamps,
  },
  /**
   * A scope list is only ever read one project at a time and always in order,
   * so the index covers both halves of that query and the list comes back
   * without a sort.
   */
  (table) => [
    index("deliverables_project_id_sort_order_idx").on(
      table.projectId,
      table.sortOrder,
    ),
  ],
);

export type Deliverable = typeof deliverables.$inferSelect;
export type NewDeliverable = typeof deliverables.$inferInsert;

/**
 * A saved set of deliverables, reusable as the starting scope of a project.
 *
 * Agencies and freelancers do the same engagement repeatedly — a brand
 * refresh, a site build, a retainer month — and the scope list is the part
 * that barely changes between them. Retyping it is how a line gets left off
 * the fourth one, and the line left off is the one nobody is paid for.
 *
 * The template is not attached to the project it was captured from, and there
 * is deliberately no `sourceProjectId`. A template outlives the engagement it
 * came from: the project gets closed, archived, eventually deleted, and the
 * template is still the right starting point for the next one. A column
 * pointing at a row that cascades away would make every read of this table
 * either nullable or wrong, to record a fact nothing asks for.
 *
 * `name` is what the picker shows and the only thing that distinguishes two
 * templates, which is why it is required where a deliverable's description is
 * not. Nothing enforces uniqueness: "Website build" and "Website build" are a
 * person's problem to name apart, and refusing the second one would refuse a
 * genuine variant mid-save with nowhere to put the work.
 */
export const deliverableTemplates = sqliteTable("deliverable_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** What the template is for, when the name does not say it. NULL if it does. */
  description: text("description"),
  ...timestamps,
});

export type DeliverableTemplate = typeof deliverableTemplates.$inferSelect;
export type NewDeliverableTemplate = typeof deliverableTemplates.$inferInsert;

/**
 * One line of a template: a deliverable without a project.
 *
 * It carries exactly the three things a person decides about a deliverable —
 * what it is, the detail behind it, and how long it was estimated at — and
 * none of the three that belong to an engagement. There is no status, because
 * a template describes work to be agreed rather than work in progress, and a
 * template saved off a half-finished project would otherwise hand the next
 * engagement two lines already marked done. There is no project, which is the
 * point of the table. And `sortOrder` is the template's own dense order rather
 * than the positions the source project happened to hold, so a template
 * captured from a list with a gap in it still applies as 1, 2, 3.
 *
 * Rows cascade with the template, for the same reason a deliverable cascades
 * with its project: a line is part of a template, not a record of one.
 */
export const deliverableTemplateLines = sqliteTable(
  "deliverable_template_lines",
  {
    id: text("id").primaryKey(),
    templateId: text("template_id")
      .notNull()
      .references(() => deliverableTemplates.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** The detail behind the title. NULL when the title said it all. */
    description: text("description"),
    /** The estimate in whole minutes. Zero means nobody has estimated it. */
    estimatedMinutes: integer("estimated_minutes").notNull().default(0),
    /** Position in the template's list, dense from zero. */
    sortOrder: integer("sort_order").notNull(),
    ...timestamps,
  },
  /**
   * A template's lines are only ever read one template at a time and always
   * in order, so the index covers both halves of that query — the same shape
   * as the deliverables index, because it is the same query.
   */
  (table) => [
    index("deliverable_template_lines_template_id_sort_order_idx").on(
      table.templateId,
      table.sortOrder,
    ),
  ],
);

export type DeliverableTemplateLine =
  typeof deliverableTemplateLines.$inferSelect;
export type NewDeliverableTemplateLine =
  typeof deliverableTemplateLines.$inferInsert;

/**
 * A project's scope as it stood at one moment, kept so that later changes to
 * it can be named rather than argued about.
 *
 * The deliverables table holds what is agreed *now*. That is the only thing a
 * scope list can hold, and it is why "we never agreed to that" is an
 * unwinnable conversation: the list has already been edited, and nothing
 * anywhere says what it said when the project started. A snapshot is the
 * missing half — take one when the proposal is signed, and every line added,
 * dropped, re-estimated or re-titled since is a fact with a date on it.
 *
 * `contractValueCents` is copied in rather than read off the project, because
 * the contract value moves too and the comparison is meaningless without it. A
 * scope list that grew by thirty hours is one story if the price went up with
 * it and quite another if it did not, and a snapshot that recorded only the
 * deliverables could not tell them apart.
 *
 * `capturedAt` is the only timestamp, and there is deliberately no
 * `updatedAt`: a snapshot that can be edited is not a snapshot. Rows here are
 * written once and never updated, the same rule the status trail follows, for
 * the same reason — a record of what was agreed is worth nothing if it can be
 * brought into line with what is agreed now.
 *
 * Rows cascade with the project. A snapshot is part of an engagement rather
 * than a record of one, and once the project is gone there is no list left for
 * it to be compared against.
 */
export const scopeSnapshots = sqliteTable(
  "scope_snapshots",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /**
     * What this snapshot is, in the words of whoever took it — "Signed
     * proposal", "Before the March change order". NULL when they did not say,
     * in which case the date is the only thing distinguishing it.
     */
    label: text("label"),
    /** What the project was agreed for at that moment, in cents. */
    contractValueCents: integer("contract_value_cents").notNull(),
    /** The moment the scope list was copied. A snapshot's whole point. */
    capturedAt: text("captured_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  /**
   * Snapshots are only ever read one project at a time, newest first — the
   * picker on the scope tab, and the "what changed since" default. The index
   * covers both halves of that query.
   */
  (table) => [
    index("scope_snapshots_project_id_captured_at_idx").on(
      table.projectId,
      table.capturedAt,
    ),
  ],
);

export type ScopeSnapshot = typeof scopeSnapshots.$inferSelect;
export type NewScopeSnapshot = typeof scopeSnapshots.$inferInsert;

/**
 * One deliverable as it read when the snapshot was taken.
 *
 * A copy, not a reference. The deliverable it came from goes on being edited,
 * re-estimated, marked done and sometimes deleted, and every one of those is
 * the thing a snapshot exists to make visible — so the columns are duplicated
 * here and never read back through the live row.
 *
 * `deliverableId` is deliberately **not** a foreign key. It is the key the
 * comparison pairs the two lists on: a line with the same id in both is the
 * same deliverable, so a retitled one reads as a change rather than as one
 * line removed and another added. A deleted deliverable has to stay nameable
 * here — "Migrate the old posts, estimated at six hours, dropped" is the most
 * useful sentence this table can produce, and a cascade from `deliverables`
 * would take exactly those rows away.
 *
 * `status` is copied too, because scope changes include work being delivered.
 * A line that was pending at signing and is done now has not changed as a
 * promise, but it has changed as a fact about the engagement, and the two
 * readings are worth telling apart on the page rather than in the table.
 *
 * `sortOrder` is the snapshot's own dense order, which exists so the lines
 * come back in the sequence they were agreed in. It is not part of the
 * comparison — see `lib/snapshots/diff.ts` for why a move is not reported as
 * a change.
 *
 * No timestamps. Every line of a snapshot was captured at the instant the
 * snapshot was, and a `created_at` per line would be the same value written
 * repeatedly, inviting the belief that they could differ.
 */
export const scopeSnapshotLines = sqliteTable(
  "scope_snapshot_lines",
  {
    id: text("id").primaryKey(),
    snapshotId: text("snapshot_id")
      .notNull()
      .references(() => scopeSnapshots.id, { onDelete: "cascade" }),
    /** The deliverable this line was copied from. Not a foreign key. */
    deliverableId: text("deliverable_id").notNull(),
    title: text("title").notNull(),
    /** The detail behind the title, as it read. NULL when there was none. */
    description: text("description"),
    /** The estimate as it stood, in whole minutes. Zero means unsized. */
    estimatedMinutes: integer("estimated_minutes").notNull(),
    status: text("status", { enum: DELIVERABLE_STATUSES }).notNull(),
    /** Position in the snapshot's list, dense from zero. */
    sortOrder: integer("sort_order").notNull(),
  },
  /**
   * A snapshot's lines are only ever read one snapshot at a time and always in
   * order — the same shape as the deliverables and template-line indexes,
   * because it is the same query.
   */
  (table) => [
    index("scope_snapshot_lines_snapshot_id_sort_order_idx").on(
      table.snapshotId,
      table.sortOrder,
    ),
  ],
);

export type ScopeSnapshotLine = typeof scopeSnapshotLines.$inferSelect;
export type NewScopeSnapshotLine = typeof scopeSnapshotLines.$inferInsert;

/**
 * One stretch of work: how long it took, which day it was done on, and which
 * part of the project it was done against.
 *
 * This is the other half of the contract. The `deliverables` table holds what
 * was promised and what it was estimated at; this one holds what it actually
 * cost, and every figure the scope-creep phase is built on is a comparison
 * between the two. A project with estimates and no time cannot be over budget,
 * and a project with time and no estimates cannot be said to have crept — it
 * takes both tables to say anything at all.
 *
 * `minutes` is whole minutes, the repo's unit of time, and it is never zero:
 * unlike an estimate, where zero honestly means "nobody has sized this yet",
 * an entry of no time records nothing that happened. The data layer refuses
 * one rather than storing a row that every total has to skip.
 *
 * `deliverableId` is nullable, and the NULL is a real answer rather than a
 * missing one. A great deal of real work — a call, a round of email, an
 * afternoon of "looking into it" — belongs to the engagement without belonging
 * to any one line of its scope, and forcing an attribution would mean picking
 * a line at random and then reading the rollup as though that line had cost
 * it. It is set to NULL rather than cascading when a deliverable is deleted:
 * the hours were still worked and still count against the project, and dropping
 * a line of scope must not quietly reduce what the engagement has cost. That
 * holds even for time an invoice has already billed, which is the one edit
 * `lib/time/billing.ts` refuses and this foreign key makes anyway — the
 * alternative is a line of scope that can never be dropped once any of its
 * time is billed. `NOTES.md` records what Phase 6 owes that trade.
 *
 * `workedOn` is a calendar date — `2026-10-16`, no time of day — because that
 * is the unit the work is remembered and billed in. Nobody logs time to the
 * second, a timesheet is a grid of days, and a timestamp would invite the
 * timezone bug where an entry logged at 23:00 shows up on the wrong day for
 * whoever reads it next. `createdAt` already records when the row was written,
 * which is a different fact and sometimes a much later one.
 *
 * `billable` says whether this time is meant to be charged for. It defaults to
 * true because that is what logging time against a client engagement normally
 * means; the exceptions — a fix for the agency's own mistake, a goodwill hour,
 * internal admin — are the ones worth a deliberate press. Non-billable time
 * still counts against the estimate, which is the point of recording it.
 *
 * `billedInvoiceId` is NULL until the time is invoiced, and then the id of the
 * invoice that billed it. It is what stops the same hour being charged twice,
 * and it is deliberately **not** a foreign key: the `invoices` table does not
 * exist yet, and the column is here now because the data layer that fills it
 * has to be written once rather than bolted on. Phase 6 adds the constraint
 * along with the table it points at.
 *
 * Rows cascade with the project, like deliverables: a time entry is part of an
 * engagement rather than a record of one.
 */
export const timeEntries = sqliteTable(
  "time_entries",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** The line of scope this went against. NULL for project-level work. */
    deliverableId: text("deliverable_id").references(() => deliverables.id, {
      onDelete: "set null",
    }),
    /** How long it took, in whole minutes. Never zero and never negative. */
    minutes: integer("minutes").notNull(),
    /** What was done, in a person's words. NULL when they did not say. */
    note: text("note"),
    /** The calendar date the work was done on: `YYYY-MM-DD`, no time of day. */
    workedOn: text("worked_on").notNull(),
    /** Whether this time is meant to be charged for. */
    billable: integer("billable", { mode: "boolean" })
      .notNull()
      .default(true),
    /** The invoice that billed it, once one has. Not yet a foreign key. */
    billedInvoiceId: text("billed_invoice_id"),
    ...timestamps,
  },
  /**
   * Two indexes, because time is read two ways and both of them matter.
   *
   * By project and date: every list, timesheet and burn figure is "this
   * project, this stretch of days", so the index covers the filter and hands
   * back the rows already in date order.
   *
   * By deliverable: the rollup that puts a line's actual cost beside its
   * estimate asks for one deliverable's entries, and without the index that
   * question reads every entry the project has.
   */
  (table) => [
    index("time_entries_project_id_worked_on_idx").on(
      table.projectId,
      table.workedOn,
    ),
    index("time_entries_deliverable_id_idx").on(table.deliverableId),
  ],
);

export type TimeEntry = typeof timeEntries.$inferSelect;
export type NewTimeEntry = typeof timeEntries.$inferInsert;

/**
 * The timer that is running right now, if one is.
 *
 * A stretch of work can be written down after the fact — that is what
 * `time_entries` and the log form are for — but most of it is not. Somebody
 * sits down to a thing, does it, and gets up again, and the honest record of
 * how long that took is a clock that was started and stopped rather than a
 * figure recalled an hour later. Recalled figures round to the half hour and
 * they round downwards, which is the quiet way an engagement comes to look
 * cheaper than it was.
 *
 * It is a table rather than something held in the page because a clock that
 * forgets is worse than no clock. A timer in component state dies on a
 * reload, a crash, a closed laptop and a deploy, and it dies without saying
 * so — the reader comes back to a page with no timer on it and no way to tell
 * whether the morning was recorded. A row survives all five, which is the
 * whole of this milestone.
 *
 * `startedAt` is a moment, not a day: it is the instant the clock started, and
 * the elapsed figure is arithmetic on it. `startedOn` is the calendar date the
 * entry will be filed under, copied from the clock of whoever pressed Start,
 * because that is the only clock that knows which day they mean — the same
 * reason `time_entries.workedOn` is never defaulted on the server. Keeping
 * both means a timer started at 23:50 and stopped at 00:20 lands on the day
 * the work began rather than on whichever day UTC had reached.
 *
 * There is no `minutes` column, and that is the point of the table: a running
 * timer has no duration yet. The duration is what stopping it works out, and
 * the row it writes is a `time_entries` row — so every figure in the app comes
 * from one table and a running timer counts towards nothing until it stops.
 *
 * `slot` is how "at most one" is spelled. Nobody works on two things at once,
 * and two timers running would make every elapsed figure a question about
 * which one the reader meant; the unique index refuses the second rather than
 * leaving the page to decide. The column holds one value today because there
 * is one person using the app — Phase 8 replaces it with the owner's id, after
 * which the same index means "one timer each", which is the constraint that
 * was always intended.
 *
 * Rows cascade with the project, like deliverables and time entries: a running
 * clock is part of an engagement, and once the engagement is gone there is
 * nothing for it to be stopped into.
 */
export const activeTimers = sqliteTable(
  "active_timers",
  {
    id: text("id").primaryKey(),
    /** Always `RUNNING_TIMER_SLOT`. The unique index on it is the constraint. */
    slot: text("slot").notNull().default(RUNNING_TIMER_SLOT),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** The line of scope the work is going against. NULL for the project. */
    deliverableId: text("deliverable_id").references(() => deliverables.id, {
      onDelete: "set null",
    }),
    /** What is being done, in a person's words. NULL when they did not say. */
    note: text("note"),
    /** Whether the time this becomes is meant to be charged for. */
    billable: integer("billable", { mode: "boolean" }).notNull().default(true),
    /** The instant the clock started: a full ISO timestamp, not a day. */
    startedAt: text("started_at").notNull(),
    /** The calendar date the entry will be filed under: `YYYY-MM-DD`. */
    startedOn: text("started_on").notNull(),
  },
  /**
   * One index, and it is the constraint rather than an optimisation: the table
   * holds at most one row, so nothing here needs help being found.
   */
  (table) => [uniqueIndex("active_timers_slot_idx").on(table.slot)],
);

export type ActiveTimer = typeof activeTimers.$inferSelect;
export type NewActiveTimer = typeof activeTimers.$inferInsert;

/**
 * What one project had burned by the end of one day.
 *
 * Every other figure in the app is the present tense. The burn summary says
 * what this engagement has consumed *now*, the health banner says what that
 * means *now*, and both are recomputed from the rows every time the page is
 * opened — which is right, because a figure about the present that was cached
 * is a figure that is wrong. What none of them can say is when it happened: a
 * project that burned its contract in the first fortnight and a project that
 * burned it evenly over six months read identically on the overview, and they
 * are not the same engagement at all. The first one was mis-sold and the
 * second one is simply finishing.
 *
 * So this table is the one place in Keel that keeps the past tense. One row
 * per project per day, holding the cumulative figures as at the end of that
 * day, and a chart drawn from them is the shape of the engagement rather than
 * its current state.
 *
 * It is stored rather than derived, and that is a deliberate cost. The minutes
 * could be re-totalled from `time_entries` for any past day at any time —
 * `worked_on` is a calendar date, so the query is trivial. What could not be
 * recovered is the other two halves of the multiplication: the rate the hours
 * were valued at and the price they were being set against, neither of which
 * keeps a history. Correcting a client's default rate from $120 to $150 today
 * would otherwise rewrite every point of every burn-down behind it, and a
 * chart whose past changes when somebody edits a form is not a record of
 * anything.
 *
 * Hence `contract_value_cents`, `rate_cents` and `rate_source` on every row,
 * copied in the way a scope snapshot copies a deliverable's title. The
 * difference from `scope_snapshots` is who presses the button: a scope
 * snapshot is taken by a person at a moment they choose, and this is taken for
 * them, one day at a time, for every project that has had any time logged
 * against it.
 *
 * `burned_cents` and `chargeable_cents` are stored even though they are the
 * product of two columns beside them. A reading is a record of what was said
 * on the day, and the arithmetic that said it — the rounding in
 * `costOfMinutes`, the question of whether a write-off counts — is code, which
 * changes. The figures a chart plots should be the figures that were reported,
 * not today's opinion about last March's minutes.
 *
 * What is **not** stored is anything that is a subtraction of two columns here:
 * there is no `remaining_cents` and no `consumed_share`. Those are one
 * expression over `contract_value_cents` and `burned_cents`, they are already
 * written in `lib/burn.ts`, and a stored copy would be a second answer to a
 * question that has one — the kind that eventually disagrees with the panel
 * above the chart.
 *
 * `captured_at` is when the reading was taken, which is not the same as the
 * day it describes. The day is `on_date`. A reading of today taken at lunch is
 * provisional — the afternoon has not been logged yet — so unlike a scope
 * snapshot this row *is* replaceable: recording the same project and day again
 * overwrites it, and `captured_at` moves to say when. The unique index is what
 * makes that a replacement rather than a second opinion.
 *
 * Rows cascade with the project, like every other table that records part of
 * an engagement rather than a fact about the studio.
 */
export const burnSnapshots = sqliteTable(
  "burn_snapshots",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** The day these figures are the end of: `YYYY-MM-DD`, no time of day. */
    onDate: text("on_date").notNull(),
    /** What the project was agreed for, in cents, as it stood that day. */
    contractValueCents: integer("contract_value_cents").notNull(),
    /** What an hour was worth that day, in cents. Zero means none was set. */
    rateCents: integer("rate_cents").notNull(),
    /** Which row the rate came from, so a zero can be told from a gap. */
    rateSource: text("rate_source", { enum: RATE_SOURCES }).notNull(),
    /** How many stretches of work the figures were built from, cumulative. */
    entryCount: integer("entry_count").notNull(),
    /** Every minute logged on this day or before it. */
    loggedMinutes: integer("logged_minutes").notNull(),
    /** The part of those minutes meant to reach an invoice. */
    billableMinutes: integer("billable_minutes").notNull(),
    /** What every one of those minutes came to at the rate, in cents. */
    burnedCents: integer("burned_cents").notNull(),
    /** What the chargeable part of them came to, in cents. */
    chargeableCents: integer("chargeable_cents").notNull(),
    /** Whether the reading was measured on the day or reconstructed later. */
    origin: text("origin", { enum: BURN_SNAPSHOT_ORIGINS })
      .notNull()
      .default(DEFAULT_BURN_SNAPSHOT_ORIGIN),
    /** When this reading was taken, which is not the day it describes. */
    capturedAt: text("captured_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  /**
   * One index, and it is both the constraint and the query.
   *
   * Unique on the pair, because two readings of one project's Tuesday are not
   * two facts — they are one fact written twice, and a chart drawn over both
   * would plot the day at two heights. The upsert in the data layer depends on
   * this index existing: it is what `on conflict` conflicts with.
   *
   * It is also exactly how the table is read. A burn-down is one project's
   * rows in date order, which is the index searched for the project and walked
   * forwards — no sort, because the dates are unique within a project and
   * there is no tie to break.
   */
  (table) => [
    uniqueIndex("burn_snapshots_project_id_on_date_idx").on(
      table.projectId,
      table.onDate,
    ),
  ],
);

export type BurnSnapshot = typeof burnSnapshots.$inferSelect;
export type NewBurnSnapshot = typeof burnSnapshots.$inferInsert;

/**
 * The warning standing against one project.
 *
 * Every other table in Phase 4 records a measurement. This one records
 * something the studio was *told*, which is why it exists at all: the verdict
 * on a project is recomputed from the rows every time a page is opened — and
 * has to be, because a judgement about the present that was cached is a
 * judgement that is wrong — but a warning that is recomputed is a warning that
 * is repeated. "Harbour Co is over scope" on Tuesday, Wednesday and Thursday
 * is one piece of news and three interruptions, and by Thursday the project
 * that went over overnight is indistinguishable from the two that went over
 * last month.
 *
 * So the columns here are not figures. There is no burn, no consumed share and
 * no contract value, and leaving them out is the design rather than an
 * economy: every one of them moves the moment an hour is logged, so a record
 * holding one would differ from every reading taken after it and the
 * suppression would never fire. What is stored is what was said — the band and
 * the comparison behind it — because that is the thing a second warning would
 * repeat.
 *
 * One row per project, which the unique index enforces. A project has one
 * standing warning, not a history of them: the row is replaced as the warning
 * changes and deleted when the project recovers. That last part matters more
 * than it reads. A stale row left behind after a recovery would match the next
 * genuine flag and suppress it, so a project that recovered once would buy
 * itself permanent silence.
 *
 * What this table therefore is *not* is an audit trail. It cannot answer "when
 * was this project first flagged, three engagements ago" — Day 087's audit log
 * is where a question like that belongs, and a table that tried to be both
 * would be a suppression lookup that grew without bound and got slower every
 * day it worked.
 *
 * Both days are calendar dates and not moments, like `on_date` beside them. A
 * warning belongs to a day: two readings on one Tuesday are the same warning,
 * and the fortnightly rule in `lib/alerts/rules.ts` counts whole days, so a
 * time of day would be a precision the comparison discards and that reads as
 * the wrong day for anybody east or west of UTC.
 *
 * There is no `created_at` or `updated_at` pair, which every other table here
 * carries. `first_warned_on` is when the row was created and `last_warned_on`
 * is when it last changed, to the only precision the rules use, and a second
 * pair of timestamps saying the same thing in a different unit is how two
 * answers to one question come to disagree.
 *
 * Rows cascade with the project, like every other table that records part of
 * an engagement rather than a fact about the studio.
 */
export const projectAlerts = sqliteTable(
  "project_alerts",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** The band the last warning was given at. Always a flagged one. */
    band: text("band", { enum: RISK_BANDS }).notNull(),
    /**
     * The worst comparison the last warning named.
     *
     * Nullable, and NULL means "flagged, with no comparison nameable" rather
     * than "not yet looked at". `assessScopeCreep` cannot produce that — a
     * verdict is derived from its reasons — but the column has to be able to
     * hold it, because the alternative is a sweep across a studio that refuses
     * to store the one project nobody can explain and so never stops warning
     * about it.
     */
    reason: text("reason", { enum: CREEP_REASONS }),
    /** The day this project was first warned about, and still is. */
    firstWarnedOn: text("first_warned_on").notNull(),
    /** The day the most recent warning about it was given. */
    lastWarnedOn: text("last_warned_on").notNull(),
    /** How many warnings have been given since the first, counting it. */
    warnedCount: integer("warned_count").notNull().default(1),
  },
  /**
   * One index, and it is both the constraint and the lookup.
   *
   * Unique on the project, because a project has one standing warning. Two
   * rows would be two things being suppressed against, and whichever the query
   * happened to read first would decide whether this morning's flag was news
   * — which is to say it would be arbitrary. The upsert in the data layer
   * depends on this index existing: it is what `on conflict` conflicts with.
   *
   * It is also how the table is read, both ways. One project's record is a
   * lookup by the leading column, and the studio-wide read the health page
   * makes is the whole index scanned — which is the whole table, because there
   * is exactly one row per flagged project and the flagged projects are the
   * few.
   */
  (table) => [uniqueIndex("project_alerts_project_id_idx").on(table.projectId)],
);

export type ProjectAlert = typeof projectAlerts.$inferSelect;
export type NewProjectAlert = typeof projectAlerts.$inferInsert;
