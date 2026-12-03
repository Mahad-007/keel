/**
 * The state of the press that records a sweep.
 *
 * A form with no fields, which is why it has a state of its own rather than a
 * `FormState`: there is nothing to echo back and nothing to put a cursor on.
 * What the reader needs afterwards is the one thing a press like this can get
 * wrong by being invisible — whether anything happened, and how much.
 *
 * The words live here rather than in the component for the reason every other
 * form's do: a sentence assembled in markup is a sentence no test can pin, and
 * this one reports a write.
 */

/** What one press recorded. */
export type RecordedAlerts = {
  /** The day the sweep was decided as of, as a calendar date. */
  readonly on: string;
  /** How many warnings were written down. */
  readonly warnings: number;
  /** How many records were taken down after a recovery. */
  readonly withdrawn: number;
  /**
   * When the press happened, as a timestamp.
   *
   * Not shown anywhere. It is the key the live region is rendered under, so
   * two presses that produce identical text replace the node rather than
   * leaving it unchanged — unchanged text is no change at all, and a screen
   * reader would announce the first press and nothing after it.
   */
  readonly at: string;
};

/**
 * What the form renders from: the result of the last press, or what went
 * wrong with it.
 *
 * Both null before anything has been pressed, which is the state the page
 * serves. Never both set: a press either recorded something or it did not.
 */
export type RecordAlertsState = {
  /** What the last press came to, or null if there has not been one. */
  readonly recorded: RecordedAlerts | null;
  /** Why the press failed, or null. */
  readonly formError: string | null;
};

/** An untouched form: nothing pressed, nothing wrong. */
export const INITIAL_RECORD_ALERTS_STATE: RecordAlertsState = Object.freeze({
  recorded: null,
  formError: null,
});

/** The press went through. */
export function recordedAlertsState(
  recorded: RecordedAlerts,
): RecordAlertsState {
  return { recorded, formError: null };
}

/** The press was made and could not be carried out. */
export function failedRecordAlertsState(
  formError: string,
): RecordAlertsState {
  return { recorded: null, formError };
}

/**
 * What a press that found nothing to do says.
 *
 * The ordinary outcome on the second press of a day, and worth a sentence
 * rather than silence: a button that reports nothing looks like a button that
 * failed, and the whole point of this milestone is that pressing it twice is
 * harmless.
 */
export const NOTHING_RECORDED =
  "Nothing to record — every flag on the table has already been reported.";

/**
 * The problem shown when the sweep stopped partway through.
 *
 * It does not say that nothing was recorded, which is the sentence it would
 * obviously want to say, because that is not something this can know. A sweep
 * writes one record at a time and deliberately does not wrap them in a
 * transaction — a run cut off halfway has recorded the warnings it got to —
 * so "nothing was stored" would be the one line on this page that could be
 * flatly false, and false in the direction that matters: a reader told nothing
 * happened has been told the records they can see are not there.
 *
 * What it says instead is the half that is actionable either way. The table is
 * re-read after a failed press, so whatever did land is on it, and pressing
 * again records the rest — recording the same sweep twice records it once.
 */
export const RECORD_ALERTS_FAILED =
  "The warnings could not all be recorded. The table above shows what was stored, and pressing again records the rest.";

/**
 * The problem shown when the press never came back at all.
 *
 * A dropped connection, a tab suspended mid-request, a page left open across a
 * deploy. The write may or may not have gone through, which is why this says
 * so rather than claiming either — and it is safe to retry whichever way it
 * went, because recording the same sweep twice records it once.
 */
export const RECORD_ALERTS_NO_ANSWER =
  "The server never answered. Reload the page to see what was recorded.";

/**
 * What the last press came to, in one sentence, or nothing before the first.
 *
 * Two figures, each left out when it is nought, for the reason
 * `describeAlerts` leaves its clauses out: "Recorded 2 warnings" is a press
 * that did something and "took 1 record down" is a different thing it did,
 * and a sentence that reported both at nought would be the longest way
 * possible to say nothing happened.
 *
 * Four sentences rather than two clauses joined, because the second clause has
 * to be able to start the sentence: a press that only took records down reads
 * "Took 1 record down", and joining a lower-cased clause would have printed
 * it with a small t.
 */
export function recordedAlertsNotice(state: RecordAlertsState): string | null {
  const { recorded } = state;
  if (recorded === null) return null;

  const warnings =
    recorded.warnings === 1
      ? "1 warning"
      : `${recorded.warnings} warnings`;
  const taken =
    recorded.withdrawn === 1
      ? "1 record"
      : `${recorded.withdrawn} records`;

  if (recorded.warnings === 0 && recorded.withdrawn === 0) {
    return NOTHING_RECORDED;
  }
  if (recorded.withdrawn === 0) return `Recorded ${warnings}.`;
  if (recorded.warnings === 0) return `Took ${taken} down.`;
  return `Recorded ${warnings} and took ${taken} down.`;
}

/**
 * What the button says.
 *
 * "Record" rather than "Acknowledge" or "Dismiss", because recording is what
 * it does: the row stays on the table and keeps its verdict, and what changes
 * is that the studio has now been told. A button called "Dismiss" would
 * promise to make a flagged project go away, which is the one thing this page
 * must never seem to offer.
 *
 * One label whether there is anything to record or not. The sentence under it
 * says which, and a button that renamed itself to "Nothing to record" would
 * be inviting a press it had just said was pointless — while removing it would
 * take the live region reporting the last press away with it.
 */
export const RECORD_ALERTS_LABEL = "Record these warnings";
