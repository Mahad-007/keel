/**
 * The press that records the warnings this page is showing.
 *
 * No `"use server"` at the top of this file, the same arrangement as the write
 * modules beside the project tabs. There is nothing to capture here — the
 * sweep is over the whole studio and takes no id — but keeping it a plain
 * function means it is testable without a page, and means the only registered
 * endpoint is the closure the page declares around it rather than this
 * function under its own name.
 *
 * As everywhere else, the record says what was reported and not who was
 * holding the page. Phase 8 answers the second question from the session.
 */

import { revalidatePath } from "next/cache";

import {
  failedRecordAlertsState,
  RECORD_ALERTS_FAILED,
  recordedAlertsState,
  type RecordAlertsState,
} from "@/lib/alerts/form";
import { countByOutcome, countWarnings } from "@/lib/alerts/sweep";
import { sweepProjectAlerts } from "@/lib/data/project-alerts";
import { utcCalendarDate } from "@/lib/dates";
import { HEALTH_PATH } from "@/lib/health/route";

/**
 * Sweeps the studio, records what it finds, and says what it recorded.
 *
 * The day is read here rather than taken from the page, and that is the point
 * of the press being a press. A page rendered this morning and left open until
 * tonight would otherwise record tonight's warnings under this morning's date,
 * and a record dated to the wrong day is a reminder that arrives on the wrong
 * one. The reading is taken again too — `sweepProjectAlerts` builds the
 * portfolio inside itself — so what gets stored is what is true at the moment
 * of the press rather than what the page happened to be showing.
 *
 * That means the figures reported back can differ from the table the reader
 * pressed under, and saying the figures rather than "done" is what makes that
 * visible: a press that recorded three warnings beneath a table showing two is
 * a studio where something moved, and the page re-renders with the third.
 *
 * Safe to press twice, which is the milestone stated as a property of the
 * button. The second press finds every flag already on record, writes nothing,
 * and says so.
 */
export async function writeRecordedAlerts(
  _previous: RecordAlertsState,
  _formData: FormData,
): Promise<RecordAlertsState> {
  let sweep;
  try {
    sweep = await sweepProjectAlerts(utcCalendarDate(new Date()));
  } catch (error) {
    // The reader cannot act on a driver error, but the logs should keep it.
    console.error("writeRecordedAlerts: could not record the warnings", error);
    return failedRecordAlertsState(RECORD_ALERTS_FAILED);
  } finally {
    /*
      Re-read either way, which is the point of doing it here rather than on
      the way out of the happy path.

      A sweep is not a transaction: it writes one record per project, so a run
      that fails halfway has recorded the warnings it got to. Those rows are
      standing, and a page left showing "New" against them would be telling a
      reader that a warning they have already been given is still waiting to
      be — and the obvious response to that is to press again, which would now
      genuinely record nothing.
    */
    revalidatePath(HEALTH_PATH);
  }

  return recordedAlertsState({
    on: sweep.on,
    warnings: countWarnings(sweep.decisions),
    withdrawn: countByOutcome(sweep.decisions).withdraw,
    at: new Date().toISOString(),
  });
}
