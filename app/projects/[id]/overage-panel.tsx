import { CaveatNote } from "@/components/form";

import {
  attributeOverage,
  hasOverage,
} from "@/lib/overage/attribution";
import {
  describeOverageTable,
  overageFigures,
  overageProblems,
  overageRows,
  OVERAGE_IS_AGAINST_ESTIMATES,
} from "@/lib/projects/overage";
import type { EffectiveRate } from "@/lib/rates";
import type { ProjectRollup } from "@/lib/time/rollup";

import { OverageTable } from "./overage-table";
import { SummaryFigure } from "./summary-figure";

/**
 * Which deliverables consumed the overage.
 *
 * The rollup above says every line's hours against its estimate, in the order
 * the scope was agreed. This panel asks the one question that order cannot
 * answer — where did the extra time go, and which line do I raise first — and
 * answers it with a ranking.
 *
 * The figures first, then the table, as on every panel here: a reader wants
 * the size of the problem before its distribution, and somebody who reads only
 * the first line has still learned the thing that matters. The figures also
 * carry what the ranking cannot account for, which is why they come before it
 * rather than after.
 *
 * Nothing is computed in the component, down to the rows: the figures, the
 * caveats and the table all arrive from `lib/projects/overage.ts` as one call
 * apiece over the attribution. The rate reaches the rows through that record
 * rather than from the prop, so the amounts in the column cannot be priced at
 * a rate other than the one the lines were valued at.
 */
export function OveragePanel({
  rollup,
  rate,
}: {
  /**
   * The same rollup the panel above was drawn from, so the ranking and the
   * variance column cannot be two different reads of the time list.
   */
  rollup: ProjectRollup;
  /**
   * What an hour on this project is worth, already resolved. Handed in rather
   * than worked out here, so there is one place in the app that decides what a
   * project's rate is and it is `resolveRate`.
   */
  rate: EffectiveRate;
}) {
  const attribution = attributeOverage(rollup, rate);

  /*
    The visibility rule is a fact about the attribution rather than about this
    tab, so it is named and tested in `lib/overage/attribution.ts` and merely
    consulted here. A project inside every estimate has no overage, and a box
    saying so is a box a reader has to dismiss.
  */
  if (!hasOverage(attribution)) return null;

  const problems = overageProblems(attribution);

  return (
    <section className="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
        Where the overage went
      </h3>
      {/*
        Above the figures, because they change how every number below them is
        read and a caveat found underneath arrives too late — the same place,
        and the same colour, the rollup and the scope summary put their own.
      */}
      {problems.map((problem) => (
        <CaveatNote key={problem} className="mt-2">
          {problem}
        </CaveatNote>
      ))}
      <dl className="mt-2 text-sm">
        {overageFigures(attribution).map((figure) => (
          <SummaryFigure key={figure.label} {...figure} />
        ))}
      </dl>
      <div className="mt-6">
        <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Ranked
        </h4>
        <p className="mt-1 max-w-prose text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {describeOverageTable(attribution)}
        </p>
        <div className="mt-3">
          <OverageTable rows={overageRows(attribution)} />
        </div>
      </div>
      {/*
        Under everything rather than over it: a reader who has come for the
        ranking should reach it without a paragraph in the way, and the caveat
        is what they need on the way back out.
      */}
      <p className="mt-4 max-w-prose text-sm leading-6 text-zinc-500 dark:text-zinc-400">
        {OVERAGE_IS_AGAINST_ESTIMATES}
      </p>
    </section>
  );
}
