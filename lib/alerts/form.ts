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
