import type { AlertCell as AlertCellReading } from "@/lib/alerts/words";

/**
 * Whether this project's verdict is news, and what has already been said.
 *
 * Two things in one cell, read at two distances: the word, and the line under
 * it saying when the studio was last told. The same shape `VerdictCell` keeps
 * beside it, deliberately — a reader runs down the labels and stops on the
 * ones that are new, then reads the line under the row they stopped on.
 *
 * No colour, for the same reason the verdict beside it has none: a column of
 * eleven coloured cells is a column nobody reads a word of, and the word is
 * the point. The only emphasis is weight, and it marks the rows with something
 * new to say rather than the rows that are flagged — which is the distinction
 * this whole column exists to draw. A project that has been over scope since
 * September is still in trouble and is not news, and the verdict column to the
 * left is where it says so.
 */
export function AlertCell({ cell }: { cell: AlertCellReading }) {
  return (
    <>
      {/*
        The label in the page's own text colour either way, with weight on the
        rows that are asking for something. A row with nothing new has to not
        compete with one that has.
      */}
      <span
        className={
          cell.warning
            ? "font-medium text-zinc-900 dark:text-zinc-100"
            : "text-zinc-700 dark:text-zinc-300"
        }
      >
        {cell.label}
      </span>
      {/*
        The line under the label rather than beside it, so the column stays one
        word wide down the page. Absent on a project nobody has ever flagged,
        which is most of them on a good day: a sentence on every row saying
        the table is fine is a sentence nobody reads, and the rows it mattered
        on would look like the rest.
      */}
      {cell.sentence === null ? null : (
        <span className="mt-0.5 block text-xs leading-5 text-zinc-600 dark:text-zinc-400">
          {cell.sentence}
        </span>
      )}
    </>
  );
}
