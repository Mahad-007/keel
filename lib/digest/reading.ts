import {
  BLIND_SPOT_CLAUSE,
  gapCell,
  NO_FIGURE,
  REASON_CLAUSE,
  riskBandLabel,
  shareCell,
} from "@/lib/health/words";
import { formatMinutes } from "@/lib/minutes";
import { formatCents } from "@/lib/money";
import {
  hasContractValue,
  NO_CONTRACT_VALUE_LABEL,
} from "@/lib/projects/detail";
import { lineText } from "@/lib/text";
import { describeWeek } from "@/lib/time/week";

import type { WeeklyDigest } from "./digest";
import { digestEntryBand, type DigestEntry } from "./entry";
import { digestHealthUrl, digestProjectUrl } from "./links";
import type { DigestMovement } from "./movement";
import {
  describeDigest,
  describeDigestHistory,
  describeOmitted,
  describeRecordedWarning,
  DIGEST_FIGURE_LABELS,
  DIGEST_FOOTER,
  DIGEST_TITLE,
  digestBasis,
  digestMovementClause,
  digestMovementLabel,
  digestSubject,
  FIRST_REPORTED_IN_WEEK,
  NOTHING_TO_LIST,
  UNNAMED_CLIENT,
  UNNAMED_PROJECT,
} from "./words";

/**
 * One digest line, read: every string a renderer prints, decided once.
 *
 * The same arrangement `portfolioReading` makes for a table row and
 * `alertCell` for a cell, and here it is doing more work than either, because
 * there are two renderers rather than one. An HTML line and a plain-text line
 * are the same claims in two layouts — and a renderer that formatted a share
 * for itself would be a second rounding, which is how a reader comes to be
 * mailed "80%" and shown "79%" for the same project in the same message.
 *
 * So nothing below this point knows what a cent or a fraction is. The HTML
 * renderer lays strings out in markup, the text renderer lays the same strings
 * out in columns, and the one thing they cannot do is disagree.
 */

/**
 * A name as it goes onto a line: flattened, and never nothing.
 *
 * The two names are the only free text in the message, and both failures they
 * can carry are failures of the line rather than of the name. A newline in one
 * forges an entry — the layout of a plain-text digest *is* its line breaks, so
 * "Site rebuild\n7. Recovered — Payments" renders as two lines, the second
 * saying a flagged engagement came good. And a name that was nothing but
 * whitespace or controls collapses to the empty string, which leaves a heading
 * with a separator either side of nothing and an HTML link with no words in
 * it.
 *
 * Both are `lineText`'s to answer, and it answers them in one call because the
 * second depends on the first: whether anything is left to see is a question
 * about the flattened value, not the stored one. What is left for this
 * function is the word — `UNNAMED_PROJECT` or `UNNAMED_CLIENT` — which is a
 * decision about the message rather than about text, and belongs beside the
 * rest of the message's vocabulary.
 *
 * Asked here, where a name enters a line, rather than in the renderers: there
 * are two of those and it is the one that forgot that anybody would read.
 */
export function digestName(value: string, fallback: string): string {
  return lineText(value) ?? fallback;
}

/**
 * What the hours have cost, as a digest line reads it, or a dash.
 *
 * `burnedCents` is already null for an unvalued burn — `digestEntry` puts it
 * through `hasValuedBurn` precisely so no later reader has to know that an
 * unvalued burn is honestly nought cents — so this is the dash convention
 * applied to an absence that has already been decided.
 *
 * It is worth saying what the null is protecting against, because the same
 * figure is the single most reassuring thing this app could get wrong: a
 * digest reading "$0.00 burned" beside eighty logged hours is a message that
 * tells a studio an engagement is free. The dash says there is no figure, and
 * the logged hours on the line beside it say why anybody should care.
 *
 * A valued burn of nought prints as $0.00, because that is a measurement: the
 * rate is set and nobody has logged anything against it yet.
 */
export function digestBurned(entry: DigestEntry): string {
  const { burnedCents } = entry;
  return burnedCents === null ? NO_FIGURE : formatCents(burnedCents);
}

/**
 * What the engagement was agreed for, as a digest line reads it.
 *
 * `NO_CONTRACT_VALUE_LABEL` rather than the dash, which is the one place this
 * file departs from the figure convention and it is the project page's
 * departure, borrowed. "Not set" is a fact about a form somebody has not
 * filled in; a dash says a figure could not be read. The distinction is the
 * whole of an unreadable entry — the warning standing against it cannot be
 * checked because this field is empty, and a reader has to know it is a field
 * rather than a measurement.
 *
 * `hasContractValue` asked rather than a test on the number, so the digest and
 * the burn panel agree about what nought in that column means: a contract
 * value of zero is a project nobody priced, not an engagement agreed for
 * nothing.
 */
export function digestContracted(entry: DigestEntry): string {
  const { contractValueCents } = entry;
  return hasContractValue(contractValueCents)
    ? formatCents(contractValueCents)
    : NO_CONTRACT_VALUE_LABEL;
}

/** One figure on a digest line: what it is called and what it says. */
export type DigestFigure = {
  /** What the figure is called, in the words the pages use. */
  readonly label: string;
  /** The figure itself, or what stands in for it when there is none. */
  readonly value: string;
};

/**
 * The six figures of one digest line, in the order a reader asks for them.
 *
 * A list rather than six named fields, because what the two renderers do with
 * them is lay them out: the HTML puts them in a row of cells and the text puts
 * them on one line separated by middots, and both want to iterate. Named
 * fields would have each renderer spelling out the same six labels in the same
 * order, which is two places for a seventh figure to be forgotten.
 *
 * No figure is left out when it cannot be read, which is the opposite of the
 * decision the opening summary makes about its counts. A summary is a sentence
 * and an absent clause there reads as nothing to report; a line of figures is
 * a shape, and a line with five figures on it where every other line has six
 * makes a reader count rather than read. The dash is the honest value, and the
 * clause under the line says why it is a dash.
 *
 * `shareCell` and `gapCell` are the portfolio's own formatters, borrowed
 * rather than restated, so a reader who scans the digest and opens the health
 * page does not find 80% become 79%. `formatMinutes` for the hours, which is
 * the one figure here that is not money or a share.
 */
export function digestFigures(entry: DigestEntry): readonly DigestFigure[] {
  return [
    { label: DIGEST_FIGURE_LABELS.contracted, value: digestContracted(entry) },
    { label: DIGEST_FIGURE_LABELS.burned, value: digestBurned(entry) },
    {
      label: DIGEST_FIGURE_LABELS.logged,
      value: formatMinutes(entry.loggedMinutes),
    },
    {
      label: DIGEST_FIGURE_LABELS.consumed,
      value: shareCell(entry.consumedShare),
    },
    {
      label: DIGEST_FIGURE_LABELS.delivered,
      value: shareCell(entry.deliveredShare),
    },
    { label: DIGEST_FIGURE_LABELS.gap, value: gapCell(entry.gap) },
  ];
}

/**
 * Which comparison a digest line is explained by, or none it could name.
 *
 * This week's reason where there is one, which is four of the six movements.
 *
 * The record's reason where this week has none and the line's verdict is the
 * record's too — an unreadable project, whose price or rate went missing.
 * `digestEntryBand` falls back to the recorded band for exactly that case, and
 * this is the same fallback applied to the clause beside it: a line reading
 * "Over scope" with no reason under it would be a warning a reader cannot
 * check *or* account for.
 *
 * Null for a recovery, which is the case this must not fall back on. A
 * recovered project reads `healthy` now, and `REASON_CLAUSE` holds the reasons
 * a project is *flagged* — printing the record's reason under an on-track
 * verdict would put "Burn has passed the contract value" on the one line in
 * the message that is good news. What it recovered from is a separate sentence
 * about the record, which is what `digestRecordClause` is for.
 *
 * Null also for a flagged entry with no reason at all. Not reachable from
 * `assessScopeCreep` — a flagged verdict is the worst of its own reasons — and
 * the honest answer is an absent clause rather than a borrowed one.
 */
export function digestReasonClause(entry: DigestEntry): string | null {
  if (entry.reason !== null) return REASON_CLAUSE[entry.reason];
  if (entry.movement !== "unreadable") return null;
  return entry.recordedReason === null
    ? null
    : REASON_CLAUSE[entry.recordedReason];
}

/**
 * What the warning on record said, where that is not already what the line
 * says.
 *
 * Three movements need it and three do not, and the three that do not are the
 * reason this is a function rather than a field copied onto every line:
 *
 *   - **`raised`** has no record. Nothing to say, and it is named in the
 *     condition rather than left to the null fields: `classifyDigestMovement`
 *     only answers `raised` for a project with no record, so the fields are
 *     null today — but the type allows a movement and a record together, and
 *     what that combination would print is "nobody has been told about this
 *     yet" directly above what the warning on record said. A line that
 *     contradicts itself is worse than a line missing a clause, so the
 *     movement is asked rather than inferred.
 *   - **`standing`** is on record saying exactly this. `sameWarning` decided
 *     that, so repeating the record under the verdict would be the same
 *     sentence twice on one line.
 *   - **`unreadable`** shows the record *as* its verdict and reason, because
 *     this week's figures could not be read. Saying it again below would be
 *     the third copy.
 *
 * What is left is the three movements where the record disagrees with the line
 * above it, and that disagreement is the whole value of a weekly message:
 * `worsened` and `changed` say what it was before, and `recovered` says what
 * it came back from — which is the only thing on a good-news line a reader
 * could act on.
 *
 * Null without both halves of the record. A band with no reason or a reason
 * with no band is a row written by something other than the sweep, and half a
 * sentence about a warning is worse than none.
 */
export function digestRecordClause(entry: DigestEntry): string | null {
  const { movement, recordedBand, recordedReason } = entry;
  if (
    movement === "raised" ||
    movement === "standing" ||
    movement === "unreadable"
  ) {
    return null;
  }
  if (recordedBand === null || recordedReason === null) return null;

  return describeRecordedWarning(recordedBand, recordedReason);
}

/**
 * What the verdict on this line could not see, or nothing.
 *
 * One clause, because the entry carries one blind spot: `digestEntry` keeps
 * the first and drops the rest, the classifier having put the money gap before
 * the scope one. A message has no room for the second, and the project page
 * has both.
 *
 * `BLIND_SPOT_CLAUSE` rather than `BLIND_SPOT_SENTENCE`, which is the choice
 * worth naming. The banner's version is two sentences — the consequence, then
 * the form that fixes it — and that is right on a page where the form is a tab
 * away. A digest line has the project's link on it, which is the whole of what
 * the second sentence was doing, and twelve two-sentence caveats is a message
 * nobody reads to the bottom of.
 *
 * It is the one clause an unreadable line most needs, and the reason it is not
 * redundant with the figures above it: a reader seeing three dashes and "Not
 * set" knows something is missing and not which thing, and the warning
 * standing against the project cannot be checked until somebody fills it in.
 */
export function digestCaveat(entry: DigestEntry): string | null {
  const { blindSpot } = entry;
  return blindSpot === null ? null : BLIND_SPOT_CLAUSE[blindSpot];
}

/**
 * One digest line, as a renderer reads it.
 *
 * Ten fields, nine of them strings already decided and one the movement,
 * which is the only thing a renderer is allowed to branch on — and it branches
 * on it for weight rather than for words: a first warning has to be findable
 * in a message somebody is skimming, and that is a two-way distinction over
 * six movements.
 *
 * Four separate clause fields rather than one block of prose, because they
 * answer different questions and a line that joined them would be a paragraph.
 * The verdict is where this project is and which comparison put it there. The
 * movement clause is what has happened to it since anybody was told. The
 * record says what was said before. The history says how long it has been
 * going on. A reader scanning the headings reads none of them; one who has
 * stopped at a line reads them in that order and stops when they have what
 * they came for.
 *
 * Each of the four is one *whole* clause, which is the correction worth
 * naming. The verdict and the history were each two fields for a renderer to
 * join, and both renderers joined them identically through a helper they had
 * to remember to call. What a renderer gets now is the sentence; what it does
 * with it is indentation or a `<p>`.
 *
 * `url` is absolute or relative according to the base the renderer was given,
 * and it is on the reading rather than built in the markup because the plain-
 * text version needs the same address written out — a text digest whose links
 * were paths would be a message whose every entry was a dead end.
 */
export type DigestEntryReading = {
  /** What has happened to this project's standing. Weight only. */
  readonly movement: DigestMovement;
  /** The heading on the line, in the reader's words rather than the record's. */
  readonly heading: string;
  /** What the project is called. */
  readonly project: string;
  /** Whose engagement it is. */
  readonly client: string;
  /** Where the line points. */
  readonly url: string;

  /** The verdict the line stands on, with the comparison behind it. */
  readonly verdict: string;
  /** What has happened to it since anybody was told. */
  readonly clause: string;
  /** What the warning on record said, where the line disagrees with it. */
  readonly record: string | null;
  /** What the verdict could not see, or nothing. Usually nothing. */
  readonly caveat: string | null;

  /**
   * What has already been reported about it, when, and whether it is new — or
   * nothing, on the one line whose movement has already said it.
   */
  readonly history: string | null;

  /** The six figures, each already written out. */
  readonly figures: readonly DigestFigure[];
};

/**
 * One line, read.
 *
 * The call both renderers make, so every string on a line came from one
 * reading of one entry. The pieces stay exported because each is worth testing
 * on its own, but nothing rendering a line should be asking for them one at a
 * time — the verdict, the clauses under it and the six figures beside it are
 * all claims about the same project at the same moment, and a renderer that
 * assembled its own selection of them could print a verdict from one entry and
 * a reason from another.
 *
 * `digestEntryBand` for the verdict rather than `entry.band`, which is the one
 * substitution in this function worth stopping at. An unreadable line's live
 * band is `unassessed` — the figures went missing this week — and labelling it
 * that would file an engagement last reported as over scope under "Not
 * assessed", on the strength of a field somebody deleted. The band on the
 * record is the last thing anybody knew about it, and it is what the warning
 * standing against it says.
 *
 * The base URL defaults to empty, which produces relative links. That is the
 * preview's case and the safe default: a message that needs absolute links is
 * one somebody is about to send, and whoever sends it knows the origin.
 *
 * The history is dropped on a first warning, which is the one line in the
 * message that would otherwise say the same thing twice. `raised` means no
 * record exists, so `describeDigestHistory` answers "Not reported before." —
 * and the clause directly above it already reads "Flagged for the first time,
 * so nobody has been told about it yet." The two are one fact at one
 * resolution, and a reader who has the sentence does not need the summary of
 * it. Every other movement is derived from a record, so every other line has
 * a count and dates worth printing.
 *
 * It is conditioned on the movement rather than on the count, because the
 * movement is what makes it redundant. `digestEntry` gives a raised line a
 * count of nought and nothing else a count of nought, so the two conditions
 * pick out the same lines today; the one written here is the one that stays
 * true if that ever stops being so.
 *
 * The two names go through `digestName`, and they are the only free text on a
 * line — everything else here is a constant, a date or a number already
 * formatted. A name is stored as typed, and the column will hold a newline
 * that forges an entry and a control character that leaves the name empty;
 * both are flattened here rather than in the text renderer, because it is the
 * renderer that forgot that would be the one anybody read.
 */
export function digestEntryReading(
  entry: DigestEntry,
  baseUrl = "",
): DigestEntryReading {
  return {
    movement: entry.movement,
    heading: digestMovementLabel(entry.movement),
    project: digestName(entry.projectName, UNNAMED_PROJECT),
    client: digestName(entry.clientName, UNNAMED_CLIENT),
    url: digestProjectUrl(baseUrl, entry.projectId),

    verdict: verdictSentence(
      riskBandLabel(digestEntryBand(entry)),
      digestReasonClause(entry),
    ),
    clause: digestMovementClause(entry.movement),
    record: digestRecordClause(entry),
    caveat: digestCaveat(entry),

    history:
      entry.movement === "raised"
        ? null
        : historySentence(
            describeDigestHistory(entry),
            entry.firstReportedInWeek ? FIRST_REPORTED_IN_WEEK : null,
          ),

    figures: digestFigures(entry),
  };
}

/**
 * A whole digest, as a renderer reads it.
 *
 * Everything above the list, the list, and everything under it — each piece a
 * string that has already been decided, so the HTML renderer and the text
 * renderer differ in layout and in nothing else. That is the whole point of
 * the file: two renderings of one message must be the same message, and the
 * only way to promise that is for the words to be chosen once.
 *
 * `nothingToList` and `omitted` are both nullable and they are not two
 * spellings of the same absence. One says the studio had nothing to report;
 * the other says the message is shorter than the studio. A week can have
 * neither, either, or — with the cap set to nothing — both.
 */
export type DigestReading = {
  /** What the message is called where it arrives. */
  readonly subject: string;
  /** What it is called at the top of itself. */
  readonly title: string;
  /** The week it reports on, as a heading. */
  readonly week: string;
  /** What it adds up to, in one line. */
  readonly summary: string;

  /** The lines, worst first. */
  readonly entries: readonly DigestEntryReading[];
  /** What stands in for the list when there is nothing in it. */
  readonly nothingToList: string | null;
  /** What the cap left out, or nothing where it left nothing out. */
  readonly omitted: string | null;

  /**
   * What the figures are, and are not, a reading of — or nothing, for a
   * studio with no figures in its message at all.
   */
  readonly basis: string | null;
  /** Where to go for the whole studio. */
  readonly footer: string;
  /** The link under that sentence. */
  readonly healthUrl: string;
};

/**
 * A digest, read.
 *
 * The one call a renderer makes. Rows of prose in, no arithmetic left, and
 * every string in the message chosen by the same function — which is what
 * makes the HTML and the plain text two layouts of one thing rather than two
 * messages that happen to be about the same week.
 *
 * `nothingToList` is decided here rather than by each renderer, and the
 * condition is why: it is not simply an empty list. A digest capped at nothing
 * has no entries and plenty to report, and the sentence "no project is
 * flagged" over a studio with five that are would be the one outright lie this
 * message could tell. So it is said only when there is nothing left out
 * either, and `describeOmitted` speaks for the other case.
 *
 * It is also not said to a studio with no active projects, which is the third
 * way the list comes out empty and the only one where the summary has already
 * spoken. `NOTHING_TO_LIST` exists for two reasons and neither holds here: a
 * reader cannot mistake "No active projects." for a list that failed to
 * render, and there is no project that could have been quietly dropped from a
 * studio that has none. What is left is a sentence about flags and recoveries
 * addressed to somebody with nothing to flag — which on the day somebody
 * installs this is the first thing the preview shows them.
 */
export function digestReading(
  digest: WeeklyDigest,
  baseUrl = "",
): DigestReading {
  const entries = digest.entries.map((entry) =>
    digestEntryReading(entry, baseUrl),
  );
  const omitted = describeOmitted(digest);

  return {
    subject: digestSubject(digest),
    title: DIGEST_TITLE,
    week: describeWeek(digest.week),
    summary: describeDigest(digest),

    entries,
    nothingToList:
      digest.projectsConsidered > 0 && entries.length === 0 && omitted === null
        ? NOTHING_TO_LIST
        : null,
    omitted,

    basis: digestBasis(digest),
    footer: DIGEST_FOOTER,
    healthUrl: digestHealthUrl(baseUrl),
  };
}

/**
 * The verdict of one line, with the comparison behind it, as one sentence.
 *
 * Two claims read as one: "Over scope" says where the project is and "Burn
 * has passed the contract value" says which comparison put it there. A reader
 * who accepts the first does not read the second, and one who has not been
 * given the second has no way to disagree with the first.
 *
 * Joined into the reading rather than left as two fields for the renderers to
 * join. It had been two, with this function exported beside them and a note
 * saying a renderer that wanted them apart could have them — and neither ever
 * did. What that shape actually offered was the one outcome the paragraph
 * above says must not happen: a renderer printing `verdict` on its own, with
 * the reason silently dropped and nothing in the type or the tests to say so.
 *
 * It takes the two pieces rather than a line, so it can be read and tested as
 * the sentence rule it is, and so a renderer holding a reading has nothing to
 * pass it.
 *
 * A full stop after the verdict, because `RISK_BAND_LABELS` are headings and
 * this is a sentence. Where there is no reason — a recovery — the verdict is
 * the whole sentence and still ends in one rather than dangling.
 */
export function verdictSentence(
  verdict: string,
  reason: string | null,
): string {
  return reason === null ? `${verdict}.` : `${verdict}. ${reason}`;
}

/**
 * What has already been said about one project, and whether it started inside
 * the week.
 *
 * Joined into the reading rather than left to the renderers, for the reason
 * `verdictSentence` is: both of them printed this join and neither printed the
 * halves, so the two fields were two ways for one renderer to say less than
 * the other.
 *
 * One sentence rather than two, because they are one fact read at two
 * resolutions: the count and the dates say how long this has been going on,
 * and the mark says the record began during the period this message is about.
 * A reader who has the first rarely needs the second, and a paragraph of its
 * own for a clause that is absent on eleven entries out of twelve would space
 * the message out around what is not there.
 *
 * The mark is the nullable half, and it is dropped rather than printed as an
 * empty clause — which is why this is a join and not a template.
 */
export function historySentence(
  history: string,
  newThisWeek: string | null,
): string {
  return [history, newThisWeek].filter((part) => part !== null).join(" ");
}
