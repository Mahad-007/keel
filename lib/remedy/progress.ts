/**
 * The scope list as the delivery lever has to see it: minutes, and the lines
 * those minutes cannot account for.
 *
 * `CreepReadings` carries the delivered *share*, which is all a verdict needs
 * and not enough to move. A share cannot say what the next percentage point
 * costs, and "deliver another nine percent of the estimate" is not an
 * instruction anybody can act on — the figure somebody acts on is hours, and
 * hours are minutes over a total this type carries and the readings do not.
 *
 * The count is here for the one decision the minutes cannot make. Finishing the
 * list is not the same as delivering every estimated minute: a line nobody
 * sized weighs nothing in either total, so a project can sign off all of its
 * estimate and still have three deliverables outstanding. That difference
 * decides whether the nearly-spent flag goes quiet, which is the difference
 * between a lever that clears the verdict and one that only narrows the gap.
 *
 * It is `unestimatedUndeliveredCount` from `lib/scope.ts`, named identically so
 * that the field and the function it is filled from cannot drift — an estimate
 * of nought is what this app means by unsized, and that convention is stated
 * once, there.
 */
export type ScopeProgress = {
  /** Estimated minutes on the lines already signed off. */
  readonly deliveredMinutes: number;
  /** Estimated minutes on the whole agreed list. */
  readonly totalMinutes: number;
  /**
   * Lines still open with no estimate on them, which the delivered total gives
   * no weight to.
   *
   * Invisible to a share weighted by minutes, so delivering every minute on the
   * list would leave them open — which is the whole reason the count is here
   * rather than only the two totals.
   */
  readonly unestimatedUndeliveredCount: number;
};

/**
 * Whether signing off this much estimate would finish the agreed list.
 *
 * The question `allDelivered` asks of real rows, asked of a hypothetical — and
 * asked because of what the answer does to the money axis rather than the
 * delivery one. A project that has spent four fifths of its price is flagged
 * right up until the last line lands, at which point the flag goes out: four
 * fifths of the price for all of the work is a job well done, and the remaining
 * fifth is profit rather than runway. So "deliver the rest of it" can clear a
 * verdict that no amount of partial delivery would touch, and this is the line
 * where the calculator finds that out.
 *
 * Two ways of not knowing, both answered no:
 *
 *   - **Nothing estimated.** With no total there is no share to move and no
 *     reading of what finishing would mean.
 *   - **Open lines the minutes cannot see.** Delivering every estimated minute
 *     leaves them open, so the list is not finished however much lands.
 *
 * It says nothing about whether the list is finished *already*. A project whose
 * every line is signed off has that recorded against it as a fact, and a
 * hypothetical has no business overwriting a fact — `withDeliveredMinutes` adds
 * this to what the project already says rather than replacing it.
 */
export function wouldFinishScope(
  progress: ScopeProgress,
  deliveredMinutes: number,
): boolean {
  if (progress.totalMinutes <= 0) return false;
  if (progress.unestimatedUndeliveredCount > 0) return false;
  return deliveredMinutes >= progress.totalMinutes;
}
