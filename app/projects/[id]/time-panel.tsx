import Link from "next/link";

import type { RunningTimerWithProject } from "@/lib/data/active-timers";
import type { TimeEntry } from "@/lib/db/schema";
import type { EffectiveRate } from "@/lib/rates";
import { deliverableOptions } from "@/lib/time/attribution";
import { INITIAL_LOG_TIME_STATE, type LogTimeState } from "@/lib/time/form";
import {
  timeLogHref,
  UNFILTERED_LOG,
  withProject,
} from "@/lib/time/log-query";
import { rollUpProject, type RolledUpDeliverable } from "@/lib/time/rollup";
import { TIMESHEET_PATH } from "@/lib/time/week-query";

import { LogTimeForm } from "./log-time-form";
import { OveragePanel } from "./overage-panel";
import { TimeList } from "./time-list";
import { TimeRollupPanel } from "./time-rollup";
import { TimerSection } from "./timer-section";
import { writeTimeEntry } from "./time-writes";

/**
 * The time tab: where the hours this engagement has actually cost get written
 * down.
 *
 * The clock leads, then the form, then the record. All three are ways of
 * answering one question — how long did this take — in the order the answer is
 * usually arrived at: the clock while the work is happening, the form when it
 * is being written up afterwards, and the record when somebody comes back to
 * check. A tab that put the record first would make the two common acts scroll
 * past it.
 *
 * It also means the two reads of the scope list are the same read: the picker
 * in the form and the attribution on every row are built from one query, so a
 * line cannot be called one thing above and another below.
 */
export function TimePanel({
  projectId,
  deliverables,
  entries,
  runningTimer,
  rate,
  now,
}: {
  projectId: string;
  /**
   * This project's scope list, in agreed order. The attribution picker is
   * built from it, every row's attribution is named from it, and the rollup
   * sets each line's estimate against the time logged to it — which is why
   * the status comes along too.
   *
   * Read by the page rather than here, so every query the project page makes
   * stays in one place — and so the list the picker offers is the same list
   * the write checks a submission against.
   */
  deliverables: readonly RolledUpDeliverable[];
  /** Every stretch of work logged against this project, newest first. */
  entries: readonly TimeEntry[];
  /**
   * The clock running anywhere, or null. Not scoped to this project, because
   * only one runs at a time and one on another engagement is the reason this
   * tab cannot start its own.
   */
  runningTimer: RunningTimerWithProject | null;
  /**
   * What an hour on this project is worth, resolved from the project's
   * override and its client's default. The rollup's overrun is priced at it,
   * which is the only money figure on this tab.
   *
   * Resolved by the page rather than here, for the reason the queries are: one
   * place in the app decides what a project's rate is, and the panel that
   * prices an overrun should not be a second opinion about what a NULL
   * override means.
   */
  rate: EffectiveRate;
  /** When the page was rendered, for the clock's opening elapsed figure. */
  now: Date;
}) {
  /*
    Narrowed to the three columns the picker and the sentence afterwards need,
    because this is what the closure below carries: a captured variable is
    serialised into the page, and capturing whole deliverable rows would put
    every description and timestamp on this project into the markup.
  */
  const offered = deliverables.map((deliverable) => ({
    id: deliverable.id,
    title: deliverable.title,
    estimatedMinutes: deliverable.estimatedMinutes,
  }));

  /*
    The project is captured here rather than bound onto the action, for the same
    reason it is on the scope tab: `.bind` serialises what it carries in the
    clear, so the project an hour gets billed to would be whatever the caller
    sent. A `"use server"` function declared in a server component is the form
    the compiler rewrites to encrypt its captured variables.

    The scope list is captured with it, so the attribution is checked against
    the lines this page actually offered rather than against a fresh read that
    might include a line nobody saw.
  */
  async function log(previous: LogTimeState, formData: FormData) {
    "use server";
    return writeTimeEntry(projectId, offered, previous, formData);
  }

  /*
    Worked out here, from the one read of the scope list and the one read of
    the entries this tab was given. A rollup computed from a second read could
    disagree with the list underneath it, and the figures in it are exactly
    the ones somebody would quote at a client.
  */
  const rollup = rollUpProject(deliverables, entries);

  return (
    <section className="mt-6">
      <TimerSection
        projectId={projectId}
        running={runningTimer}
        offered={offered}
        now={now}
      />
      {/*
        A rule above the form rather than more space: the clock and the log
        line are two different ways of doing one thing, and the eye needs to be
        told where one ends.
      */}
      <h3 className="mt-10 border-t border-zinc-200 pt-6 text-sm font-medium text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
        Log time
      </h3>
      <p className="mt-1 max-w-prose text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Every minute logged here counts against what this project was agreed
        for. Attributing an entry to a deliverable is optional and it is the
        part that pays off later: it is what lets the hours a line actually took
        sit beside the hours it was estimated at.
      </p>
      <LogTimeForm
        log={log}
        initialState={INITIAL_LOG_TIME_STATE}
        options={deliverableOptions(offered)}
      />
      <TimeRollupPanel rollup={rollup} />
      {/*
        Directly under the rollup, because it is a second reading of the same
        figures: the table above says how every line is doing, and this says
        which of them consumed the overrun and in what order. It draws nothing
        at all on a project inside its estimates.
      */}
      <OveragePanel rollup={rollup} rate={rate} />
      {/*
        The record, under a heading of its own. A rule above it rather than more
        space, because the form and the list are two different things to be
        doing and the eye needs to be told where one ends.
      */}
      <div className="mt-10 flex items-baseline justify-between gap-6 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Logged
        </h3>
        {/*
          Two ways out of this list, because it answers one question — what has
          this engagement cost — and the same hours answer two more. "Where did
          my week go" is the timesheet; "what has this project cost between
          these dates, and how much of it is chargeable" is the log, which is
          this list with filters on it. Both cross projects, and this list is
          where a reader is standing when they want either.
        */}
        <span className="flex items-baseline gap-4">
          <Link
            href={timeLogHref(withProject(UNFILTERED_LOG, projectId))}
            className="text-sm text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Filter this project&rsquo;s time
          </Link>
          <Link
            href={TIMESHEET_PATH}
            className="text-sm text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            This week, every project
          </Link>
        </span>
      </div>
      <TimeList
        projectId={projectId}
        entries={entries}
        deliverables={offered}
      />
    </section>
  );
}
