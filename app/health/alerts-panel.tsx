import type { ProjectAlertDecision } from "@/lib/alerts/sweep";
import { describeAlerts, describeRecording } from "@/lib/alerts/words";

import { RecordAlertsForm } from "./record-alerts-form";

/** Ties the panel's region to the heading that names it. */
const HEADING_ID = "alerts-heading";

/**
 * What has been reported out of the table above, and the press that records
 * the rest.
 *
 * Under the table rather than over it, for the reason the basis section is:
 * the rows are what a reader came for, and this is about the rows rather than
 * part of them. The alert column has already said, row by row, which flags are
 * new; this is the count and the one action.
 *
 * Three lines in a fixed order — the count, the press, then what the press
 * does — because that is the order the questions arrive in. How much is there,
 * what can I do about it, and what will that change.
 */
export function AlertsPanel({
  swept,
  record,
}: {
  /** The decisions the table above was rendered from. */
  swept: readonly ProjectAlertDecision[];
  /** The write, declared by the page that served this panel. */
  record: Parameters<typeof RecordAlertsForm>[0]["record"];
}) {
  return (
    <section
      aria-labelledby={HEADING_ID}
      className="mt-10 max-w-prose border-t border-zinc-200 pt-6 dark:border-zinc-800"
    >
      <h2
        id={HEADING_ID}
        className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
      >
        Alerts
      </h2>
      {/*
        The count first, because on a good day it is the only line here worth
        reading: "8 already reported" is a morning with nothing to do in it.
      */}
      <p className="mt-3 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
        {describeAlerts(swept)}
      </p>
      <div className="mt-4">
        <RecordAlertsForm record={record} />
      </div>
      {/*
        What the press does, under it rather than over it. A reader who has
        decided to press needs nothing; one who has not is the one who reads
        this, and the sentence is also the only thing on the page that explains
        what the alert column is for.
      */}
      <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {describeRecording(swept)}
      </p>
    </section>
  );
}
