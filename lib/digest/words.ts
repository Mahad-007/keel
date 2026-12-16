import { formatDate, formatDaySpan } from "@/lib/dates";
import type { RiskBand } from "@/lib/health/band";
import {
  countActiveProjects,
  NO_ACTIVE_PROJECTS,
  REASON_CLAUSE,
  RISK_BAND_PHRASES,
} from "@/lib/health/words";
import type { CreepReason } from "@/lib/scope-creep";
import { describeWeek } from "@/lib/time/week";

import type { WeeklyDigest } from "./digest";
import type { DigestEntry } from "./entry";
import {
  DIGEST_MOVEMENTS,
  isDigestDevelopment,
  type DigestMovement,
} from "./movement";

/**
 * The words a digest is read in.
 *
 * Day 042 renders the digest twice, as HTML and as plain text. Both of them
 * need the same sentences, and a sentence written in a renderer is a sentence
 * the other renderer writes differently — so the prose lives here, beside the
 * codes it is about, and the renderers lay it out.
 *
 * The same split `lib/health/words.ts` keeps against `lib/health/portfolio.ts`
 * and for the same reason, with one difference that matters: a portfolio row
 * says its clause *beside* the figures, because the table has columns for
 * them. A digest has no columns. Every clause here therefore says the
 * comparison and leaves the figures to the renderer, which has the entry and
 * can put them where the medium allows.
 */

/**
 * What each movement is called: four or five words, as a line's heading.
 *
 * Phrased from the reader's side rather than the record's. "Newly flagged"
 * rather than "Raised", because `raise` is what the alert machinery does to a
 * row and what the reader cares about is that this is the first they have
 * heard of it. The same for "Already reported", which is `suppress` seen from
 * the other end.
 *
 * A record over every movement rather than a chain of conditions, so a seventh
 * movement is a compile error here rather than a line with no heading on it.
 */
export const DIGEST_MOVEMENT_LABELS: Record<DigestMovement, string> = {
  raised: "Newly flagged",
  worsened: "Worse than reported",
  changed: "Changed since reported",
  standing: "Already reported",
  unreadable: "No longer readable",
  recovered: "Recovered",
};

/**
 * What one movement is called.
 *
 * A function over the record so a caller holding a movement does not have to
 * know it is safe to index with — which it is, the movement being a union of
 * six literals, but the record is also the thing that would be indexed with a
 * string from somewhere else the day a digest was regenerated from a stored
 * row.
 */
export function digestMovementLabel(movement: DigestMovement): string {
  return DIGEST_MOVEMENT_LABELS[movement];
}

/**
 * What a movement means, in a clause with no figures in it.
 *
 * The label says what happened in three words and these say why it matters in
 * one sentence. Two fields rather than one because a digest is read at two
 * speeds: somebody scanning the headings wants to know whether to read on, and
 * somebody who has stopped at a line wants to know what it is asking of them.
 *
 * No figures, for the reason `REASON_CLAUSE` has none: the renderer has the
 * entry and will print the money and the shares, and a clause quoting them
 * would be the same number twice on one line. What the clause carries instead
 * is the *comparison* — against the record, against nothing, against figures
 * that have stopped working — which is the one thing no column can say.
 *
 * Present tense, and each one ends. The consequence belongs to whoever reads
 * it: "so somebody has to decide whether to keep logging hours" is a clause
 * that reads well once and badly five times, and a digest is five lines.
 *
 * A record over every movement, so a seventh is a compile error in the one
 * file that has to have words for it.
 */
export const DIGEST_MOVEMENT_CLAUSE: Record<DigestMovement, string> = {
  raised: "Flagged for the first time, so nobody has been told about it yet.",
  worsened: "Worse now than when it was last reported.",
  changed: "Flagged for something other than what was last reported.",
  standing: "Flagged for what it was last reported for, and still flagged.",
  unreadable:
    "A warning stands against it and this week's figures could not be read, so nothing checked it.",
  recovered: "No longer flagged, so the warning against it comes down.",
};

/**
 * What one movement means.
 *
 * A function over the record, for the reason `digestMovementLabel` is one.
 */
export function digestMovementClause(movement: DigestMovement): string {
  return DIGEST_MOVEMENT_CLAUSE[movement];
}

/**
 * What a movement is called inside a sentence, as opposed to at the head of a
 * line.
 *
 * Lower case and read as a predicate — "1 newly flagged" rather than "1 Newly
 * flagged" — because the opening line of a digest is a sentence and a heading
 * dropped into one reads like a bug. The same arrangement `RISK_BAND_PHRASES`
 * makes beside `RISK_BAND_LABELS`, and for the same reason: lowercasing the
 * label at the call site works until a label has a proper noun in it.
 *
 * The words are the labels' words today, because every label here reads as a
 * predicate already. Nothing pins them to each other, and that is the point of
 * the second record: a label is free to become a heading a sentence cannot
 * take — "Flagged, first time" reads well at the head of a line and not at all
 * after a number — and when one does, only one of the two moves. A test that
 * asserted the two were equal would forbid exactly the divergence this record
 * exists to allow.
 */
export const DIGEST_MOVEMENT_PHRASES: Record<DigestMovement, string> = {
  raised: "newly flagged",
  worsened: "worse than reported",
  changed: "changed since reported",
  standing: "already reported",
  unreadable: "no longer readable",
  recovered: "recovered",
};

/**
 * What the message is called, before the week is attached to it.
 *
 * Extracted from the subject because three places need it now: the subject
 * line, the `<title>` of the HTML document, and the heading at the top of
 * both renderings. Four spellings of the name of the thing a reader is looking
 * at is how one of them comes to say "Weekly digest" and leave a reader
 * wondering which app sent it.
 *
 * It names the app first. A digest arrives in an inbox among everything else,
 * and "Keel" is the word that says where it came from — which matters more in
 * a subject line than anywhere else in this app, because it is the only place
 * the reader has not already chosen to be.
 */
export const DIGEST_TITLE = "Keel weekly digest";

/**
 * What the digest is called where it arrives: a subject line.
 *
 * The week and nothing else. A subject that carried the headline figure —
 * "5 at risk" — would be a subject that reads as an alarm on the week it is
 * true and as noise on the fifty weeks it is not, and a reader scanning a mail
 * folder for the week they want would be scanning a column of different
 * sentences. The week is what identifies this message; what is in it is one
 * line down.
 *
 * `describeWeek` for the span, so the dates at the top of a digest and the
 * dates over a timesheet are shaped the same way — the month said once inside
 * a month, the year once inside a year.
 *
 * The middot is written here rather than taken from `INLINE_SEPARATOR`, and
 * the difference is the space in front of it: the renderers bind theirs with a
 * no-break space, because a line that wraps must not leave a separator opening
 * the next one. A subject is not a line of either part. It goes in a header a
 * client truncates rather than wraps, where there is no break to prevent and a
 * no-break space is a character an encoder has to deal with for nothing.
 */
export function digestSubject(digest: WeeklyDigest): string {
  return `${DIGEST_TITLE} · ${describeWeek(digest.week)}`;
}

/**
 * What a studio with nothing in trouble is told.
 *
 * A clause rather than a blank, and it is the line the whole of this phase is
 * aimed at producing: somebody opens a weekly message, reads six words, and
 * closes it. A digest whose opening line went quiet when there was nothing to
 * say would be indistinguishable from one that failed to generate.
 */
export const NOTHING_AT_RISK = "nothing at risk";

/**
 * What a studio with problems and no developments is told.
 *
 * The other line worth reading, and the one that is easy to leave out. A week
 * in which five engagements are over scope and every one of them was reported
 * a fortnight ago is a week with nothing in it to act on — and a reader who
 * had to work that out by comparing five lines against their memory of last
 * Monday would stop opening the message.
 *
 * It is a claim about the findings, not about the whole digest: a recovery is
 * news, and a week with one is not a quiet week, but it is still a week in
 * which nothing *went wrong*.
 */
export const NOTHING_NEW = "nothing new";

/**
 * What the digest adds up to, in one line under the subject.
 *
 * The figure a reader wants before they read a single entry, and on most weeks
 * the only line they need. The shape is `describePortfolio`'s — a total, then
 * the counts that are worth something, then a full stop — because the two are
 * read by the same person about the same studio and should not be two
 * different sentences.
 *
 * What is counted and what is left out:
 *
 *   - **At risk, first.** The headline, and the only figure that asks anything
 *     of the reader. Replaced by `NOTHING_AT_RISK` rather than omitted at
 *     nought, because an absent clause reads as a missing figure.
 *   - **Every movement that is a development, in digest order.** The first
 *     warning, the deterioration, the change, the figures that stopped
 *     working. Each left out at nought, which is what makes the line worth
 *     reading: a week with one new flag says so in four words.
 *   - **`standing` and `recovered` are not developments**, which
 *     `isDigestDevelopment` decides rather than this sentence. `standing` is
 *     never counted here because it is the remainder — a reader
 *     told "5 at risk, 1 newly flagged" can see that four were already known,
 *     and spelling it out would make them check the arithmetic instead. The
 *     same reason `describePortfolio` leaves `healthy` out.
 *   - **`NOTHING_NEW` where nothing developed**, so a quiet week among the bad
 *     news is still a sentence rather than a figure with nothing after it.
 *   - **The recoveries, last.** Good news at the front of a sentence is how
 *     the bad news in it gets skipped — `describeAlerts` puts them last for
 *     the same reason.
 *
 * A studio with no active projects is told so and nothing else, in the
 * portfolio's own words. A digest about nothing has no counts worth printing,
 * and "0 active projects: nothing at risk." is true and faintly absurd.
 */
export function describeDigest(digest: WeeklyDigest): string {
  if (digest.projectsConsidered === 0) return NO_ACTIVE_PROJECTS;

  const total = countActiveProjects(digest.projectsConsidered);
  const developments = DIGEST_MOVEMENTS.filter(
    (movement) =>
      isDigestDevelopment(movement) && digest.movements[movement] > 0,
  );

  const parts: string[] = [
    digest.findings > 0 ? `${digest.findings} at risk` : NOTHING_AT_RISK,
    ...developments.map(
      (movement) =>
        `${digest.movements[movement]} ${DIGEST_MOVEMENT_PHRASES[movement]}`,
    ),
  ];

  if (digest.findings > 0 && developments.length === 0) parts.push(NOTHING_NEW);
  if (digest.movements.recovered > 0) {
    parts.push(
      `${digest.movements.recovered} ${DIGEST_MOVEMENT_PHRASES.recovered}`,
    );
  }

  return `${total}: ${parts.join(", ")}.`;
}

/**
 * What the digest left out, in a sentence, or nothing where it left nothing
 * out.
 *
 * The clause that makes the cap honest. A list that stopped at twelve with no
 * explanation is a list a reader takes for the whole truth, and the week it
 * matters is the week a studio has twenty engagements in trouble — exactly the
 * week it must not quietly report twelve.
 *
 * It says the figure and where to go, because that is the only useful thing to
 * say about a line nobody can read: the rest of them are on the health page,
 * ranked the same way.
 *
 * Null rather than an empty string, so a renderer branches on the absence
 * instead of laying out a blank line for it — and because nought omitted is
 * the ordinary case, not a special one.
 */
export function describeOmitted(digest: WeeklyDigest): string | null {
  const { omittedEntries } = digest;
  if (omittedEntries < 1) return null;

  return omittedEntries === 1
    ? "1 more project is not listed here. The health page ranks them all."
    : `${omittedEntries} more projects are not listed here. The health page ranks them all.`;
}

/**
 * What the digest's figures are, and are not, a reading of.
 *
 * The one caveat a weekly message owes its reader, and it is easy to leave out
 * because nothing on screen is wrong without it. A digest names a week and
 * then prints money: the obvious reading is that the money is the week's, and
 * it is not. Every figure here is a reading of the studio on the day the
 * digest was generated — the same reading the health page would give that
 * morning — and the week is the period the *movements* are measured over.
 *
 * The difference shows up the moment anybody acts on it. "120% of the contract
 * consumed" is not what the project had consumed on Sunday night; it is what
 * it has consumed now, hours logged since included. A reader comparing two
 * digests a week apart is comparing two Monday mornings, which is a sound
 * comparison — and one who subtracts them to get a week's burn is not, which
 * is what this sentence is for.
 *
 * `formatDate` for the day, so the date in this clause is shaped like every
 * other date in the app rather than like the ISO string it came from.
 *
 * Null for a studio with no active projects, which is the same judgement
 * `describeDigest` makes two paragraphs up: a digest about nothing has no
 * counts worth printing, and it has no figures for a caveat to be about
 * either. On the day somebody installs this, the whole message would
 * otherwise be "No active projects." followed by small print explaining when
 * the figures were taken.
 *
 * It is the only condition. A quiet week at a studio with engagements still
 * gets the sentence, because its summary carries a count — "4 active
 * projects: nothing at risk" is a figure read on a particular morning, and
 * the next Monday it can differ without anything having gone wrong.
 */
export function digestBasis(digest: WeeklyDigest): string | null {
  if (digest.projectsConsidered === 0) return null;

  return [
    `Figures are as of ${formatDate(digest.generatedOn)}, not the end of the week above.`,
    "The week is the period the changes are measured over.",
  ].join(" ");
}

/**
 * What the six figures on a digest line are called.
 *
 * Borrowed from the panels and the table that already print them, rather than
 * named again: "Contracted" is the burn panel's word, "Logged" is the time
 * rollup's, and the last four are the portfolio's own column headings. A
 * reader who opens the health page after reading the message must find the
 * same four numbers under the same four words — a digest that said "Spent"
 * where the table says "Burned" would be two names for one figure, mailed to
 * somebody with no way to check which.
 *
 * Six rather than the portfolio's four, and the two extra are the ones a table
 * does not need. A column of contract values is read down; one line in a
 * message is read alone, and "120% consumed" means nothing without the price
 * it is a share of. "Logged" is the figure behind the money and the only
 * exposure an unvalued project has at all — the one line where it is the whole
 * story.
 *
 * In the order a reader would ask for them: what was agreed, what it has cost,
 * where the cost came from, then the three readings over the top. One object
 * rather than six strings in two renderers, so the HTML and the text cannot
 * come to label the same figure differently.
 */
export const DIGEST_FIGURE_LABELS = {
  /** What the engagement was agreed for. The burn panel's word. */
  contracted: "Contracted",
  /** What the hours come to at the resolved rate. The portfolio's word. */
  burned: "Burned",
  /** Every minute logged against it. The time rollup's word. */
  logged: "Logged",
  /** The share of the contract the burn has eaten. */
  consumed: "Consumed",
  /** The share of the estimated work that is done. */
  delivered: "Delivered",
  /** Consumed less delivered, in points. */
  gap: "Gap",
} as const;

/**
 * What a line with no record says about its history, where anything asks.
 *
 * Nothing in a digest does. The only entry without a record is a first
 * warning, and `digestEntryReading` drops the history on that line because the
 * movement clause above it already reads "Flagged for the first time, so
 * nobody has been told about it yet" — one fact at one resolution, and this
 * was the second telling of it.
 *
 * It stays because `describeDigestHistory` is a function about a count and the
 * count can be nought: a caller that asks what nought warnings look like gets
 * a sentence rather than an empty string, for the reason `NOTHING_AT_RISK` is
 * one — a clause that renders blank reads as a clause that failed to load.
 */
export const NOT_REPORTED_BEFORE = "Not reported before.";

/**
 * How many warnings are on record, in words, with no days attached.
 *
 * The clause every history sentence opens with, pulled out because there is
 * more than one sentence that needs it and "once" versus "3 times" is the sort
 * of difference that drifts when it is spelled in two places.
 *
 * "once" rather than "1 times", and no day in it: what follows the comma is
 * the caller's business, and one of the callers has no days to put there.
 */
function reportedCountPhrase(reportedCount: number): string {
  if (reportedCount === 1) return "Reported once";
  return `Reported ${reportedCount} times`;
}

/**
 * What has already been said about one project, and when.
 *
 * The one thing a digest knows that a live page does not, and the reason Day
 * 040 stored anything: a reader looking at an engagement 125% through its
 * contract needs to know whether that is news. "Reported 6 times, Sep 14 –
 * Nov 30, 2026" is a sentence somebody can act on — it says the warning has
 * been given and ignored, which is a conversation about the project rather
 * than about the burn.
 *
 * `formatDaySpan` for the two dates, so a record whose first and last warning
 * fall on the same day reads as one date rather than as the same date twice
 * with a dash between it — and so the month and the year are repeated here
 * exactly as often as they are in a week heading.
 *
 * A count of one says "once" and gives the day, because "Reported 1 times" is
 * a typo and "Reported once, Oct 12 – Oct 12" is arithmetic nobody asked for.
 *
 * A count of nought is `NOT_REPORTED_BEFORE`, and no digest line asks for it:
 * the one movement with no record is a first warning, whose history the
 * reading drops as a second telling of the clause above it. The branch is the
 * honest answer to the question this function is asked, which is about a count
 * rather than about a movement.
 *
 * A count with no dates behind it keeps the count and drops the span. Not
 * reachable from `digestEntry`, which takes all three off the same record, and
 * the columns are `notNull` besides — but the entry's type allows it, and the
 * two other things this could do are both worse. "Reported 3 times, null to
 * null" is a sentence in somebody's inbox. "Not reported before." is a lie:
 * the heading above it says the warning is not news and the summary counts it
 * among the ones already reported, so a line denying the record contradicts
 * two things the same message says. Dropping the days loses the one part that
 * is genuinely missing and asserts nothing that is not on the record.
 */
export function describeDigestHistory(entry: DigestEntry): string {
  const { firstReportedOn, lastReportedOn, reportedCount } = entry;
  if (reportedCount < 1) return NOT_REPORTED_BEFORE;

  const counted = reportedCountPhrase(reportedCount);
  if (firstReportedOn === null || lastReportedOn === null) return `${counted}.`;

  if (reportedCount === 1) {
    return `${counted}, on ${formatDate(firstReportedOn)}.`;
  }
  return `${counted}, ${formatDaySpan(firstReportedOn, lastReportedOn)}.`;
}

/**
 * What marks the line whose warning started inside the week being digested.
 *
 * The clause that makes the summary's figures reconcilable. A reader told "5
 * at risk, 1 first reported this week" has to be able to find which of the
 * five it was, and nothing else on a line says so: the history sentence gives
 * the dates, but a reader scanning twelve entries is not holding the week's
 * two dates in their head to compare each one against.
 *
 * "During the week above" rather than "this week", which is the one wording
 * that had to be got right. A digest is read on a Monday about the week
 * before, and "new this week" in that position reads as the week the reader is
 * in — which is the week the digest says nothing about.
 *
 * It is not the same mark as a first warning. `raised` means nobody has ever
 * been told; this means somebody was told, during the week in question, for
 * the first time. A studio running the sweep every day sees the second
 * constantly and the first almost never.
 */
export const FIRST_REPORTED_IN_WEEK = "First reported during the week above.";

/**
 * What the warning on record said, in one sentence.
 *
 * The line a digest can carry and a page cannot. The health page shows what is
 * true now; a weekly message is read by somebody deciding whether to pick up
 * the phone, and "it was worth watching in October and it is over scope now"
 * is a different conversation from "it is over scope".
 *
 * Both halves of the record, because either alone leaves the obvious question.
 * The band without the reason says it got worse without saying at what; the
 * reason without the band says which comparison moved without saying whether
 * anybody was alarmed.
 *
 * Past tense, and it names the record rather than the project — "the warning
 * on record was" rather than "it was" — because the two sentences sit next to
 * each other on the line and the reader has to be able to tell which one is
 * about now. `RISK_BAND_PHRASES` for the band, so the words are the ones the
 * health page's summary uses inside a sentence rather than the heading form,
 * and `REASON_CLAUSE` for the comparison, so the digest cannot come to name a
 * finding differently from the table.
 */
export function describeRecordedWarning(
  band: RiskBand,
  reason: CreepReason,
): string {
  return `The warning on record was ${RISK_BAND_PHRASES[band]}: ${REASON_CLAUSE[reason]}`;
}

/**
 * What stands where the list would be when there is nothing to list.
 *
 * The line a quiet week needs, and the one it is easy to leave out because
 * nothing is wrong without it: a message whose summary says "nothing at risk"
 * and then simply stops is a message a reader cannot distinguish from one
 * whose list failed to render. It has happened to everybody with an empty
 * dashboard.
 *
 * It says both halves of what is absent, because "nothing to report" is
 * ambiguous in exactly the way this digest exists to resolve. Nothing is
 * flagged *and* nothing came off the list — no new warnings, no recoveries,
 * no standing problems. A reader who had a project flagged last week needs to
 * know this is not a week where it was quietly dropped.
 */
export const NOTHING_TO_LIST =
  "No project is flagged and none came off the list, so there is nothing to show.";

/**
 * Where the digest sends a reader who wants more than it printed.
 *
 * The last line of both renderings, and the only one that is the same every
 * week. A digest is a snapshot taken on a Monday morning; the health page is
 * the live reading of the same studio, ranked the same way, and a reader who
 * has decided to do something about a line wants it rather than the message.
 *
 * "Ranked the same way" is the part worth saying. Without it a reader who
 * clicks through and finds eleven rows where the message had five has no way
 * to tell whether they are looking at the same judgement — and the whole value
 * of borrowing the portfolio's order and its words is that they are.
 */
export const DIGEST_FOOTER =
  "The health page has every active project, ranked the same way.";

/**
 * What a project with nothing readable for a name is called in the message.
 *
 * A name is `requiredText` at the column, which trims and then insists on
 * something — and `trim` removes the whitespace the standard names, not
 * U+0085 or the C0 controls. A project called one escape character satisfies
 * the column, and `lineText` quite rightly reduces it to nothing
 * before it reaches a line. What is left is a heading reading "Already
 * reported —  · Harbour Co" and, in the HTML, `<a href="…"></a>`: a link with
 * no words in it, which a screen reader announces as its address and a mouse
 * cannot hit at all.
 *
 * So the digest says what it has rather than printing the gap. "Untitled"
 * rather than the project's id, because the id is already in the link beside
 * it and a reader who needs it has it; what they need from this position is a
 * word where a name should be, so the line still parses as a sentence and the
 * link still has something to click.
 */
export const UNNAMED_PROJECT = "Untitled project";

/** The same, for a client whose name reaches a line as nothing. */
export const UNNAMED_CLIENT = "Untitled client";
