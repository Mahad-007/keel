import type { RiskBand } from "@/lib/health/band";
import type { CreepReason } from "@/lib/scope-creep";

/**
 * The warning on record against one project, as the rules read it.
 *
 * Five fields, and the split between them is what the rules need and what the
 * sentence needs. `band` and `reason` are what was last *said*: they are
 * compared against today's reading, and a difference in either is news.
 * `lastWarnedOn` is when it was said, which is the only thing that makes a
 * reminder possible. `firstWarnedOn` and `warnedCount` are neither — they are
 * how long this has been going on and how often it has been reported, which
 * is what a reader needs to tell a flag raised yesterday from one that has
 * been shouted at them a dozen times since September.
 *
 * Both dates are calendar dates rather than moments. A warning belongs to a
 * day: two readings taken on one Tuesday are the same warning, and the rule
 * this type serves is counted in whole days, so a time of day would be a
 * precision that the comparison throws away and that reads as the wrong day
 * for anybody east or west of UTC.
 *
 * Structural rather than converted from the stored row, so the row satisfies
 * it as it comes back from the driver. That keeps this module — and every rule
 * built on it — free of the schema: the rules can be tested from five literal
 * fields without a database, which is the whole reason they live here and not
 * in `lib/data/`.
 */
export type StandingAlert = {
  /** The band the last warning was given at. */
  readonly band: RiskBand;
  /** The worst comparison the last warning named, or none it could name. */
  readonly reason: CreepReason | null;
  /** The day this project was first warned about, and still is. */
  readonly firstWarnedOn: string;
  /** The day the most recent warning about it was given. */
  readonly lastWarnedOn: string;
  /** How many warnings have been given since the first, counting it. */
  readonly warnedCount: number;
};
