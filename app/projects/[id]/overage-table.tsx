import { OVERAGE_COLUMNS, type OverageRow } from "@/lib/projects/overage";

/**
 * Which deliverables consumed the overage, worst first.
 *
 * A table, because the question is comparative: the point of the top row is
 * that it is bigger than the one under it, and a comparison only works when
 * the figures line up in a column. The alternative — a sentence per line —
 * reads well for two and stops being scannable at six.
 *
 * Sorted, unlike the rollup table above it, and that difference is the whole
 * reason this panel exists. The rollup keeps the order the scope was agreed in
 * so a reader can hold it beside the scope tab; this one answers "which line do
 * I talk about first", and the answer has to be the first row. The sentence
 * above it says so, because a reader who does not know a table is sorted reads
 * the top row as merely the top row.
 *
 * No colour carries meaning, as on every other table here. "11h" against "1h
 * 30m" in the same column is unambiguous where a red row is a guess, and this
 * is a table somebody reads out on a call. The only emphasis is weight on the
 * title, which is what the eye scans down.
 */
export function OverageTable({ rows }: { rows: readonly OverageRow[] }) {
  return (
    <table className="w-full border-collapse text-sm">
      <caption className="sr-only">
        Each deliverable that ran past its estimate, with how far over it is,
        what that came to at the project&rsquo;s rate, and how much of the whole
        overrun it accounts for. Worst first.
      </caption>
      <thead>
        <tr className="border-b border-zinc-200 text-left text-xs font-medium uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <th scope="col" className="py-2 pr-6 font-medium">
            {OVERAGE_COLUMNS.deliverable}
          </th>
          <th scope="col" className="py-2 pr-6 text-right font-medium">
            {OVERAGE_COLUMNS.over}
          </th>
          <th scope="col" className="py-2 pr-6 text-right font-medium">
            {OVERAGE_COLUMNS.cost}
          </th>
          <th scope="col" className="py-2 text-right font-medium">
            {OVERAGE_COLUMNS.share}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.deliverableId}
            className="border-b border-zinc-100 align-baseline dark:border-zinc-900"
          >
            {/*
              The title is the row header: it is what the other three cells are
              facts about, and it is what somebody navigating by row wants read
              out before the figures. The working goes under it rather than in
              columns of its own, because the estimate and the logged total are
              already a table away on the rollup — here they are the evidence
              for the claim in the next cell, not figures to scan down.
            */}
            <th
              scope="row"
              className="py-2.5 pr-6 text-left font-medium text-zinc-900 dark:text-zinc-100"
            >
              {row.title}
              <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">
                {row.working}
              </span>
              {/*
                Only on a line still open, where the figures beside it are not
                final. On the finished rows there is nothing to add, and a note
                on every row is a note nobody reads.
              */}
              {row.standing === null ? null : (
                <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  {row.standing}
                </span>
              )}
            </th>
            <td className="py-2.5 pr-6 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
              {row.over}
            </td>
            <td className="py-2.5 pr-6 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
              {row.cost}
            </td>
            <td className="py-2.5 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
              {row.share}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
