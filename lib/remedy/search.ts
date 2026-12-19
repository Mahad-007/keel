/**
 * Finding the smallest change that satisfies a test, by asking the test.
 *
 * Every remedy in this folder is the same shape of question: what is the least
 * this number has to move before the project reads healthy? The tempting way
 * to answer it is algebra — rearrange the classifier's comparisons, solve for
 * the input, print the result. That answer is wrong in two ways that matter.
 *
 * It is wrong at the boundary, because the thresholds are inclusive. A project
 * whose burn lands exactly on four fifths of its contract is still `watch`, so
 * a remedy that solved for equality would hand back a figure that changes
 * nothing — and the figure it hands back is the one somebody puts in front of
 * a client.
 *
 * And it is wrong whenever the classifier is not a formula. Delivering the last
 * line of a scope list does not merely raise a share: it flips `scopeDelivered`,
 * which stops the nearly-spent comparison firing at all. No rearrangement of
 * the inequality finds that, because it is not in the inequality.
 *
 * So nothing here rearranges anything. The levers hand over a monotone test —
 * "would the verdict read healthy if this number were n" — and these three
 * functions walk it. The answer cannot disagree with the verdict it was found
 * from, because finding it consisted of asking the verdict.
 *
 * Monotonicity is the one thing a caller has to be right about, and it is the
 * caller's to argue: each lever's file says why its own test only ever crosses
 * from false to true once. Handed a test that wobbles, a bisection returns
 * *a* crossing rather than the first, which is why the property is asserted
 * where it can be reasoned about rather than checked here, where it cannot.
 */

/**
 * How many times a bracket may double before giving up.
 *
 * Sixty-four doublings from a cent passes every finite amount of money, so the
 * limit is not really a bound on the search — it is a bound on a search that
 * is never going to succeed. A ceiling of nought, which a threshold hand-set to
 * nothing produces, makes the test false at every price there is; without a
 * limit the loop would run until the doubling overflowed into infinity and the
 * comparison started answering nonsense.
 *
 * Returning null after a fixed number of tries says "no amount of this would
 * do it", which is the honest reading and a sentence a panel can print.
 */
export const BRACKET_LIMIT = 64;

/**
 * An integer at or above `from` where the test holds, found by doubling.
 *
 * The upper half of an exponential search, and the reason the levers need no
 * closed form for their answers. Bisection has to start from a pair that
 * brackets the crossing, and the lower end is always known — it is where the
 * number sits today, which is a value the test fails — while the upper end is
 * exactly the figure being looked for. Doubling finds one in logarithmically
 * many tries without anybody having to know how far away it is.
 *
 * The steps are `from`, `from + 1`, `from + 2`, `from + 4`: offsets from the
 * start rather than a value that doubles, so the walk cannot drift away from a
 * `from` that is negative or nought and the first few tries are the ones most
 * likely to succeed. The result is not the answer — it is only known to be at
 * or past it — and `smallestHolding` is what turns it into one.
 *
 * Null when the limit runs out, which means no reachable value satisfies the
 * test. That is a real state rather than a failure: a project whose tolerance
 * has been set to nothing cannot be priced back to healthy at any figure.
 */
export function bracketUp(
  from: number,
  holds: (value: number) => boolean,
  limit: number = BRACKET_LIMIT,
): number | null {
  if (holds(from)) return from;

  let offset = 1;
  for (let tries = 0; tries < limit; tries += 1) {
    const at = from + offset;
    if (holds(at)) return at;
    offset *= 2;
  }
  return null;
}

/**
 * The smallest integer in `[lo, hi]` where the test holds, or null if none
 * does.
 *
 * The half of the search that produces the figure a reader is shown. The
 * bracket establishes that somewhere at or below `hi` the test turns true;
 * this finds where, and "where" is the whole answer — a remedy is not a price
 * that works, it is the *lowest* price that works, because the difference
 * between the two is money somebody is asking a client for and cannot justify.
 *
 * It assumes the test crosses from false to true exactly once over the range.
 * That is the levers' property to argue and they each argue it; handed a test
 * that crosses twice this returns a crossing rather than the first one, which
 * is why the assumption is stated rather than checked.
 *
 * `hi` is tried before anything else, so a range the test never satisfies
 * costs one call and comes back null rather than an off-by-one dressed up as
 * an answer. The bisection that follows holds the invariant that the test
 * holds at `high` and has not been seen to hold below `low`, which is what
 * makes the value it converges on the first one.
 */
export function smallestHolding(
  lo: number,
  hi: number,
  holds: (value: number) => boolean,
): number | null {
  if (hi < lo) return null;
  if (!holds(hi)) return null;

  let low = lo;
  let high = hi;
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (holds(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * The largest integer in `[lo, hi]` where the test holds, or null if none
 * does.
 *
 * `smallestHolding` with the direction reversed, and it is a second function
 * rather than the first one with a flag because the two answer opposite
 * questions about opposite levers. Raising a price makes a project healthier,
 * so the price lever wants the first figure that works. Lowering a rate makes
 * it healthier, so the rate lever wants the *last* one — the most it can still
 * charge — and a lever handed the wrong end of its own range would quote the
 * smallest rate that reads healthy, which is nothing an hour.
 *
 * The same single-crossing assumption, from the other side: the test is taken
 * to hold from `lo` up to some point and then stop. `lo` is tried first for
 * the same reason the other tries `hi` — a range nothing satisfies is one call
 * and a null, rather than a bisection converging on a value that does not.
 *
 * The midpoint rounds towards `hi` rather than away from it, which is what
 * keeps the loop moving: rounding down on a two-value range would re-ask the
 * value already known to hold and never narrow.
 */
export function largestHolding(
  lo: number,
  hi: number,
  holds: (value: number) => boolean,
): number | null {
  if (hi < lo) return null;
  if (!holds(lo)) return null;

  let low = lo;
  let high = hi;
  while (low < high) {
    const mid = high - Math.floor((high - low) / 2);
    if (holds(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}
