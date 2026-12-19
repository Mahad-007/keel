import type { BurnSummary } from "@/lib/burn";
import {
  describeRemedyLead,
  remedyFigures,
  REMEDY_HEADING,
  REMEDY_IS_AGAINST_LOGGED_HOURS,
} from "@/lib/projects/remedy";
import { projectRemedySubject } from "@/lib/projects/remedy-subject";
import { needsRemedy, whatWouldItTake } from "@/lib/remedy/remedies";
import type { ScopeLine } from "@/lib/scope";
import type { CreepThresholds } from "@/lib/scope-creep";

import { SummaryFigure } from "./summary-figure";

/**
 * What would bring this project back to healthy.
 *
 * The banner at the top of the tab reaches a conclusion and says what it was
 * reached from. This is the only thing on the page that says what to do about
 * it — three changes, each the least that would clear the flag on its own, in
 * the units somebody would act in: a contract value, an hourly rate, and hours
 * of the agreed work signed off.
 *
 * It is the figures a reader came for rather than advice. Which of the three to
 * take is a judgement about a client relationship, and the panel deliberately
 * does not have one — it puts the three numbers side by side with what each one
 * costs, and leaves the choice where it belongs.
 *
 * Nothing is computed here. The subject is `lib/projects/remedy-subject.ts`, the
 * search is `lib/remedy/`, the words are `lib/projects/remedy.ts`, and this maps
 * a lead, three figures and a closing caveat onto markup.
 */
export function RemedyPanel({
  summary,
  lines,
  thresholds,
}: {
  /** The burn, which carries the price, the hours and the rate. */
  summary: BurnSummary;
  /** The scope list, which carries the work and what it was estimated at. */
  lines: readonly ScopeLine[];
  /**
   * The figures this project is judged by: its own, else its client's, else
   * the app's.
   *
   * Resolved by the panel above rather than here, for the reason the banner's
   * are — a remedy is only defensible at the threshold the verdict was reached
   * at, and a component that resolved its own would be able to quote a change
   * order against a flag the page never showed.
   */
  thresholds: CreepThresholds;
}) {
  const subject = projectRemedySubject(summary, lines, thresholds);

  /*
    Only a flagged project has anything to answer, and whether it is flagged is
    a fact about the readings rather than about this tab — so it is decided and
    tested in `lib/remedy/remedies.ts` and merely consulted here. A healthy
    project would get a panel full of the figures it already has, and one whose
    burn could not be valued would get a change order quoted against hours
    nobody has priced.
  */
  if (!needsRemedy(subject)) return null;

  const remedies = whatWouldItTake(subject);

  return (
    <section className="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {REMEDY_HEADING}
      </h3>
      {/*
        Above the figures rather than below them, because it says what they are:
        three alternatives, each the least that would do it. A reader who met the
        three rows first would read them as three steps of one plan and conclude
        the project needs all of it.
      */}
      <p className="mt-2 max-w-prose text-sm leading-6 text-zinc-600 dark:text-zinc-300">
        {describeRemedyLead(remedies)}
      </p>
      <dl className="mt-2 text-sm">
        {remedyFigures(remedies, subject).map((figure) => (
          <SummaryFigure key={figure.label} {...figure} />
        ))}
      </dl>
      {/*
        Last, in secondary text, for the reason the burn panel's own caveat sits
        there: it is about how far to trust the figures rather than about the
        project, and a reader who has decided which lever to pull has already
        stopped reading.
      */}
      <p className="mt-4 max-w-prose text-sm leading-6 text-zinc-500 dark:text-zinc-400">
        {REMEDY_IS_AGAINST_LOGGED_HOURS}
      </p>
    </section>
  );
}
