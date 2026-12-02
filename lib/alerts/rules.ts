/**
 * The rules that decide whether a flagged project is warned about today.
 *
 * Two of them, and they pull in opposite directions on purpose.
 *
 * The first is the milestone: a warning already given is not given again. It
 * is the rule that makes the other pages worth reading — a list in which
 * everything is urgent every morning is a list nobody opens on the third day,
 * and the project that genuinely changed overnight is the one that gets lost
 * in it.
 *
 * The second is the correction to the first. A warning suppressed for ever is
 * a warning that was given once, months ago, about an engagement that is still
 * bleeding — and silence reads as "resolved" to anybody who was not looking
 * that day. So a standing flag is repeated after a fortnight, which is long
 * enough that it is not noise and short enough that it arrives inside the
 * month somebody could still do something about.
 */

/**
 * How long a warning stays said before it is said again: a fortnight.
 *
 * Fourteen days rather than seven or thirty, and the choice is about the shape
 * of the work rather than about alerting. A studio quotes and invoices
 * monthly, so a flag repeated every month would arrive at most once inside the
 * window it could be acted on; one repeated weekly would land beside the
 * weekly digest Day 041 builds and make every digest look identical. A
 * fortnight falls between, and it is two reporting cycles' notice before a
 * month closes.
 *
 * Whole days, counted as calendar days rather than as elapsed hours, because a
 * warning belongs to a day. Day 038 is the pattern for making a figure like
 * this configurable per client and per project; this one is not, yet, and
 * saying so here is better than implying the number was arrived at by anybody
 * other than whoever wrote it down.
 */
export const REMIND_AFTER_DAYS = 14;
