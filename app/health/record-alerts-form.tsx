"use client";

import { useActionState } from "react";

import { AlertNote, SubmitButton } from "@/components/form";
import {
  failedRecordAlertsState,
  INITIAL_RECORD_ALERTS_STATE,
  RECORD_ALERTS_NO_ANSWER,
  recordedAlertsNotice,
  type RecordAlertsState,
} from "@/lib/alerts/form";

/**
 * The press that records the warnings on the table above it.
 *
 * A form with no fields, and a button whose whole meaning is that it has been
 * pressed: what gets recorded is the reading directly above it, at the moment
 * of the press. That is the same arrangement `TakeSnapshotForm` makes, and for
 * the same reason — the thing being recorded is the thing the reader is
 * looking at.
 *
 * It is a press rather than something the page does on its own, and that is
 * the decision this milestone turns on. Recording on a read would mean the
 * first reader of the morning silenced the page for everyone, including
 * themselves on the next reload: the warnings would come down before anybody
 * had acted on them. A press is also the only moment at which somebody can
 * honestly be said to have been told.
 *
 * `secondary` rather than `primary`, because the page is for reading. The
 * button is the thing next to the table rather than the thing the table is
 * for, and a filled black button under eleven rows of figures would read as
 * the action the page wanted.
 *
 * A client component for the reason every other form here is one.
 * `useActionState` is what keeps the result of the press on screen afterwards,
 * and nothing else can report a count back without navigating away from the
 * table it is about.
 */
export function RecordAlertsForm({
  record,
  label,
}: {
  /** The write, declared by the page that served this form. */
  record: (
    previous: RecordAlertsState,
    formData: FormData,
  ) => Promise<RecordAlertsState>;
  /**
   * What the button says, which depends on whether there is anything to
   * record.
   *
   * Decided by the page from the sweep it rendered rather than here, so the
   * button and the summary beside it are describing one reading. A label this
   * component chose would be a second opinion about what the table shows.
   */
  label: string;
}) {
  /*
    The press has to come back with a state even when the call itself fails.

    `useActionState` has no answer for a rejected action: the rejection escapes
    the dispatch and takes the page to an error boundary, which here would
    replace a table somebody was reading with an error screen. A dropped
    connection, a tab suspended mid-request and an aborted request all reject.
  */
  async function attempt(
    previous: RecordAlertsState,
    formData: FormData,
  ): Promise<RecordAlertsState> {
    try {
      return await record(previous, formData);
    } catch (error) {
      // Nothing a reader can act on beyond reloading, but worth a line in the
      // console for whoever is looking into why presses are failing.
      console.error("record alerts: the server never answered", error);
      return failedRecordAlertsState(RECORD_ALERTS_NO_ANSWER);
    }
  }

  const [state, formAction] = useActionState(
    attempt,
    INITIAL_RECORD_ALERTS_STATE,
  );
  const notice = recordedAlertsNotice(state);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      {state.formError === null ? null : (
        <AlertNote>{state.formError}</AlertNote>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton variant="secondary" pendingLabel="Recording…">
          {label}
        </SubmitButton>
        {/*
          Rendered empty rather than conditionally, because a live region has
          to be in the document before the text arrives for a screen reader to
          notice it appearing. `status` rather than `alert`: the warnings were
          recorded as asked, which is worth saying and not worth interrupting
          for.

          Keyed on the moment of the press, so two presses that produce
          identical text replace the node rather than leaving it unchanged —
          unchanged text is no change at all, and the second press would go
          unannounced.
        */}
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-zinc-600 dark:text-zinc-400"
        >
          {notice === null ? null : (
            <span key={state.recorded?.at}>{notice}</span>
          )}
        </p>
      </div>
    </form>
  );
}
