# Notes

## Day 013 ran twice

Day 013 — deliverable status toggling, move up/down, optimistic UI — was built
on 2026-10-04 in 61 commits (`c9fed04..52f303e`). That run ended before the
workflow ticked the box, so the next run picked Day 013 again on 2026-10-05 and
found the milestone already delivered, with `npm run verify` green.

Rather than rebuild it or pad the history, 2026-10-05 audited what was there and
fixed what review found. So Day 013's history is spread across two dates, and
the second date is short on purpose. Nothing is missing.

## What the audit changed

Two correctness findings, both in `scope-rows.tsx`, both about what the reader
is told when a press does not land:

- A server action that *rejects* rather than returning a refusal — a dropped
  connection, a suspended tab — threw out of the form action instead of
  explaining itself. `SCOPE_NO_ANSWER` is deliberately not one of
  `SCOPE_PROBLEMS`: those sentences can say nothing was written, and this one
  cannot know, so it does not claim it.
- A refused press cleared the whole live region, including a later press's
  sentence. Presses are queued and answered in order, so press 1 failing could
  wipe press 2's "is now done." moments after it was inserted, and press 2 never
  says it twice. `withdrawAnnouncement` takes back one press's sentence only.

## How the project id stopped being forgeable

The security pass found that `projectDeliverable()`'s check — that a deliverable
belongs to the project the press names — compared two caller-supplied values,
because `projectId` was an ordinary server-action argument. It took **three**
attempts, and the two failures are the useful part of this note:

1. **Moving `.bind(null, projectId)` from the client component to the server
   component changes nothing.** `registerServerReference`'s `bind` only does
   `$$bound.concat(args)`, and those values are serialised in the clear wherever
   the `.bind` is written. Only a `"use server"` function *declared inside a
   server component* is rewritten to encrypt what it captures.
2. **Adding those closures is not enough on its own.** A `"use server"` module
   registers one POST endpoint per export, so the three writes stayed directly
   callable with any `projectId`; the closures only added a safe path beside the
   open one. They had to stop being exports of a `"use server"` module at all —
   hence `scope-writes.ts`, plain async functions, with the page's closures as
   the only registered references.

Both failures look right and neither is, which is why the claim is checked
against the build and not from memory:

```
rm -rf .next && npm run build
grep -rho 'encryptActionBoundArgs)("[0-9a-f]*"' .next/server/chunks/ssr/*.js | wc -l   # 8
python3 -c "import json;m=json.load(open('.next/server/server-reference-manifest.json'));print(len([k for k,v in m['node'].items() if 'app/projects/[id]/page' in v['workers']]))"
```

Eight encrypted captures, and nine references for the project page — the eight
closures plus Day 010's `transitionProjectAction`, which is still a bare export.
If either number moves, the check has stopped being one.

The first command no longer constrains what follows the id, and that is a
correction rather than a tidy-up. It used to end `",[a-z]*)`, which only matches
a closure capturing one plainly-named variable, and two of the eight are not
that: the scope tab's template apply captures two values (`a,u`), and this
milestone's duplicate closure captures `project.id`, a member expression
(`a.id`). Both compile to exactly the same encrypted form; the regex simply
could not see them. It was accurate through Day 014 and has undercounted since
Day 017 — which is the trouble with checking a security property by grepping for
one spelling of it.

Day 013 left the counts at three and four, and Day 014 took them to five and six
by adding the edit and the delete as `"use server"` closures in
`deliverable-list.tsx`. Day 017 added two on the scope tab, and Day 018's
duplicate closure in `overview-panel.tsx` is the eighth. Day 019's pasted
import is the ninth and Day 020's snapshot press is the tenth, both closures in
`scope-panel.tsx`. The counts are only useful if they are updated with the
writes, so: ten captures, eleven references.

Day 019 added a closure without moving the numbers written here, which is the
failure mode that sentence warns about — they were two behind by the time
Day 020 checked them. Nothing was wrong with the code; the note was wrong
about it, which is worse, because the note is what the next run reads.

It is still **not** an ownership check. It establishes which page made the call,
not who was holding it. Phase 8 must derive the project from the session and
must not trust `projectId` however unforgeable it looks.

### What the closures cost

Captured arguments are encrypted with a build-time key, so a page left open
across a deploy that rotated it cannot decrypt `projectId` and the write
rejects. Both paths now degrade to a sentence telling the reader to reload
(`SCOPE_NO_ANSWER`, `ADD_NO_ANSWER`) rather than to an error boundary, which is
also what they do for a dropped connection. Setting a stable
`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` in deployment would remove the redeploy
case; nothing in the repo sets one today.

## Day 020 ran twice, for the reason Day 013 did

Day 020 — scope diffing: the two snapshot tables, the comparison function, and
the scope tab's snapshot controls — was built on 2026-10-13 in 100 commits
(`919b287..62bb16c`), and pushed: `origin/main` was already at `62bb16c` when
2026-10-15 started. The box in `ROADMAP.md` was never ticked, so the workflow
picked Day 020 again, exactly as it did for Day 013.

So 2026-10-15 audited what was there rather than rebuilding it or padding the
history. `npm run verify` was green on arrival — 94 files, 2006 tests — and the
milestone was complete: table, comparison function, and UI.

## What the Day 020 audit changed

`/code-review` on `1abae20..HEAD` found four things, and a second review of the
audit's own diff found three more in the fixes. The substantive ones:

- **A reorder could never be snapshotted.** The capture refuses a press that
  would record what the last snapshot already says, and it asked `diffScope` —
  which deliberately does not compare position. But a snapshot *does* record
  the order, so reordering three deliverables and pressing the button was
  refused as "nothing has changed", and the agreed order became unrecordable
  after a project's first snapshot. `sameRecordedOrder` asks the question the
  comparison cannot: the ids in sequence, not the stored positions, because
  deleting a line renumbers the ones after it.
- **The estimate sentence did not add up.** Both ends and the movement between
  them were each rounded to hundredths of an hour independently, so 7 minutes
  growing to 14 read "up 0.12 hours, from 0.12 hours to 0.23 hours".
  `estimatedHoursMoved` takes the difference of the two figures the sentence
  prints, which costs up to 36 seconds against the true movement and buys a
  sentence a reader can check. A minute of movement is 0.0167 hours — more
  than two roundings can hide — so it can never come back as "no change".
- **Two cancelled sums read as an estimate that held steady.** With a
  hand-edited negative line on both sides, a delta of zero fell through to
  "The estimate is unchanged, at 0 hours" above a table listing two estimate
  changes — the one reading `describe.ts` exists to prevent. It now says the
  figures hold a line below zero rather than that anything cancelled, because
  a negative total does not cancel out, and the per-side "nothing was
  estimated" sentences are asked first so a coincidence of two unusable
  figures does not pre-empt a fact about one side.
- **A refusal pointed at a comparison it had not made.** "The comparison below
  already covers it" is a claim about the page: the comparison on show is
  whichever snapshot the URL asked for, so a reader who had clicked an older
  one in the picker was told their answer was in a comparison against
  something else, possibly listing a dozen changes. The sentence now says what
  it compared and stops.

The last of those was Day 020's own wording rather than the audit's, which is
the argument for the second review pass: three of the seven findings were in
the fixes, and one of those fixes was wrong in a way the first review could not
have seen.

`/security-review` could not be run as a skill — it diffs against
`origin/HEAD`, and `origin/main` was already at the day's last commit, so its
diff was empty. The pass was done by hand over the day's actual surface: the
press takes its project from an encrypted closure declared in the page, like
every other write on the tab; the label goes through `optionalText` with the
limit the input carries; and `?snapshot=` is resolved against the project's own
list by `chosenSnapshot` before `listSnapshotLines` sees it, so a snapshot id
from a URL cannot read another project's lines. The capture counts above were
checked against a fresh build and are unchanged at ten and eleven.

## Day 023 ran twice, for the reason Days 013 and 020 did

Day 023 — the time entry list, grouped by day with running totals, with an
editor and a deletion step inside the rows — was built on 2026-10-21 in 49
commits (`99ab53d..cd596cc`), and pushed: `origin/main` was already at
`cd596cc` when 2026-10-22 started. The box in `ROADMAP.md` was never ticked, so
the workflow picked Day 023 again.

So 2026-10-22 audited what was there rather than rebuilding it or padding the
history. `npm run verify` was green on arrival — 109 files, 2533 tests — and
the milestone was complete: the grouping, the day and running totals, the
in-row editor, the deletion step.

## What the Day 023 audit changed

`/code-review` on `99ab53d..HEAD` found three things. A second pass over the
audit's own diff found three more, two of them in the first fix; a third pass
over those fixes found two more, both in the same mechanism. Every pass but the
first was reviewing the audit rather than the day, and every pass but the first
found something — which is the whole argument for running them.

- **An editor could be unmounted with its save in flight.** The day had
  already noticed half of this: the Cancel button is disabled while a save is
  outstanding, and the editor stopped Escape from reaching the list. But
  Escape was only stopped when the key was pressed *inside* the form, and the
  Edit or Delete button on any other row replaced the open editor outright.
  Either way the form went before its answer arrived, so a refusal — a billed
  entry, a dropped line of scope, a connection that died — was set on a
  component that no longer existed. The write went through regardless, leaving
  a row that had silently changed or silently not, and the correction gone. The
  rule now lives on the list, which is the thing that owns the open row, and
  the editor no longer holds a half of it.

- **The hold had to be narrower than "a save is in flight", twice over.** An
  answer can outlive its form: the row leaves the list, `openRowStillThere`
  drops it, and the editor is unmounted with the request still out. Held on
  that, the list spent the rest of the round trip refusing every press with no
  editor anywhere in sight — a page that looks broken, to fix one that merely
  loses a sentence. Narrowing it to "an editor is open" was still too wide: an
  orphaned save then held whichever row the reader had moved on to, refusing
  presses about an edit that was not the one in front of them. The saves are
  counted per row, and the hold asks only about the row that is open.

  A press the hold refuses says so in the live region — both of them, the
  controls on another row and Escape. On screen the Save button reads
  "Saving…" and explains itself; through a screen reader a control that does
  nothing and says nothing is a page that has stopped working, and Escape was
  the one left silent after the first fix.

- **The first attempt at the late-answer cursor guard protected nothing.** A
  row's save is answered by the handler the editor was holding when the press
  was made, so the `open` captured in that closure is the row being edited by
  definition — asking it whether the row is still open is asking a question
  whose answer was written before it could arise. The guard was therefore
  always true, and the cursor steal it was meant to stop was being prevented
  only by the hold above. `openNow` is a ref kept in step by an effect, which
  is the device this file already uses to let a press read the list as it
  stands rather than as it was.

- **An edit refused in the words of the form that logs time.** The editor's
  picker deliberately offers the entry's own attribution when the project's
  scope list no longer holds it, so saving one is a refusal a reader can
  reach — and the sentence beside the picker told them to "log the time
  against the project itself", on a form that logs nothing and whose entry is
  already on the record. `parseLogTimeForm` now takes that sentence from its
  caller. It is the only one of its refusals that needs to: everything else it
  says is true of a duration or a day wherever it was typed, and this one ends
  in an instruction that depends on whether an entry is being written or
  corrected.

`/security-review` could not be run as a skill again, and for a plainer reason
than Day 020's: it diffs against `origin/HEAD`, which this checkout does not
set, so the skill fails before it starts. The pass was done by hand over the
day's surface, and the day's own reasoning held up:

- Both writes are reachable only through the `"use server"` closures declared
  in `time-list.tsx`, which capture the project and the offered scope list
  encrypted. `time-writes.ts` has no module-level `"use server"`, so neither
  function is an endpoint of its own.
- `projectTimeEntry` is the ownership check: the project comes from the
  closure, the entry id from the submission, and an id that is blank, unknown
  or another project's gets the same sentence as the other two — so a POST
  cannot use a page it was legitimately served to edit or delete anything else,
  and cannot learn from the refusal which of the three it was.
- A re-attribution is checked against the list the page rendered rather than a
  fresh read, so an entry cannot be moved onto a deliverable the reader never
  saw; `updateTimeEntry` refuses `no-such-deliverable` behind it.
- A deletion needs the `remove` field that only the confirming button carries,
  so no other press and no form submitted another way can produce one.
- The validation is the log line's: the duration bounded at both ends, the day
  a real calendar date, the note trimmed and capped at 500, the checkbox read
  strictly. Notes reach the page as text children, so a note is escaped by
  JSX rather than by anything this code does.
- What crosses to the client is narrowed: seven columns of an entry and three
  of a deliverable, no timestamps and no project ids, which is also what keeps
  the captured closures small.

As everywhere else, all of this says which page made the call and not who was
holding it. Phase 8 answers the second question from the session.

## Left alone deliberately

- **Day 010's `transitionProjectAction`** is still a bare export of a
  `"use server"` module taking `projectId` as an argument — the same hole, in
  the file next door. Left because it is Day 010's, and noted because the
  reference count above will not come back to four if it is ever fixed.
- **Three client-bound actions**, same class, earlier milestones:
  `app/clients/[id]/edit/client-form.tsx:38`,
  `app/projects/[id]/edit/project-form.tsx:43`,
  `app/projects/[id]/status-form.tsx:50`. Each binds an id with `.bind` in a
  client component, so each id is forgeable. No impact while there is no auth,
  and they belong to Days 004/009/010 rather than this milestone — but Phase 8
  should not land before they are closures too.
- **The `attempt` wrapper costs progressive enhancement**, on the duplicate
  form and on the three that already had it (`add-deliverable-form.tsx`,
  `save-template-form.tsx`, `apply-template-form.tsx`). Wrapping the action in
  a plain client function so a rejected dispatch can be caught means
  `useActionState` has no server reference to put in the markup, so the form
  does not work before hydration. Measured rather than reasoned — the overview
  tab serves both shapes at once:

  ```
  curl -s 'http://localhost:3000/projects/<id>?tab=overview' | grep -o '<form[^>]*>'
  <form ... action="" encType="multipart/form-data" method="POST">        # status
  <form ... action="javascript:throw new Error('React form ...')">        # duplicate
  ```

  The status form passes its action straight through and posts without JS; the
  duplicate form throws in the browser, so an early press is silently lost.
  Left as it is because the wrapper is load-bearing here for a reason the other
  three do not have: `redirect` signals by throwing, Next rejects the dispatch
  promise with it, and without `unstable_rethrow` a *successful* copy would be
  reported to the reader as a failure. `useActionState` offers no way to have
  both, so the choice is a lost press before hydration against a copy that was
  made being announced as one that was not. Worth revisiting for all four
  together, not on the day that added the fourth.

  Day 019's `bulk-import-form.tsx` and Day 020's `take-snapshot-form.tsx` are
  the fifth and sixth. Neither redirects, so neither has the duplicate form's
  excuse — they wrap for the plainer reason that a rejected dispatch would
  otherwise take the page to an error boundary and throw away the paste or the
  label that had just been typed. Six forms is past the point where this is
  worth revisiting one at a time.

- **The snapshot picker has no ceiling and no pagination.** A project
  accumulates snapshots for as long as it runs, `listScopeSnapshots` has no
  `LIMIT`, and `snapshot-picker.tsx` renders one line per row. What bounds it
  is the capture itself: a press is refused when nothing has changed since the
  most recent snapshot, so a held-down button writes one row rather than a
  thousand copies of one, and growth after that needs a real edit to the scope
  list. That makes the two snapshot tables no more unbounded than the
  `deliverables` table they copy — which is an argument for leaving it, not a
  reason the picker will still read well after fifty of them. A limit is the
  cheap fix and it has a cost worth weighing first: `chosenSnapshot` falls back
  to the newest when it cannot find the id it was asked for, so a limit would
  silently redirect a link to a snapshot older than the cut rather than refuse
  it.

- **A reorder is recordable but not reportable.** The audit made a reordered
  scope list something a snapshot can record; it did not make the comparison
  say so. `diffScope` leaves position out on purpose — a reorder is not a
  change to what was promised, and positions move on their own when a line is
  deleted, so reporting them would fill the table with rows nobody touched.
  The consequence is a snapshot that differs from the live list only in order,
  whose comparison reads "Nothing has changed since this snapshot". That
  sentence names the three things it checked, so it does not lie, but a reader
  who has just reordered the list may expect a fourth. Whether the order is
  worth a row of its own is a question for the day that has a reason to ask
  it, not for an audit.

- **Two snapshots can read identically in the picker.** A line is the label
  and the date, and the label is optional, so taking two unlabelled snapshots
  on one day gives two links reading "Oct 15" with the same size beside them —
  and `snapshotTakenLabel` claims the date is "the thing that cannot be
  ambiguous", which is wrong within a day. Nothing in the app renders a time
  of day, and adding one here is a decision about timezones rather than about
  snapshots: the stored string is UTC, `formatDate` deliberately reads the
  calendar date off the front without converting, and a picker showing 09:36
  for a press made at 11:36 local would be a new kind of wrong. Day 098 sets
  date formats across every view and is the place to decide it.

- **The scope tab's editor can still be unmounted mid-save.** The hold the
  Day 023 audit added lives in `time-rows.tsx`, and `scope-rows.tsx` has the
  same shape of bug in a wider form: `EditDeliverableForm` does not read its
  pending state at all, so Escape closes it and its Cancel button stays live
  while a save is outstanding — and a refused edit to a deliverable is lost the
  same way a refused edit to a time entry was. `lib/rows.ts` argues in its own
  header that these two lists must not diverge about the open row, and this is
  a divergence. Left because closing it means changing Day 013's editor, its
  action plumbing and its Cancel button with no component tests anywhere in the
  repo to catch a regression, which is a day's work on another day's milestone
  rather than an audit's. The fix, when it is taken: the counted save and
  `holdsOpenRow` move next to `lib/rows.ts`, and both lists route their edit
  through it.

- **`npm run lint`** reports seven `no-require-imports` errors in `scripts/*.js`.
  They predate Day 013 and CI runs `npm run verify`, not `npm run lint`, so
  nothing is red because of them.

## What Phase 6 owes the billed-time guard

Day 021 gave `time_entries` a `billedInvoiceId` and two guards in front of it:
`updateTimeEntry` refuses to move anything an invoice copied a figure out of,
and `deleteTimeEntry` refuses to remove billed time at all. Two foreign keys
outrank both, and the day left them that way on purpose. Both are pinned by
tests in `lib/data/time-entries.test.ts` so neither is a surprise later.

- **Deleting a deliverable nulls a billed entry's attribution.** The column is
  `ON DELETE SET NULL`, which is the right rule for the ordinary case: the
  hours were worked and still count against the project, so dropping a line of
  scope must not quietly reduce what the engagement cost. The consequence is
  that an entry billed under "Discovery" can end up attributed to nothing,
  which is exactly the change `editRefusedByInvoice` refuses one row at a time.
  Refusing it in the cascade too would mean a line of scope can never be
  dropped once any of its time is billed — a worse rule, and the reason this is
  recorded rather than fixed. Phase 6 copies what it bills into
  `invoice_line_items`, so no document changes when this happens; what is lost
  is the entry agreeing with the invoice it was billed on.

- **Deleting a project removes its billed time outright.** `projects` cascades,
  so `deleteProject` takes every entry with it, billed or not. The guard that
  belongs here is not in this table: an issued invoice is the thing that should
  stop a project being deleted, and there are no invoices yet. Day 056 adds
  them, and the project delete is where to put the refusal — a project with an
  issued invoice is a record somebody has sent and may have been paid for.

Neither cascade bumps `updatedAt` on the rows it touches, which SQLite cannot
do. An entry whose attribution was cleared this way looks untouched since the
day it was logged.

## The encrypted-capture counts, corrected at Day 025

The check in "How the project id stopped being forgeable" was last written down
with **ten** captures and **eleven** references. Both were stale before this
day started. Days 022 and 023 added three closures to the time tab — the log
line, and the editor and deletion inside the rows — without touching the
sentence that says the counts are only useful if they move with the writes.

Day 025 adds three more: `start`, `stop` and `discard`, declared in
`timer-section.tsx`. Measured against a fresh build:

```
rm -rf .next && npm run build
grep -rho 'encryptActionBoundArgs)("[0-9a-f]*"' .next/server/chunks/ssr/*.js | wc -l   # 16
python3 -c "import json;m=json.load(open('.next/server/server-reference-manifest.json'));print(len([k for k,v in m['node'].items() if 'app/projects/[id]/page' in v['workers']]))"   # 17
```

Sixteen captures and seventeen references — the sixteen closures plus Day 010's
`transitionProjectAction`, which is still a bare export. The gap between the
two numbers is the thing to watch rather than either number on its own: it is
one, and a second bare export would make it two.

`timer-writes.ts` has no `"use server"` of its own, for the reason
`scope-writes.ts` and `time-writes.ts` do not. It still establishes which page
made the call and not who was holding it: a running timer is global today,
because there is one person using the app, and Phase 8 has to scope it by owner
at the same time as it scopes everything else. The `slot` column is where that
goes — one timer per user, by the index that today enforces one in total.

## Day 025 ran twice, for the reason Days 013 and 020 did

Day 025 — the running clock: the `active_timers` row, the three presses, and
the panel on the time tab — was built on 2026-10-28 in 67 commits
(`e03027d..772731d`), and pushed: `origin/main` was already at `772731d` when
2026-10-29 started. The box in `ROADMAP.md` was never ticked, so the workflow
picked Day 025 again.

So 2026-10-29 audited what was there rather than rebuilding it or padding the
history. `npm run verify` was green on arrival — 119 files, 2854 tests — and the
milestone was complete: the table and its migration, the data layer, the pure
arithmetic, the three writes, and a panel that survives a reload because the
clock is a row. `/security-review` over the same range found nothing: the
project id is captured encrypted, `projectTimer` requires the press to name
both the clock and the project, and `slot` is not reachable from any caller.

## What the Day 025 audit changed

Every finding was about what happens *after* a press, which is the part of this
panel that nothing renders: where the cursor goes, and which sentence is on
screen.

- **Keeping a clock dropped the cursor to the document.** "Keep it running"
  called `.focus()` on the Discard button, which is disabled while the step it
  opens is open — so the press did nothing and the browser dropped the focus
  when the step unmounted. It goes through the note the effect reads, which is
  acted on in the render that enables the button again.
- **Starting a clock dropped it too.** The panel replaces the form and takes
  the Start button with it, which is the mirror of what stopping does, and that
  direction was simply not handled. The refusal that says a clock is *already*
  running does the same thing — it revalidates, so the form goes — and that is
  why `startReplacedForm` is asked rather than `started !== null`.
- **"A clock is already running on X" came back after the clock was stopped.**
  It was a `formError`, so it belonged to the form, and the form is gone until
  the reader stops the clock the sentence is about — at which point it returned,
  `role="alert"` and all, saying a clock was running moments after they had
  stopped it. It is a `refusal` now: carried beside the panel, where it can be
  read with the clock it is about, and cleared by the next press like every
  other complaint on this panel.
- **A focus note had no expiry.** It was held until its control appeared, with
  nothing to say it never would: a clock stopped here while another was started
  on a phone left the note for the Start button unredeemed until that clock
  stopped too, pulling the cursor out of whatever had been typed since. A note
  now carries the clock it was left under and is dropped once that has moved on.
- **Two effects set state on render.** They were the two pieces of state that
  were really derivations — whether the discard step is open, and what the live
  region says about a started clock. The step holds the clock id it is asking
  about, and the start says its own sentence from the press that got the answer,
  like the stop and the discard beside it.
- `stopActiveTimer`'s doc claimed its `now` parameter made the stored figure the
  figure the reader had been shown. It does not: the action reads the server's
  clock and the panel counts on the browser's, so a skewed machine differs by a
  minute. What the parameter buys is one instant per press.

### `npm run lint` is not in `verify`, and it matters

The two set-state-in-effect errors were `react-hooks` **errors**, not warnings,
and they shipped because `npm run verify` is `build && test` — eslint runs in
neither. `npm run lint` cannot simply be added: `scripts/*.js` have had
`@typescript-eslint/no-require-imports` errors since before this phase, so the
command exits non-zero on a clean tree and would fail every day.

Until those are fixed, a day that writes a client component should run

```
npx eslint app components lib
```

which is clean as of today apart from three unused-variable warnings in test
files. It is the only check that sees a React rule being broken.

## Day 026 ran twice, for the reason Days 013, 020 and 025 did

Day 026 — the weekly timesheet at `/time`: the week arithmetic, the grid
assembly, the keyboard cursor and the page — was built on 2026-10-30 in 84
commits (`bd9e95f..bcb72c1`), and pushed: `origin/main` was already at
`bcb72c1` when 2026-10-31 started. The box in `ROADMAP.md` was never ticked,
so the workflow picked Day 026 again.

So 2026-10-31 audited what was there. `npm run verify` was green on arrival —
124 files, 3096 tests — and the milestone was complete: a seven-column grid by
project with totals in both directions, a cursor the arrows move, the week in
the URL, and two different empty states. `/security-review` over the range
found nothing, and the reasoning is worth keeping: the range is read-only,
adds no server action, and the only user-controlled value is the `week` param,
which is gated twice — `hasWeek` before `weekOf`, then the data layer's own
`calendarDate` guard before Drizzle's bound `gte`/`lte`.

The audit also did what no test in this repo can: it ran the built app against
a seeded throwaway database and read `/time` back. That is how the year-zero
heading below was found, and it is the only check that executes the page at
all — `/time` is `force-dynamic`, so `next build` never renders it.

## What the Day 026 audit changed

**The grid was not announced as one.** The table implemented the ARIA grid
pattern — one tab stop, the arrows moving between cells — without saying it
was a grid. A screen reader reads a plain `<table>` in browse mode, where it
owns the arrow keys for its own cursor, so the keypress never reached a cell's
`onKeyDown`: the whole point of the day worked for a mouse and for Tab and
silently not for the reader who needs it. `role="grid"` is the fix, and the
markup underneath needed nothing — a `<td>` inside a table exposed as a grid
is already a `gridcell`. `aria-readonly` went on with it, and comes off on
Day 027.

The hint above the grid then had to say *which* cells the arrows cross. The
totals along the two edges carry no tab index, deliberately — nothing can be
done to a figure derived from the cells beside it — but once the table claims
to be a widget, a reader arrowing right off Sunday expecting the week's total
needs telling why nothing happened.

**`calendarDateParts` lost the leading zeros of a year.** Pulling the pieces
out of `formatDate` turned the year from the string the regex matched into a
number, and a number has no leading zeros: `0099` formatted as `99`, which is
a different year, and `0000` as `0`, which is not one. The week heading at the
early end of the calendar read `Jan 10 – 16, 0`. The parts stay numbers
because `describeWeek` compares two of them to decide whether to print one
year or two; `formatYear` pads at the point of writing.

**Two guards were incomplete in the same `<th>`.** `weekdayHeading` promised
to hand back anything it could not read and tested that with
`calendarDateParts`, which reads the date off the front of a timestamp and
accepts `2026-02-30`; both then reached `weekdayName` and threw. Completing it
achieved nothing on its own, because the column asks `isWeekend` about the
same value in the same heading and that still threw on exactly those shapes.
The lesson is the one the fix encodes: a fallback is only a fallback if
everything reading the value falls back together.

**A quadrillion-day shift came back as a string.** `shiftCalendarDate`'s range
guard asked whether the year was below zero or above 9999. Past the days a
`Date` can hold every reading of it is `NaN`, which is neither, so the guard
passed and the function returned `0NaN-NaN-NaN` — a value every later
`isCalendarDate` rejects somewhere with no sign of where it came from. Asked
as one claim the year has to satisfy instead.

**The week summary disagreed with the grid about zero.** Every other figure on
the sheet decides "is there work here" by the entry count, and `minutesFigure`
documents why: the count and the minutes cannot differ today, and resting on
the count means they still cannot if that changes. `describeTimesheet` was the
one place that asked the minutes, so a cell the reader could see could sit
under a line saying nothing was logged.

**`/time` was not on the page that indexes the routes.** Reachable from the
projects list and from a project's time tab, and from nowhere a reader
arriving at the site would look.

### Left alone deliberately

The cursor crosses the day cells and not the totals or the row headers. The
strict grid pattern would have every cell in the arrow path, and a spreadsheet
reader would expect ArrowRight off Sunday to land on the week's total. Both
are true, and extending the cursor to an eighth column and a footer row is a
redesign of `sheetSize`, `startingCursor`, `cellDomId` and `TotalCell` — on
the day Day 027 is about to put an editor in exactly the seven cells that are
in the path. It is Day 027's decision to make with the editor in hand, not an
audit's to make without one. The hint says what the arrows do instead.

The cell sentences are verbose: crossing a row announces the project and the
client seven times, because each cell carries its own position as its
accessible name. Under `role="grid"` a screen reader announces the row and
column headers itself when the cursor moves, which makes most of that
redundant — but how reliably it does so varies by reader and by mode, and
trading a sentence that is certainly complete for one that depends on the
headers being announced is not a trade to make blind. Worth revisiting the
first time this is heard on a real screen reader.

## Day 029 ran twice, for the reason Days 013, 020, 025 and 026 did

Day 029 — the CSV export of the filtered time log — was built on 2026-11-06 in
47 commits (`5776f24..6afa35a`). That run ended before the workflow ticked the
box, so 2026-11-07 picked Day 029 again and found the milestone delivered and
`npm run verify` green: `lib/csv.ts` escaping the format, `lib/time/export.ts`
laying out the columns, `lib/download.ts` holding the filename to an allowlist,
`lib/time/export-response.ts` assembling the response, and
`app/time/entries/export/route.ts` answering with the file.

So 2026-11-07 audited rather than rebuilt, as the earlier repeats did. It is
short on purpose and nothing is missing.

## What the Day 029 audit changed

Review found one thing, and it was in the link rather than the file:

- `ExportLink`'s `aria-label` **replaced** the visible "Export CSV" with
  "Export these 24 entries as CSV" instead of extending it. That fails WCAG
  2.5.3 in the way that actually bites: somebody driving the page by voice says
  the words they can see and nothing happens, because the name the browser
  matches against no longer contains them. `exportLinkName` now writes the
  label first — `Export CSV, these 24 entries` — which is the order
  `submitAriaLabel` already uses for the same reason, and the component takes
  its visible text from the same `EXPORT_LINK_LABEL` so the two cannot drift
  apart again. An empty log gets `undefined` rather than a sentence, so the
  link falls back to its visible text; the page does not render it at all
  there.

Two gaps in the end-to-end test, both about the file disagreeing with the page
it was exported from:

- The integration test read a real file back for the client, range and billing
  filters but never for the **project** filter, which is the one a reader
  reaches the export through from a project's time tab. A dropped `project`
  param would have handed over a wider ledger than the page showed, silently.
- `exportLog` handed `parseTimeLogQuery` a record of params directly, skipping
  `searchParamsRecord` — the one step between the URL a browser sends and the
  filters the page reads. The export was tested against every shape of params
  except the real one. It now starts from a query string, which also makes room
  for the case that motivated the null-prototype record: `?project=a&project=b`
  has to narrow the file to `a`, the way `firstParam` narrows the page.

The security pass found nothing above its confidence bar. The two controls it
traced in full are worth naming, because they are the ones a later export —
Day 073's invoice CSV, Day 118's JSON dump — will be tempted to re-implement:
`downloadFilename`'s allowlist makes a quote, a semicolon or a CRLF
unrepresentable in `Content-Disposition` rather than merely unlikely, and
`csvField` applies the formula guard to every column before deciding on quotes,
so a note is text in a spreadsheet whatever it starts with. Both are defence in
depth — `parseRangeEnd` and `parseBillableFilter` have already closed the
filename's inputs to dates and three literals — and neither is load-bearing
alone.

## What "overlapping" can mean, given what a time entry holds

Day 030 was asked to flag entries that look implausible — "over 12h,
overlapping, negative". Two of those three are properties of one row. The
third is not available: `time_entries` holds a calendar day and a duration and
**no time of day**, deliberately (`lib/db/schema.ts` says why), so no pair of
entries in this database can be shown to overlap. Two hours on Tuesday and
three hours on Tuesday are compatible with any arrangement of the day.

What *is* available is the day's capacity. A day with more minutes logged
against it than a day has cannot have happened as written, whichever of the
entries on it is the wrong one — so that is what the flag is, and the sentence
says exactly that rather than naming a pair: "The entries shown for Oct 19,
2026 come to 25h, which is more than one day holds — so some of them must cover
the same hours."

It also means the check is only as strong as the list it is given, which is why
`dayTotals` is documented as the caller's day rather than the calendar's. On a
project's own time list it is that project's hours, and it takes two
thirteen-hour entries on one project to trip. On `/time/entries` it is every
engagement somebody touched, so 8h + 8h + 10h across three projects is caught
there and nowhere else. Both pages flag; only the project page can offer the
fix, because correcting an entry means picking a line of *that* project's
scope and a log row would need four scope lists to render one picker.

If a later milestone gives an entry a start time — nothing on the roadmap
asks for one — this becomes a real interval overlap and the day-capacity check
stays as the weaker claim underneath it.

## Why twelve hours flags and twenty-four refuses

`MAX_ENTRY_MINUTES` is twenty-four hours and the log form refuses past it. That
is arithmetic: an entry is a stretch of work on one calendar day. Twelve hours
is a judgement about how long a person works, and people do work longer —
a launch night, a shoot, a deadline — so refusing it would be a tool arguing
with somebody who was there. The whole module flags and nothing in it stops a
write, and the count above each list says so in as many words: the flagged
hours are logged and counted like any others, so the figures above include
them. A reader who assumed otherwise would read every burn figure on the page
as though the questionable hours were not in them.

## Why the fix is a prefilled editor rather than a one-press write

"Offer a fix" could have been a button that writes the corrected figure. It is
instead a button that opens the existing editor with the figure already in the
duration box, for three reasons that each cost nothing:

- The write is `writeTimeEntryEdit`, unchanged. No second endpoint, no second
  set of refusals, no second place that can disagree with `parseLogTimeForm`
  about what a duration is. The day's diff contains no `"use server"` at all.
- The suggestion is a *guess*. The reader sees the day, the note and the
  attribution before committing it, and can type what the afternoon really was
  instead — which is the only honest thing to offer, since the guess is wrong
  whenever the long stretch was real.
- Nothing had to be built to announce it. A one-press correction unmounts its
  own button on success (the flag it was offered for is gone), which is the
  focus-and-live-region bug the Day 025 audit catalogued five times over.

Two consequences worth knowing. `RowMode` gained a third value, `correct`,
because the two openings of one form differ in what the boxes start with and a
reader who presses Edit must find the row exactly as it reads — a prefill that
rewrote the duration under somebody correcting a note is the one thing an edit
form must never do. And `closeRow` sends the cursor to the row's Edit button
rather than back to the offer when a correction *lands*, because by then the
caveat the offer sat under has gone with the flag.

## The encrypted-capture counts, corrected again at Day 030

Day 025 wrote down **sixteen** captures and **seventeen** references, and said
the gap between them was the thing to watch rather than either number. That
reading has stopped working, and not because anything regressed:

```
rm -rf .next && npm run build
grep -rho 'encryptActionBoundArgs)("[0-9a-f]*"' .next/server/chunks/ssr/*.js | wc -l   # 17
python3 -c "import json,collections;m=json.load(open('.next/server/server-reference-manifest.json'));c=collections.Counter();[c.update(v['workers']) for v in m['node'].values()];print(sorted(c.items()))"
```

Seventeen captures and seventeen references for `app/projects/[id]/page` — but
the capture grep counts every page's chunks, and the project page is no longer
the only page with a closure. Day 027 put one in `app/time/page`, which is the
seventeenth capture. So the project page still has sixteen closures and
seventeen references, the extra one still being Day 010's bare
`transitionProjectAction`, and the gap is still one.

**Read the gap per page, not in total.** The reference manifest can be split by
worker, which the command above does; the capture grep cannot be, so a day that
adds a closure anywhere moves it. A second bare export on the project page
would take its own gap to two, and that is the thing the check is for.

### What the hand security pass covered

The skill could not run, for the Day 023 reason: it diffs against
`origin/HEAD`, which this checkout does not set. The pass was done over the
day's surface, which is narrow by construction:

- **No new write and no new endpoint.** The correction press calls `openRow` in
  the browser and nothing else; the save is the existing closure in
  `time-list.tsx`, with the project and the offered scope list captured
  encrypted.
- **The prefilled duration is not trusted.** It is produced in the browser, so
  it arrives as an ordinary form field and goes through `loggedMinutes` like
  anything typed — bounded at a minute and a day, with the negative and the
  zero refused. Nothing server-side reads `suggestedMinutes`.
- **Detection is read-only.** No query was added. It runs over rows each page
  had already read, and no new column crosses to the client: `time-rows.tsx`
  was already given `minutes` and `workedOn`.
- **The sentences are built from integers and a validated date.** The one that
  embeds free text is `correctTimeLabel`, which carries `entryName` — including
  the note — into an `aria-label`, where JSX escapes it exactly as it already
  escapes the note in the row above.
- **Nothing here is quadratic.** `flagImplausibleEntries` totals the days in
  one pass and then walks the entries once.

As everywhere else, all of this says which page made the call and not who was
holding it. Phase 8 answers the second question from the session.

### Left alone deliberately

- **The weekly timesheet does not flag.** `/time` is a grid of per-project
  cells with a column total per day, and a day over twenty-four hours is
  already visible there as a figure a reader can add up — but the cell is
  several entries at once, so a caveat in it could not say which. Flagging it
  properly means deciding what a flagged *cell* is, and Day 027's editor lives
  in exactly those cells. It belongs to a day that has a reason to touch them.
- **A long stretch with minutes on the end gets no offer.** `13h` is `13m`
  with the unit slipped; `13h 10m` is not, because nothing in the slip would
  have produced the ten minutes. So the guess is narrower than the flag that
  raises it, and those rows get the caveat and the Edit button. Widening it
  would mean inventing a figure the reader did not type.
- **The export does not carry the flags.** `lib/time/export.ts` lays out the
  columns a spreadsheet gets, and a "looks wrong" column would be this app's
  opinion travelling into somebody else's workbook with no sentence beside it
  to say the hours are still counted. Day 073's invoice CSV is where a second
  export is designed; if a flag belongs in a file it belongs there too.

## Why a project's NULL and a client's zero read differently (Day 031)

`lib/rates.ts` resolves a rate in the order the roadmap states — override, else
client default, else zero — but the two rungs disagree about what their
column's emptiest value means, and the disagreement is deliberate.

`projects.rate_cents` is nullable, so a project can say two distinct things:
NULL is "ask the client" and zero is "this project does not bill by the hour".
Both are answers somebody typed, and `lib/projects/detail.ts` has been printing
them as different sentences since Day 010. So `projectRate` returns null for
NULL and a rate of zero, sourced to the project, for zero.

`clients.default_rate_cents` is `NOT NULL DEFAULT 0`, so a client has no way to
make that distinction: zero is what every client row starts life holding.
Reading it as a decision would price every client created before anyone thought
about rates at nothing an hour — silently, for ever, with a burn figure of
$0.00 that looks like a measurement. So `clientRate` reads zero as "nobody has
said" and answers null.

It costs one thing worth naming: a client who genuinely bills at nothing cannot
say so on their own row and has to say it per project. That is the right way
round, because the project override *can* express it and nothing resolves to a
rate nobody typed. If a later milestone wants it on the client, the column has
to become nullable first — the reading cannot be fixed in this file.

## Why the resolved rate carries where it came from

`EffectiveRate` is an amount *and* a source, because the amount alone cannot be
acted on. Two projects both burning at $150 an hour need different forms opened
to change it, and more importantly zero has three routes: overridden to
nothing, inherited from a client who has no default, or a project nobody has
priced. A burn summary that printed "$0.00 burned, 0% of the contract consumed"
for all three would be reporting a missing rate as good news, which is the
exact failure the whole scope-creep phase exists to avoid.

`hasRate` is the question a page asks before presenting a burn figure as a
measurement, and it is `> 0` rather than `!== 0` so a negative rate is refused
by it too. `isNegativeRate` is separate because the two unusable rates want
different sentences: one is a form to fill in, the other is a hand-edited row
whose figures come out inverted.

## Where minutes become money, and the cent at stake

`burnedCents` takes a resolved rate rather than a loose number of cents, so no
caller can reach the conversion without having gone through the resolution —
passing a project's own `rateCents` straight in is exactly the bug that bills
an inheriting project at nothing, and the types now refuse it.

It takes whole minutes and the caller has to total them first. Twenty minutes
converted three times at $100 an hour comes to $99.99; the hour it is comes to
$100.00. Minutes are integers, so the total is exact, and converting once is
how that property gets used. Any later summary that adds up per-entry amounts
instead will disagree with the invoice by a cent per rounding.

The conversion itself is `costOfMinutes` in `lib/money.ts`, unchanged in
meaning and corrected in arithmetic: it now multiplies before it divides. Eleven
minutes at $13.50 an hour is exactly 247.5 cents, but `(11 / 60) * 1350` is
247.49999999999997 and rounded *down* — a half-cent tie going the wrong way at
every rate that lands on one. Two integers multiplied are exact, and it is the
order `impliedRateCents` has always divided in, which is the inverse of this
calculation. `withoutNegativeZero` moved out of `lib/scope.ts` into
`lib/money.ts` at the same time, because an amount that rounds away to nothing
printing as "-$0.00" is a problem of the unit and not of the scope arithmetic.

### Left alone deliberately

- **Nothing reads the client's default yet.** `getProjectWithClient` joins the
  client for its name and archived date, not its rate, so `resolveRate` has no
  caller in `app/` today. Day 032 puts the burn summary on the project page and
  is the milestone that should decide what that read looks like — adding a
  column to the join now would be a data-layer change with no page behind it.
- **No words for the three sources.** "At $150/hr, the client's default" is a
  sentence, and the page that needs it is Day 032's. This file stays numbers
  in, numbers out, like `lib/scope.ts` beside it.
- **No burn over a list of entries.** `burnedCents(totalMinutes(entries), rate)`
  is the call, and it is one line at the caller. A helper here would have to
  decide whether a burn counts non-chargeable time, which is a question about
  what the summary means rather than about what an hour is worth.
- **Negative rates are carried, not clamped.** Nothing in the app writes one.
  A project burning backwards is the visible symptom that sends somebody to the
  row, where a repaired figure would look fine and stay wrong.
- **Day 049 will revisit all of it.** Accepted change orders raise the
  effective contract value, not the rate, so the resolution here should survive
  it — but the burn figures built on it are named in that milestone and the
  roadmap says so.

## Why a creep verdict can be withheld (Day 033)

`lib/scope-creep.ts` classifies a project `healthy` / `watch` / `over`, and it
can also return no verdict at all. That fourth outcome is the one worth
recording, because the obvious alternative is cheaper to write and expensive to
own: a project with eighty hours logged and no rate anywhere divides out to
nought percent consumed, and nought percent consumed classifies `healthy`. The
project least documented in the database would sit at the top of the healthy
list. So the share is thrown out first — along with a share below zero, which
only a negative rate produces — and `null` comes back with a blind spot naming
the field to fill in.

Missing *estimates* do not withhold a verdict. The money axis stands on its own:
a contract burned in full is burned in full whether or not anybody sized the
work, and refusing to say so until the deliverables are estimated would hide the
plainest fact in the app behind a form nobody has filled in.

## The two axes, and the gap that is the point of the file

Burn against contract is the axis anybody would write: four fifths of the price
is `watch`, the whole price is `over`. Four fifths is a judgement and Day 038
makes it configurable; it is deliberately late, because a threshold that fires
in every project's second week is a flag nobody reads by the time it matters.

The second axis is the wedge: **consumed share minus delivered share**. A
quarter of the contract spent on nothing anybody can point at is `watch`, half
of it is `over` — and that `over` fires while there is money in the bank and
nothing overdue, which is the whole reason the file exists. It is a difference
rather than a ratio because the ratio divides by a delivered share that is
nought for exactly the stretch this needs reading in.

## The three ways the delivery axis goes quiet, and why

The delivered share is a quotient of sized work over sized work, so what it
omits decides which way it is wrong. The rule that emerged — after a first pass
that got it backwards — is about which direction a bound points:

- **Unsized lines still open.** Putting them back can only push the share
  *down*, so the figure is the best case and the gap built on it is the least
  the gap can be. Flagging on it is sound, so the share is kept and
  `scope-partly-estimated` is reported beside it. The first pass refused the
  share here, which cleared the exact project the file exists to catch: 60%
  burned against 10% delivered over nine sized lines of ten.
- **A line delivered with no estimate.** It belongs in both halves of a share
  it would have raised, so the figure understates completion and has no bound in
  either direction. A flag built on it can be wrong in the direction that cries
  wolf, so the share goes. `unestimatedDeliveredCount` in `lib/scope.ts` is the
  figure that tells this case from the one above.
- **A scope list of one line.** Its share is nought until the day it is signed
  off, so subtracting it leaves the consumed share unchanged and the gap stops
  being a comparison — it becomes a second, stricter threshold on the burn
  wearing the gap's name. Every single-deliverable fixed-price project would
  read `over` from half its budget onwards and never read anything else.

A negative estimate anywhere throws the share out too, and the *count* is asked
rather than the quotient: the range check only catches the negatives that happen
to push the figure out of bounds, and a corrupted denominator inside the range
is the one that looks fine.

## Left alone deliberately

- **No words.** The verdict carries reason codes and blind-spot codes, not
  sentences. Day 034's banner is the milestone that says *why* a project is
  flagged in a sentence, and it can be tested because the rule that produced the
  code lives here.
- **One set of thresholds for every engagement.** A retainer and a fixed-price
  build do not have the same tolerance. Day 038 resolves them per client and per
  project; today they are four named constants, wrong in the way a default is
  wrong rather than in the way a bug is.
- **No projection.** "At this burn rate the overage will be $4,000" is Day 037,
  and it needs a time series this file does not have. The gap says the money is
  outrunning the work; it does not say where it lands.
- **Work in progress earns nothing.** A deliverable is done or it is not, which
  is `lib/scope.ts`'s choice and is inherited rather than re-litigated. It makes
  the delivery axis as pessimistic as the scope list allows, which is the right
  direction for a flag to err in — and the three cases above are where that
  pessimism stops being a measurement.
- **Nothing consumes the verdict yet.** The classifier has no caller in `app/`
  today, by design: Day 034 is the milestone that decides what a reader is told,
  and a banner built a day early would be the one deciding the wording.

## Why a burn-down is stored rather than computed (Day 035)

Every figure in Keel before this one is the present tense, recomputed from the
rows on every render, which is right: a cached figure about now is a figure
that is wrong. A burn-down is the exception, and the reason is not performance.

The minutes behind a past day are recoverable at any time — `worked_on` is a
calendar date, so "every entry on or before the 14th" is one query. What is not
recoverable is the other two thirds of the multiplication. Neither
`projects.contract_value_cents` nor the rate chain keeps a history, so a chart
computed from the entries would be drawn at *today's* price and *today's* rate,
and correcting a client's default from $120 to $150 would silently rewrite
every point behind it. A line whose past moves when somebody fixes a form is
not a record of anything.

So `burn_snapshots` copies the price, the rate and the rate's source onto every
row, the way `scope_snapshots` copies a deliverable's title. `burned_cents` and
`chargeable_cents` are stored too, even though they are a product of columns
beside them: a reading is what was reported on the day, and the arithmetic that
reported it is code, which changes.

Nothing derived is stored. There is no `remaining_cents` and no
`consumed_share`, because both are one expression over two columns that are
there, both are already written in `lib/burn.ts`, and a stored copy is how a
chart comes to disagree with the panel above it.

## What a backfill cannot know, and says so

`origin` is `recorded` or `backfilled`, and the distinction is the honest part
of the day. A reading taken on its own day was measured against the figures as
they stood that morning. A reconstruction was not: the backfill knows the
minutes exactly and knows nothing whatever about what the project was agreed
for in March, so it values the whole history at today's figures and marks every
row it writes.

Which day counts as measured is decided against the clock rather than taken on
trust: `captureProjectBurn` marks a reading `recorded` only when the day it
covers is the day it is run on, and `backfilled` otherwise. A reading of last
March takes this month's price and rate whoever asked for it, so a function that
labelled it a measurement because the caller meant well would put the caveat on
every point except the ones that need it. A job recording yesterday just after
midnight is therefore caveated too, when its figures were in fact in force —
the conservative direction, because a caveat that over-applies costs a sentence
and one that under-applies costs the reader the ability to tell.

A day that has not happened is refused outright (`day-not-reached`), which is
the same bound `burnDaysThrough` applies to a computed series. Time can be
logged against next week; a reading of next week would say the money was gone.

Three more consequences worth writing down:

- **A reconstruction never overwrites a measurement that is still true.** The
  plan separates days with no reading from days whose reading the entries have
  outgrown: the first are inserted with `on conflict do nothing`, so a reading
  that landed between the plan and the write still wins, and the second are
  replaced, because a reading that is wrong about the work is wrong however it
  was taken. The replacement is marked `backfilled`, since its money is
  today's.
- **Staleness is a question about work, never about money.** A reading is stale
  when its entry count, logged minutes or chargeable minutes no longer match
  the entries — all three, because any one of them can move alone. Comparing
  cents would call every reading stale the first time somebody corrected a
  rate, and the repair would then quietly re-value the whole past, which is the
  one thing this table exists to prevent.
- **The accumulation runs over the whole history and the narrowing happens
  after it.** `planBurnBackfill` is three steps in the one order that is
  correct, and `lib/burndown/plan.ts` says why each of the other orders looks
  right and is not. Filtering to the missing days first gives every gap a
  running total that starts at the gap.

Without the repair, the failure is quiet and permanent: time written up a week
after it was worked leaves its day — and every day after it — understated for
ever, and re-reading one day on its own leaves a line that *falls*, which is
the one shape a cumulative burn cannot have.

## One reading per day, replaceable

A scope snapshot is immutable, because it records what was agreed at a moment
somebody chose. A burn reading records the state of a *day*, and a day has one
state: a reading taken at lunchtime and one taken at six are the same day's
reading, and the second is better informed. Hence the unique index on
`(project_id, on_date)` and an upsert that moves `captured_at` — and hence no
`updated_at`, which would invite the reading that the figures are from one
moment and the day from another.

Days nothing was logged on are not stored at all. A burn-down holds its last
value across a gap, which is the true shape of a week nobody worked; a row per
calendar day would be a year of identical readings for a project that was
worked on nine times.

## Left alone deliberately

- **Nothing schedules the daily reading.** There is no cron in this repo and no
  job runner. `updateProjectBurnHistory` is the operation a page calls to top
  one project up — measure today, then reconstruct and repair everything before
  it — and Day 036 answered the open question by calling it from the page that
  draws the chart; see "What triggers the daily reading" below. Both halves are
  idempotent, which is what made that safe. The order matters and is tested:
  measuring first means the reconstruction finds today recorded and agreeing,
  where the other way round writes a reconstruction of today that the
  measurement replaces a moment later and reports a day written that nothing
  kept.
- **Two unscoped reads.** `dailyTimeTotalsByProject` and
  `burnSnapshotDaysByProject` ask about the whole studio rather than one
  engagement, because the backfill is a studio-wide repair and a query per
  project is what makes a one-off repair something nobody dares run. They are
  listed here because Day 084 has to scope every query by owner, and these two
  have no project in their predicate to scope.
- **No chart.** Day 036 renders the line, server-side, as inline SVG.
  `recordedBurnPoint` is the seam: it reads a stored row back as the same
  `BurnSummary` shape the overview panel already has words for, so the chart
  renders the past tense with Day 032's vocabulary rather than a second one.
- **No projection past today.** A series stops at the day it is drawn on, and
  `burnDaysThrough` drops time logged against a future date rather than
  plotting money nobody has spent. Day 037 is the extrapolation, with its
  caveats.

## What triggers the daily reading (Day 036)

Day 035 stored the burn-down and left one question open: with no job runner in
the repo, what causes a reading to be taken? Day 036 answered it the only way
that ships a visible feature — **the page that draws the line keeps the line
current.** `refreshedBurnSnapshots` measures today, reconstructs and repairs
every day behind it, and then reads the rows back; the overview tab calls it
where it would otherwise have called `listBurnSnapshots`.

This is a write on a read, and it is not where it belongs. The right home is a
nightly job across the studio, and `captureProjectBurn` is already shaped for
one. The alternative until then was a chart that is empty for every project in
the running app, and an empty chart is not a smaller version of the milestone —
it is none of it.

What makes it safe rather than merely expedient is that both halves are
idempotent, and that is tested directly: a project opened nine times in an
afternoon has one row for today, rewritten with the same figures, and the
second read of the day plans no backfill at all. Time logged between two reads
is picked up, because the repair compares stored totals against the entries.

One consequence worth knowing: the capture does not ask whether anything
happened, so a project nobody has logged against collects a row a day saying
nothing did. `hasBurnDownToShow` is the rule that keeps those off the page — it
asks for hours rather than for money, so the flat line of a project working at
a rate of zero is still drawn, because that is a real finding.

## Left alone deliberately (Day 036)

- **No hover, no tooltip, no crosshair.** The chart is server-rendered SVG with
  no client code at all, which is the milestone as written. The thing a hover
  would give is a figure per reading, and the folded-away table under the chart
  gives all of them at full precision, in a form that can also be read out,
  searched and copied.
- **The whole table ships with the page.** A two-year engagement is several
  hundred rows of markup inside a collapsed `details`, which is the same
  trade the Time tab already makes with its entries. Truncating would mean the
  precise view was no longer the complete one, and the complete one is the
  point of having it.
- **One line, one colour.** The overrun below zero is the only second colour,
  and it is a state rather than a series — the end of the line is labelled
  "over" in words and every figure is in the table, so nothing is carried by
  colour alone. The blue and the red were checked against both surfaces for
  colour-vision separation and contrast before being written into
  `globals.css`.
- **The line starts at the first logged day, not the agreement.** No column
  records when an engagement began, so the chart cannot draw the stretch
  between being sold and being started. The sentence under the chart says so
  rather than letting the reader infer two lost months.

## What the security pass found (Day 036)

Two things, neither of them a hole today and both of them Phase 8's to close.

- **The overview tab now writes on a GET.** `refreshedBurnSnapshots` upserts
  today's reading when the page is rendered, so anything that causes a browser
  to fetch `/projects/<id>` — a link, a prefetch, a third-party page — causes
  that write. What it writes is derived from rows that are already there: no
  caller-supplied value reaches a column, the upsert is keyed on the project
  and the day, and running it again produces the same row. So the worst
  available outcome is a row being rewritten with its own contents. Once there
  is a session to forge, though, a write behind a GET is the wrong shape, and
  the right fix is the nightly job this is standing in for rather than a token
  on a page view.
- **Nothing checks who is asking.** `refreshedBurnSnapshots` is scoped to one
  project, so it is not one of the unscoped reads listed under Day 035 — but
  the project it is scoped to is the id in the URL, like every other read on
  this page. Day 084 is where ownership lands; this is one more query for it,
  and it is a *write*, which makes it the more interesting one.

Nothing user-supplied reaches the SVG. Every number in the markup is produced
by the geometry in `lib/burndown/chart.ts`, every string by a formatter in
`lib/burndown/`, and the one identifier interpolated into it — the clip-path
prefix — is the project's generated id, which is lowercase letters, digits and
one underscore by construction. React escapes it regardless; there is no
`dangerouslySetInnerHTML` anywhere in the repo.

## Day 037 ran twice, for the reason Days 013, 020, 023, 025, 026 and 029 did

Day 037 — the projected completion panel: a burn rate measured off the stored
readings, a forecast of what the project lands at, and the caveats that say how
much of it to believe — was built on 2026-11-23 in 82 commits
(`850dced..4b8a8b7`), and pushed. The box in `ROADMAP.md` was never ticked, so
the workflow picked Day 037 again on 2026-11-24.

So 2026-11-24 audited what was there rather than rebuilding it or padding the
history. `npm run verify` was green on arrival — 173 files, 4715 tests — and
the milestone was complete: `lib/projection/{rate,forecast,confidence}.ts`, the
assembly in `lib/projects/projection.ts`, the words in
`lib/projects/projected-completion.ts`, and the panel under the burn-down on
the overview tab. The audit is 18 commits, and it is short on purpose.

`/security-review` was not run. The day adds no query, no action, no form and
no new parameter: every input is a row the overview tab had already read, and
the two files the audit touched are a pure sentence builder and a pure
classifier. Day 036's security note already records what the overview tab's
read-that-writes owes Phase 8, and nothing here changes it.

## What the Day 037 audit changed

`/code-review` on `850dced..HEAD` found one real bug and one rendering fault; a
second pass over the audit's own diff found three more, two of them in the fix
for the first; a third pass over those fixes found two more, both in the
sentence the first fix had added; a fourth found that same sentence still
over-claiming, in both of its halves. As on Day 023, every pass after the first
was reviewing the audit rather than the day, and every pass found something.

The sentence that took four passes is worth naming for what it is: eight words
of prose about why a figure is missing, rewritten three times because each
version asserted a cause the two numbers behind it could not establish. "No
estimates" cannot be read off a count of unsized lines; "no rate" cannot be
read off a count of minutes. What survived says what the figures show and
points at where to look, which is as far as a count honestly goes — and that
is the same discipline the whole panel is built on, applied to the panel's own
excuses.

- **The projection was withheld for an empty scope list but not for a
  worthless one.** With no deliverables at all, the cost rows and the lead
  sentence drop out, because the remaining work comes to nothing and a
  projected cost of exactly the burn would read as a project expecting no
  overage. A project *with* deliverables whose unfinished lines are all unsized
  reaches the identical state — `remainingEstimatedMinutes` counts an unsized
  line as nought — and printed the figures: "expected to cost $2,000.00, which
  leaves $3,000.00 of the $5,000.00 agreed", and a "Remaining work paid for"
  date of today, on a project with two lines still to do. Wrong in the
  reassuring direction, which is the one direction this panel must not be wrong
  in.

  The fix is a ninth caveat, `unvalued-scope`, rather than a second condition
  inside the words: the gate was already asked of the caveats, so that the
  sentence explaining a gap cannot appear without the rows being withheld, and
  one more place deciding what an unprojectable scope list means would be the
  one a reader saw. It grades `weak` beside `no-scope`, because a floor of
  nought is not a forecast — where an unsized line *beside sized ones* only
  costs the forecast precision, which is what `unsized-scope` already says at
  `indicative`.

  The second way in is a project whose rate has been cleared: the stored
  readings still carry a burn, so there is a pace, and the sized lines value at
  nothing. That is why the caveat is read off the money rather than off the
  count of unsized lines, and why `ProjectionEvidence` now carries
  `remainingWorkCents` — valued once in `projectProjection`, for the forecast
  and the caveat alike, so the figure and the rule that withholds it cannot
  come from two different valuations.

- **A pace that went backwards by less than a cent rendered as "-$0.00 a
  day".** Reachable inside the `pace-changed` comparison when an entry is
  deleted between two readings: the window's burn falls, `Math.round` lands on
  `-0`, and `Intl` keeps the sign. No date is ever counted at a negative pace —
  `hasBurnRate` refuses it — so nought is the honest rendering, through
  `withoutNegativeZero`. "Less than a cent a day" stays for the positive
  direction, where a date really does sit beside the figure and "$0.00 a day"
  would look like a contradiction.

- **Two caveats promised a date the panel does not always show.** Both scope
  sentences ended "the date below is when the money runs out", and on a project
  that has already overspent the only surviving figure row reads "Already
  gone". The same mistake in miniature as a forecast with no caveats: the words
  claiming more than the figures. One clause now, read by both sentences,
  branching on the field the lead sentence branches on.

- **The valueless-remainder sentence counted the wrong lines.** It named
  `lineCount` while explaining a figure valued from the *unfinished* lines, so
  a reader with eight sized delivered lines was told their ten deliverables
  come to nothing. The useful count is the unsized one, which `unsized-scope`
  reports one sentence above whenever it applies — so this sentence drops the
  count, and stops hedging about a rate when the caveat above has already named
  the estimates.

- **The clause pointing at the surviving row had two answers for three
  states.** "Already gone" was handled; "Not within ten years" was not, so a
  project with a mistyped rate — a pace of a cent or two a day puts the day the
  money runs out in the 2050s, where `forecastDate` refuses to name it — was
  told to read a date that is not there. The clause now takes
  `describeForecastDate`'s three answers in prose.

- **The sentence blamed the scope list for a cleared rate.** It read the unsized
  count to decide what had gone wrong, and *some* open lines being unsized does
  not mean none of them is sized: a project with twenty hours of sized work
  left and no rate to value it at was told nothing unfinished carries an
  estimate. The only pair that tells the two apart is the remaining minutes
  against the remaining money — minutes of nought is a scope list that says
  nothing about the work left, minutes above nought valued at nought is a rate
  — so the evidence carries both. The minutes are totalled off the lines inside
  `projectionEvidence` while the money is passed in: a valuation is a decision
  two callers can take differently, and a total of a column of minutes is not.

- **And then both halves of that still claimed too much.** No hours left is
  unsized lines *or* estimates that cancel each other out, which is a pair of
  rows somebody can type and `negativeEstimateCount` already tracks. Hours that
  value at nothing is a rate of nought, a rate below it, *or* a rate so small
  that `costOfMinutes` rounds the lot away — twenty-five minutes at a cent an
  hour is nought cents at a positive rate. Each half now states the figure and
  names where to look rather than which row is at fault.

- **The evidence fields are no longer counted in the prose.** The doc comment
  said eight, then nine, then was wrong again at ten within the same day, which
  teaches a reader to stop believing the sentences around it. The type is the
  list.

- **"14 of the 14 readings behind this pace were reconstructed."** The
  ordinary case, not the extreme one: nothing in this repo runs a nightly job,
  so a project read for the first time has its whole history worked out after
  the fact. A share is only worth spelling out when it is a share.

## Left alone deliberately (Day 037)

- **A projection does not know whether the project is closed.** A closed
  project with unfinished scope still gets a forecast counted forward from
  today. Every figure in this phase is status-agnostic — the burn panel, the
  health banner and the burn-down chart all draw for a closed project — and
  `projectProjection` takes a `BurnSummary` rather than a project, so the
  status is not even in reach. Day 039 ranks *active* projects and is where the
  distinction first has to be made; making it here, for one panel, would put
  the rule in the wrong file and leave the other three disagreeing with it.
- **Up to six caveat boxes can stack on one panel.** Each is a separate thing
  wrong with the basis, each carries its own figures, and each sends a reader
  somewhere different — which is why they are separate notes rather than one
  paragraph, the same decision the burn panel's problems take. A weak-basis
  project genuinely has that much wrong with it, and folding them into one box
  would make the list shorter without making any of it less true.

## Day 038 ran across two days, and this is the second half

Day 038 — thresholds configurable per client and per project, falling back to
sensible defaults — was started on 2026-11-25 in 51 commits
(`1cbf7e3..339b610`) and pushed without the box in `ROADMAP.md` being ticked,
so the workflow picked Day 038 again on 2026-11-26.

The first run built everything below the form: the spec in
`lib/thresholds/settings.ts`, the chain in `resolve.ts`, the column guard, the
two tables' columns and their migration, the classifiers taking their figures
as arguments, the coherence checks, the words, and the per-field parse in
`lib/forms/threshold.ts`. `npm run verify` was green on arrival — 182 files,
4908 tests — and nothing was half-written.

What it had not reached was a form. Five columns on two tables that no page
could set are not a configurable threshold, and `describe.ts` had a table's
worth of sentences with no table. So the second run is the form layer, the two
fieldsets, the panel that says what is in force, and the tests that walk the
whole path: 35 commits, no rebuilding.

## Three states, two spellings, one name (Day 038)

The decision the form layer rests on is that a threshold box has **three**
answers, not two: a figure, a blank meaning "inherit", and nothing else. Zero
is not an answer — every setting is bounded at one or above, because a
threshold of nothing flags every project or none — which is why these boxes do
not reuse the money fields, where a zero override is a real decision to bill
nothing.

Three consequences, each of which is a place this could have gone wrong
quietly:

- **The input names are the spec's keys.** `THRESHOLD_FIELD_NAMES` *is*
  `THRESHOLD_KEYS`, so the submitted field, the error key, the column and the
  spec entry are one spelling. A separate naming scheme would be a fourth list
  to keep in step, and the failure mode is silent: a field read under a name
  nothing submits looks like a blank box, which is a legal answer meaning
  "inherit", so the setting would simply stop saving.
- **A blank box reaches the patch as an explicit null.** Absent means "do not
  touch this column" to the data layer, so a form that omitted a cleared
  setting would redirect as though the clearance had stuck while the row kept
  yesterday's figure. `movedThresholds` is the one place that decides a stored
  NULL and a submitted blank are the same answer — without that, every save of
  every project would write five columns to no effect and reorder a list sorted
  by `updatedAt`.
- **The round trip is tested rather than assumed.** `thresholdFormFields`
  renders what `optionalThresholdSetting` accepts back unchanged, for every
  setting and at both ends of its range, because the expensive bug here is an
  untouched Save resetting a client's agreed tolerance to the defaults with
  nothing on screen having said so.

## Why the project form does not quote the client's figure

Both forms render the same fieldset and differ by one prop: a client's empty
box falls to Keel's default, a project's falls to its client first. The hint
says which, and only the client form gets a placeholder.

That asymmetry is deliberate. A placeholder promises what you get if you leave
the box alone, and on the project form that is whichever client the picker
three fields above is on — a figure this form cannot read and which can change
under it without a round trip. Printing the default there would be a number the
project would not actually be judged by, which is worse than printing nothing.

## Left alone deliberately (Day 038)

- **A crossed pair is reported, not refused.** Typing a "far ahead" gap below
  the "ahead" gap passes both boxes, because each figure is legal on its own and
  the pair can be split across the two rows — one inherited, one overridden —
  where no form can see both halves. `coherence.ts` reports it on the panel
  instead, quoting both figures and where each came from. A form rule would
  catch the case where somebody types both on the same page and miss the case
  that matters.
- **An out-of-range stored figure is still applied.** A row hand-edited to a
  watch threshold of 400% classifies its project at 400% and the panel says the
  setting is unusable above the table. Repairing it silently would make the one
  project nobody could debug: a verdict reached at the defaults while its own
  settings page showed something else.
- **The client form sends all five thresholds on every save.** The project form
  narrows to what moved, because `updateProject` treats an empty patch as a
  no-op; `updateClient` has never diffed — the action already sends the name,
  email, company, notes and rate whether or not they changed — so narrowing
  the thresholds alone would be a rule that applied to five columns out of ten.

## What the Day 038 reviews found

`/code-review` on the day's diff found two nits and no correctness bugs. The
real one: `describeNearlySpentSetting` handled a threshold of exactly the whole
contract and not one past it, so a hand-edited 120% rendered "which leaves
-20% to cover whatever is still outstanding" — the first render site of that
sentence is this day's panel, so the path was newly visible. It now says the
flag is unreachable rather than quoting a negative share. The other was a
duplicated import.

`/security-review` came back clean. The day adds a form field group and a
read-only panel: every value is an integer guarded twice — once for the person
typing and once on the way into the column — nothing reaches a query fragment
as a string, no object key comes from `FormData` (both parses rest-spread over
`collect`'s own literal keys, so `__proto__` or `archivedAt` cannot be
smuggled into an insert), and the one new URL is built from a joined row id
through `encodeURIComponent`. No server action was added or changed; what a
POST endpoint without accounts owes Phase 8 is unchanged and already recorded.

## Day 039 ran twice, for the reason Days 037 and 038 did

Day 039 — the portfolio at `/health`, ranking every active project by scope
risk — was built on 2026-11-27 in 61 commits (`62b67c8..8f86e08`) and pushed.
The box in `ROADMAP.md` was never ticked, so the workflow picked Day 039 again
on 2026-11-28.

`npm run verify` was green on arrival — 193 files, 5126 tests — and the
milestone was whole: `lib/health/{band,rank,row,portfolio,words,route}.ts`, the
two studio-wide reads behind them, the page, the table, the verdict cell, the
two empty states, and the sections below already written. Nothing was
half-built and nothing needed rebuilding.

What the first run had not reached was the end of the day: the review. So the
second run is `/code-review` over the whole range, a security pass over the
surface it adds, and the fixes — 7 commits, recorded at the bottom of this
file rather than here.

## Where a project with no verdict goes (Day 039)

The classifier has four answers and `/health` has to sort all of them, which
means naming the two things an absent verdict can be. `lib/health/band.ts`
holds the order and the argument; this is the short version.

`over`, `watch`, `unassessed`, `healthy`, `unstarted`.

- **`unassessed` above `healthy`** because a withheld verdict is not a clean
  bill of health. The project that gets one has hours logged and no rate to
  value them, or no price to measure them against — the engagement nobody is
  watching. `classifyScopeCreep` returns null rather than `healthy` precisely
  so the two cannot collapse, and a ranking that sorted them together would
  undo that at the last step.
- **`unassessed` below both flags** because a flagged project is a known
  problem and an unassessed one is an unknown. The first three rows of the page
  should be the three engagements measurably in trouble.
- **`unstarted` last of all**, below even the healthy ones. Every project
  created this morning is unassessable — no price, no hours, no scope — so
  without this band a fresh studio would read as five findings above the work
  that is actually failing. The project page already refuses to show a verdict
  for this case; `hasScopeHealthToShow` is the predicate, and `riskBand` asks
  the same one rather than having a second opinion about what a new project is.
  The portfolio cannot refuse to list it, because the milestone is every active
  project, so it ranks it where there is nothing to do about it.

Within a band: consumed share first, then the gap, then the hours. The money
axis leads because it is the one figure every assessed row has — the classifier
withholds a verdict without it — and the hours are what rank `unassessed`,
where the consumed share and the gap are both null by construction. The
delivered share can be read on such a row, because a withheld verdict costs
the money axis and leaves the scope one; nothing ranks on it, because there is
no burn to set it against. Eighty unvalued hours is a bigger hole than twenty
minutes of them.

## Three studio-wide reads, and what they owe Phase 8 (Day 039)

`timeTotalsByProject` and `scopeLinesByProject` join `dailyTimeTotalsByProject`
and `burnSnapshotDaysByProject` on the list of reads with no project in their
predicate to scope by owner. Day 084 has to put an owner in front of all four.
The projects read is scoped by status rather than by owner, which is the same
gap every list page has and is recorded under Day 004.

They exist because the alternative is a round trip per row. A studio with forty
open engagements would otherwise spend forty queries to print forty lines, and
the page would get slower the more work there was to worry about.

`scopeLinesByProject` deliberately reads rows rather than aggregating in SQL.
Six counts would be six expressions to keep in step with the six functions in
`lib/scope.ts` that already mean them — and the portfolio's verdict has to be
the verdict the project page reaches, which it can only be if it is reached
from the same code. Three integers per deliverable across a studio's whole
scope is a few hundred rows.

## Left alone deliberately (Day 039)

- **No sorting, filtering or paging.** The order is the ranking, and a column
  somebody could sort by would be a page that no longer answers the question it
  exists to answer. If a studio ever has enough active projects for this to
  matter, the right answer is probably a cut-off rather than a page control.
- **No colour on the verdict.** A banner is one box competing with a page of
  figures and earns its amber; a column of eleven coloured cells is a column
  nobody reads a word of, and the word is the point. Weight marks the flagged
  rows, taken from the band rather than from any figure.
- **No projection column.** Day 037's forecast needs a burn-down series per
  project, which is a fifth studio-wide read and a reconstruction per row. The
  verdict and the gap are what rank a project; the expected overage is what a
  reader opens one to find out.
- **An unstarted row still prints `$0.00` burned.** Nothing has been logged, so
  nothing has been burned, and that is a measurement rather than a gap —
  `hasValuedBurn` says so. The three share columns are dashes, because none of
  those three could be read.

## What the Day 039 review found

Four things, each fixed in its own commit, and none of them in the arithmetic
— the band, the order and the readings held up against `lib/scope-creep.ts`
line by line.

- **Two spellings of one sentence.** "No active projects." was typed into
  `describePortfolio` and into the heading of the panel that replaces the
  table, so softening one would have left the other behind. `NO_ACTIVE_PROJECTS`
  says it once. The count above it is also only built once there is something
  to count — it was being formatted before the guard that returns without it.
- **Two frozen `LoggedTotals` of nothing.** The project page had one for the
  four tabs that never run the totals query; the portfolio had one for a
  project no `GROUP BY` returns a row for. Same three fields, two
  explanations. It now lives in `lib/time/rollup.ts` beside the shape it is
  nothing of.
- **A false claim under the ranking.** Rung four was argued, here and in
  `rank.ts`, on "both shares are null by construction" inside `unassessed`.
  The consumed share and the gap are; the delivered share is not — a withheld
  verdict costs the money axis and leaves the scope one standing. The claim
  was true of the two figures that rank and false as written, which is the
  kind of wrong that survives because the code is right. Two tests in
  `rank.test.ts` pin what it was about: delivery is not a rung, so the hours
  still decide and two rows differing only in delivery tie.
- **Three client links still pasting the id into the path.**
  `clientEditPath` landed in the first run to be the one escaped spelling of
  it, and the two client-book lists and the project header had not been swept
  onto it. The header took the shared `ClientLink` and with it the "(archived)"
  marker it had been missing since Day 004 — archiving a client does not close
  their projects, so an engagement for a client off the books is still
  running, and the name on its own read as live.

The security pass found nothing to fix, which is what the shape of the day
predicts. It adds no server action, no form and no validation. `/health` reads
no route param and no search param, so no user-controlled value reaches it.
Both new reads are query-builder calls with no predicate at all, so there is
nothing to inject into and nothing to scope wrongly. Every figure on the page
is rendered as a React text node; nothing on it is built as markup. The one
security-shaped change the day makes runs the right way — three unescaped path
interpolations removed, two of them outside the new page.

What it does add is two more unscoped reads. That is a Phase 8 debt rather
than a hole, because there is no owner on any row yet; they are listed with
the other two above.

## Day 040 ran twice, for the reason Days 037, 038 and 039 did

Day 040 — persisting which projects have already been flagged, so the same
warning is not repeated every day — was built on 2026-12-02 in 71 commits
(`5689755..593f4ba`) and pushed. The box in `ROADMAP.md` was never ticked, so
the workflow picked Day 040 again on 2026-12-03.

`npm run verify` was green on arrival — 202 files, 5329 tests — and the
milestone was whole: the `project_alerts` table and its migration, the six
rules modules under `lib/alerts/`, `lib/data/project-alerts.ts` with the
upsert and the studio-wide sweep, the alert column on the portfolio, and the
panel with the press that records a sweep.

What the first run had not reached was the end of the day: the review, and the
test beside `app/health/alert-writes.ts` that every other write module in this
app has. So the second run is that test, `/code-review` over the whole range, a
security pass over the surface the day adds, and the fixes — 25 commits.

## What a warning record holds, and what it deliberately does not (Day 040)

No figures. There is no burn, no consumed share and no contract value on
`project_alerts`, and leaving them out is the design rather than an economy:
every one of them moves the moment an hour is logged, so a record holding one
would differ from every reading taken after it and the suppression would never
fire. What is stored is what was *said* — the band and the worst comparison
behind it — because that is the thing a second warning would repeat.

One row per project, enforced by a unique index. A project flagged in
September and flagged again today has not acquired a second warning; it has
the same one, repeated, and `warned_count` says how often. Two rows would be
two things to suppress against, and whichever the query read first would
decide whether this morning's flag was news.

The row comes down when a project recovers, and that matters more than it
reads: a stale record would match the next genuine flag and suppress it, so
recovering once would buy a project permanent silence — the one failure of
this machinery nobody would notice, because its symptom is an absence.

A standing warning is repeated after a fortnight. Fourteen days rather than
seven or thirty because a studio quotes and invoices monthly: a flag repeated
monthly would arrive at most once inside the window it could be acted on, and
one repeated weekly would land beside Day 041's digest and make every digest
look identical. The figure is `AlertRules`, not a constant read at the call
site, so Day 038's per-client and per-project chain can be extended to it
without rewriting the rule.

## A warning held, not withdrawn (Day 040)

The review found the one wrong answer in the rules, and it was in the branch
that looks like good news. `alertReading` returned null for every band that is
not flagged, and `decideAlert` reads a null reading as a recovery — so a
project whose contract value was cleared overnight, or whose rate stopped
resolving, came out as `withdraw`. Nothing about the engagement had improved:
the hours were still logged and the work was still over. There was simply no
price left to measure them against, so the classifier withheld its verdict.
The cell read "Recovered", a press deleted the record, and the day it was
first flagged went with it.

So there are three states today rather than two — a warning, nothing to warn
about, and nothing that could be read — and a seventh outcome, `hold`. A held
record is neither refreshed nor taken down: the fortnight keeps running from
the day the warning was actually given, so the reminder still arrives on time
when the figure comes back. `lib/health/band.ts` grew `isAssessedBand` for the
distinction, and `isFlaggedBand` is now written through it, so "has no verdict"
is stated once.

The same reasoning the sweep already applied to a paused project, which it
skips rather than withdraws. Both are cases where the figures stop saying
anything, and in both the honest thing to do about a record is nothing.

## Left alone deliberately (Day 040)

- **The sweep is a press, not a schedule.** Recording on a read would mean the
  first reader of the morning silenced the page for everyone, including
  themselves on the next reload. A press is also the only moment at which
  somebody can honestly be said to have been told. A scheduled sweep belongs
  with the digest that would carry it, which is Day 041 and Day 042.
- **The sweep is not a transaction.** It writes one record per project, and a
  run cut off halfway has recorded the warnings it got to and will decide the
  rest next time. The failure notice and the revalidation were both fixed to
  say so rather than claiming nothing was stored.
- **The fortnight is not configurable yet.** `AlertRules` exists so it can be,
  and every rule test sets a shorter one, but there is no form and no column.
  Extending Day 038's resolution chain to it is a day of its own.
- **`project_alerts` is not an audit trail.** It cannot say when a project was
  first flagged three engagements ago, because the row is replaced and then
  deleted. Day 087's audit log is where that question belongs; a table trying
  to be both would be a suppression lookup that grew without bound.
- **`listProjectAlerts` is unscoped**, like the three reads Day 039 left. One
  more for Day 084 to put an owner in front of.

## What the Day 040 review found

Three things, two of them real.

- **A press that lied about a failure.** `writeRecordedAlerts` reported
  "Nothing was recorded" and skipped the revalidation when the sweep threw —
  but the sweep is not a transaction, so records that had already landed were
  standing and invisible. A reader told nothing happened presses again, which
  now genuinely records nothing. The notice says what it can honestly say, and
  the re-read moved into a `finally` so the table shows whatever did land.
- **A recovery that was not one.** The `withdraw`-on-unreadable bug above, and
  the `hold` outcome it led to. The integration test that pins it is the one
  worth reading: flag a project, take its price off, sweep, and the record is
  still there with its first-warned day intact — then put the price back and
  the fortnight is up, so the next sweep reminds rather than raising afresh.
- **A sentence promising the wrong write.** `describeRecording` said a press
  "stores what is flagged today" whenever there was anything to record, which
  on a sweep whose only change is a recovery describes a write it is not about
  to make. Three cases now, one per thing a press can do.

The rest of the review came back clean, and the two counts it checked hardest
are the two the milestone turns on: the fortnight boundary at `>=` on the
fourteenth day, and the upsert that increments `warned_count` in SQL off the
stored row rather than off a value the caller read earlier.

Two later passes found nothing but stale counts in the prose — "six outcomes",
"three clauses", "four branches" — which are fixed. Worth the commits: the
docs in `lib/alerts/` are where the reasoning for every rule lives, and a doc
that miscounts the list below it is the first thing to be believed over the
code.

## What the security pass found (Day 040)

Nothing to fix, which is roughly what the shape of the day predicts. It adds
one server action and that action takes no input: `writeRecordedAlerts` names
both its parameters `_previous` and `_formData` and reads neither, so a forged
POST controls nothing about the work it does. The day comes from the clock on
the server, the portfolio is rebuilt inside the sweep, and the rows are
narrowed to the active projects — and the whole operation is idempotent, which
is the milestone restated as a property of the endpoint.

The one thing worth checking twice was the upsert, because it is the first
write in this app to use raw `sql` fragments. All four are static: three are
bare `excluded.*` identifier references and the fourth interpolates a Drizzle
column object, which renders as a quoted identifier and never as a value.
Every actual value is bound as a parameter. The `band` column is guarded by
`flaggedBand` on the way in; `reason` is not, and does not need to be — its
type is exactly the column's enum and the value is derived from the
classifier, never from a request.

Every string the new column renders is a React text node from a module
constant or `formatDate`. The two id-keyed lookups are `Map`s rather than
objects, so a project id cannot reach `__proto__`.

## Day 042 ran across five dates, for the reason Days 037–040 did

Day 042 — the digest rendered as HTML and as plain text, with a preview route
— was built on 2026-12-05 in 63 commits (`8f66e4a..729ee4b`) and pushed. The
box in `ROADMAP.md` was never ticked, so the workflow picked Day 042 again on
2026-12-09, which added 18 commits (`c2ebf01..ef73c3a`) — the wrapping
corrections, the accessible names on the two links, and the body margin the
preview was rendering a dark frame around. The box was still unticked, so the
same milestone came up a third time on 2026-12-10, a fourth time on
2026-12-11, and a fifth time on 2026-12-12.

The fifth date is the first one that **ran the route**. Every date before it
read the code and ran the tests, which is how the three decisions written up
below survived four reviews: none of them is visible in a renderer's output
and all three are about what a client does with it. So: `npm run db:migrate`
against the local file database, `next start`, and `curl` at
`/digest/preview` and `?format=text`. Both answered 200 with the headers
`response.ts` claims, which is worth knowing — and the message that came back
was a studio with no projects, which is what nobody had looked at. Two of its
five sentences were about things that studio does not have. See **What a
message with nothing in it says** below.

The fourth date is the one worth reading about, because it did the two things
the third date had written down as deferred rather than done. See **The
wrapper now owns its prefixes** and **A name that renders as nothing** below;
the short version is that the third date's "left alone deliberately" list set
a condition — *worth a day that owns `lib/text.ts`* — and the fourth date was
that day, at the start of it rather than at the end.

`npm run verify` was green on arrival — 223 files, 5755 tests — and the
milestone was whole: `lib/text.ts` and `lib/html.ts`, the reading both
renderers share, both renderers, `renderDigest`, the response and its headers,
the route handler at `/digest/preview`, and the panel on the health page that
links to both renderings.

So the third date is what the first two had not reached: `/code-review` over
the whole range, the security pass the day's surface calls for, and the fixes.
Nothing was rebuilt and nothing was padded. Day 042's history is spread across
three dates and the third one is short on purpose.

One note for the archaeology: `npm run verify:fast` fails on a clean checkout
of this repo with eight `Cannot find name 'PageProps'` errors. Those types are
generated by `next build` into `.next/types`, so the full `verify` has to run
once before the fast one works. That is not a Day 042 problem and it is not
new; it is worth knowing before anybody reads the first red typecheck of a run
as a broken tree.

## The wrapper now owns its prefixes (Day 042, fourth date)

The third date's note said this, under "left alone deliberately":

> **`wrapText` does not know the line it will become.** `wrapped` takes the
> width off the *deeper* of its two prefixes, so an entry heading gets 74
> columns of the 78 available and an indented clause gets 76. … Worth a day
> that owns `lib/text.ts`; not worth risking the one guarantee this module
> exists for at the end of a day that is already green.

So: `wrapLines(text, width, { firstPrefix, restPrefix, breakLongWords })`
replaces `wrapText`, and `lib/digest/text.ts` no longer does the arithmetic.
The wrapper prefixes each line itself, which is what lets it take each line's
room from the prefix *that* line carries — the first line of a heading gets all
78 columns and only its continuations pay for the hanging indent. The same
change fixes the breaking case the old shape could not: when a word has to be
broken, the room it is broken to depends on which line it lands on, and the
caller could not know that because the caller had not placed it yet.

`lineRoom` clamps the room to one column, which is the degenerate case the
prefixes introduce: a prefix as wide as the width leaves nothing to put a
character in, and a greedy loop with no room never advances. One column per
line is unreadable and finite, which is the better of the two outcomes. It is
deliberately *not* the same rule as a width below one, which the wrap still
reads as "do not wrap at all" — that is a caller saying the width is unknown,
and this is a caller whose prefix has eaten a width it knows.

`wrapText` is gone rather than kept as the no-prefix convenience. Nothing in
production called it once `wrapped` moved, and a function kept alive by its own
tests is worse than one name with two optional prefixes. `WrapOptions` is the
one options type; `PrefixedWrapOptions` existed for about ten minutes.

Two things did *not* change and both were considered. `breakLongWords` stays an
option, defaulting to false, for the reason the third date gave: the `false`
path is the safe one, so it is the one that stays the default, and the line
carrying an entry's address is still wrapped without it. And the link line in
`entryText` is still indented by hand, outside the breakable block, so the one
unbreakable line in the message is not sitting in the list of breakable ones
for a later change to get wrong silently.

## A name that renders as nothing (Day 042, fourth date)

`requiredText` trims and then insists on something, and `String.prototype.trim`
removes the whitespace the standard names — not U+0085, not the C0 controls,
not the zero-width formatting characters. So a project named with one escape
character satisfies the column, and flattening it onto a line quite rightly
reduces it to nothing. What came out was a text heading
reading `Already reported —  · Harbour Co` and, in the HTML,
`<a href="/projects/prj_1" style="…"></a>`: a link with no words in it, which a
screen reader announces as its address and a mouse cannot hit at all.

`lineText(value)` in `lib/text.ts` is the fix — "a value as the text of one
line, or nothing where it would have no text" — and `digestName(value,
fallback)` is the two lines above it that choose the word, `UNNAMED_PROJECT` or
`UNNAMED_CLIENT`. The split is deliberate: whether there is a line here is a
fact about text, and what stands in for a missing name is a decision about the
message, so the first lives beside the character classes and the second beside
the rest of the digest's vocabulary. `collapseWhitespace` is gone; `lineText`
is what it became, and the name now says what the function does.

Three details in it are the interesting part:

- **The answer is null rather than an empty string**, and it is decided on
  whether anything is left that takes up room rather than on the length. The
  empty string is only the simplest way a name can amount to nothing: a name of
  one zero-width space survives the collapse — `\s` reaches U+200A and stops,
  and the zero-width characters are formatting rather than space — so the value
  is a character long and the line is still blank. `SOMETHING_VISIBLE` is
  `/[^\s\p{Cf}]/u`, and it is a *test* rather than a strip on purpose: the
  zero-width non-joiner is grammatical in Persian and the joiner holds an emoji
  sequence together, so a name holding one between two letters has two letters
  and passes, while a name holding only the joiner has nothing and does not.
- **The flatten and the test are one function**, which is the correction the
  reviews converged on. They were two, in two directories, and the predicate is
  only correct downstream of the flatten: `SOMETHING_VISIBLE.test("\u0085")` is
  true, because U+0085 is in neither `\s` nor `\p{Cf}`, so asked of a raw
  column value it answers wrongly about the exact character this all started
  with. Split across two exports, the next caller gets to ask them in the wrong
  order.
- **The bidi controls are stripped too**, which is the third way a value can
  reach past the position it was printed in — not by
  taking two lines, but by reversing the rest of the one it is on. An
  unterminated U+202E in a project name reverses everything after it, which on
  a digest heading is the separator and the client's name. A right-to-left name
  needs none of them: the bidi algorithm takes the direction from the letters,
  and these characters are instructions about a paragraph that belongs to
  somebody else's message. U+200E and U+200F are left alone, because a mark
  that only states a direction cannot run past the character beside it. They
  are deleted rather than collapsed to a space, which is the one difference
  from the whitespace rule — a control with no width stood for nothing, and a
  replacement space would invent a word boundary in the middle of a name.

The depth of this fix is the honest question and the answer is that the column
is the root cause and the digest is the right place to fix it today. Tightening
`isPresentText` to reject a name with nothing visible is a change to every form
and every write in the app, with a new error message to phrase and Phase 8's
own validation still ahead of it; and the health page renders the same names in
React and has the same blank-link problem, which this milestone does not own.
What the digest can promise is the invariant it needs: a value printed on a
line occupies one line, and that line has something on it.

## One reading, two layouts (Day 042)

The decision the whole day turns on is that neither renderer chooses a word.
`digestReading` takes a `WeeklyDigest` and returns every string the message
contains — the subject, the week, the summary, and per entry a heading, a
verdict sentence, three clauses, a history sentence and six already-formatted
figures. `digestHtml` and `digestText` lay those strings out. Neither of them
imports `formatCents`, `formatMinutes`, `shareCell` or `gapCell`, and that is
the property worth protecting: a renderer that formatted a share for itself
would be a second rounding, which is how a reader comes to be mailed "80%" and
shown "79%" for the same project in the same message.

`renderDigest` then produces both parts from one reading, in one call, rather
than offering a function per format. A mail message is two parts and a subject
— a client picks whichever it can show — so the two were never independently
useful. Today both readings would be identical because everything below is
pure; what they would not survive is the first figure that came off a clock.

Two of the sentences are *joins*, and where they happen is the line worth
stating because it will come up again. `verdictSentence` puts the band label
in front of the reason clause; `historySentence` puts the "first reported
during the week above" mark after the count and the dates. Both are decisions
about prose, so both are made in `digestEntryReading` and arrive on the
reading as one field each. They were two fields and an exported helper apiece
for most of the day, with both renderers calling the helper — which is the
same decision made twice and dressed as one, and the review found what it
offered: a renderer could print `line.verdict` and drop the reason under it
with nothing in the type or the tests to object.

What stays in a renderer is layout only: the HTML puts all six figures on one
wrapping line and the text puts three to a line, the HTML numbers the entries
with `<ol>` and the text numbers them by hand, and the HTML makes the project
name the link where the text writes the address out underneath. Those are
properties of the medium, not of the message.

## Why the preview is a route handler and not a page (Day 042)

What `/digest/preview` returns is a message rather than a view of one. The HTML
part is a whole document — its own doctype, its own inline styles, no app
chrome — and a page would have to render it inside this app's layout, which is
the one context nobody will ever read it in. The plain-text part could not be a
page at all. So it is a `GET` handler, `?format=text` serves the other half,
and both parts are produced either way so the two are always of the same
reading of the same week.

The links come out **relative**, which is the one decision here that would be
wrong in a mail. A preview is served by this app to a browser already on this
origin, so a path resolves; an absolute URL would have to be guessed from a
header, and a guess behind a proxy is a message full of dead links. `baseUrl`
is threaded all the way through `renderDigest` → `digestReading` →
`digestProjectUrl` for whatever sends the digest, and nothing today passes one.

The four reads are the health page's own, in the same order, filtered by the
same `PORTFOLIO_STATUS`. That is deliberate and it is what `lib/digest/build.ts`
exists to make testable: the message is about the engagements the page ranks
rather than a second query's idea of them, and `weeklyDigestFrom` is the two
steps in order, pure, where a test can assert that the digest served is the
same judgement the table shows.

## The two things a plain-text message can get wrong (Day 042)

**A line that overruns.** Plain text has no reflow: a long line arrives as a
long line, and what happens to it depends on the client — some wrap, some
scroll sideways, and some quote it into a reply at eighty columns and leave a
ragged half-line under every full one. So the width is a decision made here,
78 columns, which survives one level of reply quoting. Two corrections landed
on 2026-12-09 and both were latent rather than visible: `wrapped` now takes
the width off the *deeper* of its two prefixes, because wrapping to the width
less the first indent and then printing a continuation two characters further
in produces a line two characters past the budget; and `wrapText` grew a
`breakLongWords` option so a name with no space in it is broken rather than
pushing one line past the width and taking the layout with it. No clause the
digest writes today lands in either window, which is exactly why they were
worth fixing — a latent two-character overrun is found by the first studio with
a long client name, in a message nobody can check after it is sent.

The one exception is the link lines, and they are an exception on purpose. A
URL is one word and breaking it produces a link that does not work and that
nobody can see is broken. Each entry's address is indented by hand, outside
the breakable block, so the one unbreakable line is not sitting in the list of
breakable ones for a later change to get wrong silently.

**A line that was forged.** The layout of a plain-text digest *is* its line
breaks, so a value carrying one can invent an entry. A project called
`Site rebuild\n7. Recovered — Payments` would render as two lines, the second
of which says a flagged engagement came good. The flattening is applied in
`digestEntryReading`, where the two names — the only free text in the message —
enter a line, rather than in the text renderer: the renderer that forgot would
be the one anybody read. (`collapseWhitespace` then; `lineText` since
2026-12-11, which answers nothing at all for a value with no line in it.)

The security pass found nothing to report, and one thing below its threshold
which is now fixed: `\s` does not match U+0085 or the C0 controls, so a next-
line character or an ANSI escape survived into the text body. Neither does
anything in a browser, which is the only consumer today, and a terminal mail
client is precisely the audience this rendering exists for. `WHITESPACE_RUN`
now covers both control ranges. It is the cheap half of an invariant worth
stating plainly: a value printed on a line occupies one line.

## HTML built as a string, which nothing else in this app does (Day 042)

Every other page here is a server component and none of it goes through
`lib/html.ts`. The digest is built as a string, and the reason is that a mail
client is not a browser: it strips `<head>` styles, ignores half of CSS, and in
Outlook's case renders through Word. What survives is inline styles on simple
elements, and what that needs is exact control of the markup — which a template
produces and which JSX, with its whitespace rules and component boundaries,
makes harder to see. It is also not a page: no interaction, no state, nothing
to hydrate, and no second render.

That trade has exactly one cost and it is the whole of `lib/html.ts`. React
cannot interpolate an unescaped project name; a template literal can. So every
value that reaches the markup goes through `escapeHtml`, which escapes all five
characters in a single pass — so `&` cannot be double-encoded — and escapes
both quote characters, so the same function is safe in attribute position as
well as in text. One function safe in both beats two that are each safe in one,
because the day they are mixed up is not the day anybody notices.

`DIGEST_PREVIEW_CSP` is defence in depth rather than the defence. The escaping
is the defence and it is tested against the names that would break it; the
header costs a line and sits under a function that must never be wrong.
`default-src 'none'` covers `script-src`, and `base-uri 'none'` is in it
because `default-src` does not cover a `<base>` tag — which, injected into a
document of relative links, repoints every one of them, and a relative-link
document is exactly the shape of this message. `style-src 'unsafe-inline'` is
the point of the styles rather than a weakening: a mail client strips a
`<style>` block, so every rule is a `style` attribute.

## Three CSS rules written for a browser, in a message (Day 042, fifth date)

The HTML half of this message is built as a string rather than as a component
for one reason, stated at the top of `lib/digest/html.ts`: a mail client is
not a browser, Outlook renders through Word, and what survives is inline
styles on simple elements. The styles themselves had three declarations
written as if a browser would read them, and all three had the same failure
mode — not a slightly different rendering, but the whole declaration dropped.

- **`max-width:40rem`.** A `rem` is a length in the root element's font size,
  which is a thing a document has and a mail body does not. Word's CSS
  support is a list of properties and absolute units; a declaration carrying a
  unit it cannot resolve is discarded whole. A discarded `max-width` is not a
  wider column — it is the message at whatever width the window happens to be,
  which is the one outcome that declaration exists to prevent. It is now
  `640px`, which is what `40rem` was at the default root size, so nothing
  changes anywhere the unit worked. It was the odd one out because the app's
  own pages are laid out in `max-w-prose` and its neighbours, and a mail
  client is not a page.

- **The `font` shorthand.** `font:15px/1.6 <families>` is *one* declaration
  carrying three things, so one parse failure costs the family, the size and
  the line height together — and what arrives is the client's own default
  serif at its own default size, which is legible and looks like a mistake.
  Written as `font-family`, `font-size` and `line-height`, each is dropped on
  its own, and the two every client understands survive the one that might
  not. It also stops the shorthand resetting weight, style and variant, which
  is harmless on a div inheriting nothing and would be a silent trap anywhere
  further in.

- **No declared colour scheme.** Every colour in the message is written out —
  white, near black, one grey — and a client asked to show that in a dark
  interface does its own transform on it. The transforms differ by client and
  the common bad one is a background darkened while a colour the author set
  stays where it is, which here is `#18181b` text on something close to it.
  `htmlDocument` now takes a `colorScheme` and the digest passes `light`,
  emitted as both `color-scheme` (the standard name) and
  `supported-color-schemes` (the name Apple shipped first and Apple Mail still
  reads). In the head rather than in the body style, because a client that
  strips the attribute would take the declaration with it.

It says `light` rather than `light dark`, and that is the decision rather than
the mechanism. `light dark` is the claim that this message has a dark variant;
a dark variant needs a media query, a media query needs a `<style>` block, and
a stripped style block is the first thing this file's own doc comment warns
about. So there is no honest way to offer two schemes here, and offering one
that does not exist is how a reader ends up with the client's guess. It is a
difference from the app's own pages, which do have a dark mode, and it is the
right difference: a page is rendered by a browser this app sends CSS to.

The rules are now pinned over `DIGEST_HTML_STYLES` rather than over the one
string each: no length in `rem`, no `font` shorthand. The `em` on the title's
tracking is named as the exception, and the reason is the consequence rather
than the unit — a heading dropped back to its natural tracking is a difference
nobody will see, and a test banning every relative length would have had to be
argued down on the one declaration that does not matter.

`htmlDocument`'s third argument became `HtmlDocumentOptions` to make room for
the second of them, which is the shape `wrapLines` moved to on the fourth date
and for the same reason: everything a caller decides about the document around
its markup is optional, so positionally the second decision is reached by
passing the empty string for the first. The document also ends in a newline
now, which is the argument `digestText` already made about the other half of
the same message.

## What a message with nothing in it says (Day 042, fifth date)

Fetching the preview on a fresh database produced the message a studio sees on
the day it installs this, which no test had rendered and nobody had read:

```
Keel weekly digest
Nov 30 – Dec 6, 2026

No active projects.

No project is flagged and none came off the list, so there is nothing to show.

Figures are as of Dec 12, 2026, not the end of the week above. The week is the
period the changes are measured over.

The health page has every active project, ranked the same way.
/health
```

Two of those sentences are about things that studio does not have, and both
were printing because the condition in front of them was "the list is empty"
when what it meant was "the list is empty and there was something that could
have been in it".

**`NOTHING_TO_LIST` exists for two reasons and neither holds here.** Its own
doc gives them: a reader whose summary says "nothing at risk" cannot tell a
quiet week from a list that failed to render, and a reader who had a project
flagged last week needs to know it was not quietly dropped. Both presuppose a
studio with projects. "No active projects." is not ambiguous, and nothing can
have been dropped from a studio that has none — so what was left was a
sentence about flags and recoveries addressed to somebody with neither.

**`digestBasis` had the same problem**, and `describeDigest` had already
argued the general case two paragraphs above it: a digest about nothing has no
counts worth printing, and "0 active projects: nothing at risk." is true and
faintly absurd. The caveat about when the figures were taken is small print
about figures, and that message has none. It is now null for a studio with no
active projects and present for everything else — including a quiet week,
whose summary carries a count that *was* read on a particular morning and can
differ next Monday without anything having gone wrong.

Making `basis` nullable moved a layout decision. In the HTML the rule and the
space above the closing block were on the `footer` style, which the caveat
carried; dropping the caveat would have taken the rule out of the message with
it and left the link 4px under the summary. They belong to the block rather
than to the sentence that usually opens it, so they now go on whichever of the
two paragraphs comes first. The text version needed nothing: `joinBlocks`
drops an absent block rather than laying a blank line out for it.

The third empty case is the one that must keep its sentence and does:
`describeOmitted` speaks for a list the cap emptied, and "no project is
flagged" over a studio with five that are would be the one outright lie this
message could tell.

Two fixtures now name the two cases, because four test files had reached for
`buildWeeklyDigest([], new Map(), …)` when they meant a quiet week.
`fixtureQuietDigest` is one healthy row out of the fixture studio and
`fixtureEmptyDigest` is nothing at all — a studio with no list because there
is nothing in it is not a studio with no list because there is nothing wrong,
and the message says different things about them.

## What the two parts are now held to (Day 042, fifth date)

`render.test.ts` is where the two renderings are asserted to be one message,
and what it asserted was the project names, three summary figures and the six
figure labels. Everything else was pinned in whichever renderer's own tests
had thought of it, which is not the same claim: a clause present in the HTML
tests and absent from the text tests is a clause the text renderer can drop
with every test green.

So every string the reading decides is now checked against both parts: each
line's verdict, its movement clause, its record, its caveat, its history, each
figure *beside its own label*, the four sentences framing the list, the
sentence the cap prints, and — for the empty studio — the caveat's absence
from both rather than from one.

The helper is worth reading before adding to it, because the two parts hold a
claim differently and the difference is not incidental:

- The HTML part holds it **escaped**, so the search goes through `escapeHtml`.
  One clause in the fixture studio has an apostrophe in it, which goes out as
  `&#39;`; a raw substring search fails on exactly that clause and passes on
  every other one.
- The text part holds it **wrapped**, at the width and under whichever indent
  its line carries, so the part is flattened before it is searched. The
  alternative is a test that only covers the clauses short enough to survive
  the width, which is the half least likely to be got wrong.

Both are the renderers' own decisions read back, which is what leaves the
claim itself as the thing being compared.

## What the Day 042 reviews found

`/code-review` at high effort over all 109 commits returned two findings, both
nits, both fixed:

- **A style attribute nothing escaped.** `htmlDocument` interpolated its
  `bodyStyle` straight into `style="…"`, in the one module whose stated rule is
  that every value reaching markup goes through `escapeHtml`. Only a module
  constant is passed today, so nothing was wrong with the output — but a later
  caller deriving a body style from stored data could have closed the attribute
  and opened an event handler, in a same-origin document full of a studio's
  names. Escaping it is free: CSS has no use for any of the five characters,
  and the HTML parser decodes `&#39;` before the CSS parser sees it, so a
  quoted font stack still renders.
- **A doc that named three cases and guarded two.** `digestRecordClause`
  explained why `raised`, `standing` and `unreadable` carry no record clause,
  and its condition tested the latter two. `raised` was excluded only because
  `classifyDigestMovement` never raises a first warning for a project that has
  a record — true, and not a guarantee the nullable `DigestEntry` type makes.
  What the combination would print is "nobody has been told about this yet"
  directly above what the warning on record said: a line arguing with itself.
  The movement is now asked rather than inferred.

The security pass found nothing to report, which is roughly what the day's
shape predicts — there is no authentication in this app until Phase 8, the
route takes no id, and the four reads are the already-public health page's own,
so the preview discloses nothing new. What it did check twice is the right
thing: every interpolation in the HTML renderer goes through `escapeHtml`, the
escaping is single-pass and safe in attribute position, project ids reach an
`href` through `projectPath`'s `encodeURIComponent`, and `?format=` is narrowed
to one of two literals before it is used as a key. Its one below-threshold
note — the C0 controls and U+0085, which `\s` does not match — is fixed above.

`/simplify` ran four passes over the same range. The efficiency pass found
nothing to change: the four reads are already one `Promise.all`, every regex
and record that matters is a module constant, and rendering both halves when
one is served costs tens of microseconds for a guarantee worth far more. What
the other three found, and what was applied:

- `privateResponse` in `lib/http.ts`, so `no-store` and `nosniff` are stated
  once rather than argued at each endpoint. Both existing callers go through
  it, and it puts the two headers on *after* the caller's own, so they cannot
  be replaced by passing the right key.
- `fixtureDigest`, `fixtureReading` and `fixtureLine` in `lib/digest/fixtures.ts`.
  Three test files had written the same lookup-or-throw and five had built the
  same reading — which is the argument `fixtureRow` already makes in that file.
- The verdict and the history joined in the reading rather than by each
  renderer, which is the finding two passes reached independently and the one
  that changed the most code.
- `digestPreviewBody`'s record mapped `html` to `html` and `text` to `text`,
  which is what indexing the rendering already does, with the same compile
  error for a third format.
- `paragraph` now wraps through the same `wrapped` call every other line uses,
  rather than keeping a second copy of the width and the break policy.
- `weeklyDigestFrom` lost the cap no caller passed.

## What the fourth date's reviews found (Day 042)

`/code-review` at high effort over the date's 17 commits found no correctness
bugs and two nits, both fixed. It is worth recording *how* it checked, because
it is more than reading the hunks: it replayed every intermediate commit in a
throwaway worktree to confirm none of them was red, and it fuzzed the new
wrapper against a verbatim reimplementation of the deleted one — 20,000 random
inputs, byte-identical in the no-prefix case, which is what proves `paragraph`
renders the same message it did yesterday. The two nits:

- A test named for the one-character-past-the-width boundary used a
  200-character name, so it took the word-breaking path and never tested the
  boundary. There are now two tests: one that breaks at a space, and one named
  for what it actually does.
- One comment line left at 96 columns by a rename.

`/security-review` found nothing to report, and the reasoning is the same as
the third date's: no authentication yet, the route takes no id, the four reads
are the already-public health page's own. What it checked properly was the
escaping — every value position in `lib/digest/html.ts` goes through
`escapeHtml`, the only raw positions are the tag name and the style attribute,
and both are now literal unions — and the forged-line attack, empirically:
U+000B, U+000C, U+0085, U+2028, U+2029, U+001B and U+009B are all matched by
`WHITESPACE_RUN`, so no stored string carries a break into the text digest.

Two of its sub-threshold notes were real gaps in the date's own new code, and
both are fixed above: the zero-width characters that survive the collapse and
so never reached the fallback, and the bidi controls. A third note — that
`element`'s tag name was still typed `string` while the style beside it had
just been narrowed — is fixed too. The asymmetry was the finding; the tag is
`DigestHtmlTag` now.

The escaping question the reviews kept circling is worth settling in writing,
because the two modules make opposite choices. `htmlDocument` **escapes** the
body style it is handed; `lib/digest/html.ts` **types** the styles it writes.
Both are right where they sit: `htmlDocument` is shared and takes a string from
any caller, so escaping is the only guarantee available to it, while this
module owns a closed record of constants, where the stronger guarantee is
available and costs no bytes — which matters, because escaping `'Segoe UI'`
into `&#39;Segoe UI&#39;` is a change to what lands in an inbox, and a mail
client that reads style attributes with a regular expression may not decode it.
The seam between the two is `styles.page`, which is the one style that *does*
pass through `htmlDocument`; a test now holds it to characters escaping does
not touch, so a message cannot end up with one style encoded and the rest raw.

## What `/simplify` found on the fourth date (Day 042)

Four passes — reuse, simplification, efficiency, altitude — over the date's own
diff. The efficiency pass is the one worth reading as a verdict: nothing to
change. It measured the available micro-optimisation rather than asserting it,
and the number is the point. Hoisting `room()` into a variable refreshed inside
`flush` saves 35µs per rendered digest and dropping the closures saves another
22µs, against four libSQL round trips costing milliseconds each. The second
regex pass `lineText` added costs 4µs per digest, about a thousandth of one
database read. The wrap is fast enough by two orders of magnitude, and `room()`
as a closure reads better than a mutable `available` that has to be remembered
in `flush` — so it stays.

What the other three found, and what was applied:

- **The link lines were laid out by hand.** `entryText` built
  `` `${INDENT}${url}` `` and `footerText` joined `healthUrl` raw, so the one
  place that knew the width did not know about the two lines that must not obey
  it — and the doc above it had just been reworded to claim they were wrapped
  without the break policy, which they were not. Both now go through `wrapped`
  with `breakLongWords: false`. Same bytes, because a URL is one word; the
  difference is that the file's stated invariant is true again, and the next
  change to the wrap cannot look like it covers these and not.
- **`wrapped` takes the options rather than two positional prefixes**, which
  is what let the break policy be stated at a call site in the first place.
  `paragraph` is `wrapped(text)` again.
- **The flatten and the visible-text test are one function in one file.**
  Three of the four passes reached this independently and it is written up
  above: the predicate was in `lib/digest/` and the two regexes it depends on
  were in `lib/text.ts`, and the predicate is only correct downstream of them.
- **`place` is a loop rather than a recursive closure.** The recursive call was
  only ever reached with the current line empty, so it was "flush, then fall
  through" written as a self-call — a reader had to prove it bottoms out before
  they could read the wrap. Checked against the recursive version over 300,000
  random inputs across eleven widths and seven prefixes: no differences.
- **`fixtureEntryReading` in `lib/digest/fixtures.ts`.** Eleven tests across
  two files had written `digestEntryReading(fixtureEntry({…}))`, which is the
  same argument `fixtureDigest` already makes about three. `reading.test.ts`
  keeps writing it out on purpose: `digestEntryReading` is the function under
  test there, and hiding it behind a fixture would hide the call.
  `fixtureReading` grew an optional base URL for the same reason.
- **`linkHtml`'s style is annotated**, being the one attribute outside
  `element`'s narrowing; `element`'s tag name is a union too, that asymmetry
  having been the security pass's note.
- **Three test duplications**, all of them the date's own: a weaker restatement
  of the body-style assertion, a third copy of the unbroken-name wrap, and two
  verbatim copies of the heading-width helpers. The one idea the deleted test
  had — that a character-broken heading still gets the continuation prefix — is
  one line in the test that already covered the rest.
- **The hanging-indent argument is made once**, where the indent is chosen,
  rather than in `WrapOptions` as well.

## What the fifth date's reviews found (Day 042)

`/code-review` at high effort over the date's own range returned one finding,
a nit, and it was the one thing this date had considered and written down as
deferred: with `nothingToList` suppressed for a studio with no projects, the
unconditional `basis` sentence became the only line after "No active
projects." — small print about figures in a message containing none. A second
reader reaching it independently is the argument for doing it rather than
recording it, so it was done. See **What a message with nothing in it says**.

The review cleared, with the checks written out: the `htmlDocument` signature
change against every call site, the trailing newline against anything that
depended on the document ending at `</html>`, the `nothingToList` guard
against `describeDigest`'s own branch on the same field, the empty-list
rendering in both parts, `frame-ancestors` against every framing policy in the
app (there is none), `colorSchemeMeta`'s escaping and placement, and the
equivalence of `640px` to `40rem` and of the longhands to the shorthand.

`/security-review` returned nothing at confidence 8 or above. What it checked
is worth keeping, because the diff is almost entirely in the one module of
this app that builds HTML from strings:

- **The new `colorScheme` value** reaches two double-quoted `content="…"`
  attributes and goes through `escapeHtml` first, so it cannot close the
  attribute; a test pins that. Its only caller passes a module constant.
- **The nullable `basis`** still goes through `escapeHtml` on the non-null
  path — `clauseHtml` does it — and the null path emits the empty string
  rather than the word `null`, in both renderers. The style chosen by the
  ternary beside it comes from the frozen record and is constrained by
  `DigestHtmlStyle`, so it cannot be derived from data.
- **`frame-ancestors 'none'`** is additive and restrictive. It was added for
  the reason `base-uri` and `form-action` are in the policy — `default-src`
  does not cover it — and this app sets no framing policy anywhere else for
  the response to inherit, so without it a whole page of one studio's project
  names, client names and figures was embeddable by any origin.
- **Every interpolation in the touched renderer** was re-read: the only
  unescaped positions are the tag name, the style and the two entity
  constants, all three of them unions over values written in the file.

It also noted, as out of scope rather than as a finding, that the preview
serves a studio's names and figures with no authentication — pre-existing,
untouched by this range, and Phase 8's.

## Left alone deliberately (Day 042)

Eight things the reviews raised that were not changed, with the reason, so the
next run does not have to rediscover the argument. The first of them was
**done** on the fourth date and is kept here, struck through in substance, so
that anybody who read the earlier version does not go looking for it; the last
two were raised on the fifth date, about the HTML part, and both are questions
for whoever first sends this message to a real inbox.

**~~`wrapText` does not know the line it will become.~~** Done on 2026-12-11:
see **The wrapper now owns its prefixes** above. The one part of the old
paragraph that turned out to be wrong is worth keeping: owning the prefixes
does *not* make `breakLongWords` unnecessary, because the break policy is about
whether the text holds an address, which is a fact about the caller's string
and not about the line it lands on. The option stayed, for the reason below.

**`breakLongWords` stays an option even though both production callers pass
`true`.** Dropping it would make breaking the default, and the default is the
one that matters: the next caller to wrap a line holding an address gets a
broken URL, silently, in a message nobody can check. The `false` path is the
safe one, so it is the one that stays the default.

**The portfolio's four reads are now written three times in production.**
`app/health/page.tsx`, `lib/data/project-alerts.ts`'s sweep and the digest
route all issue the same four queries under the same status filter, and the
integration test writes them a fourth time. `lib/digest/build.ts` makes the
claim "the digest is the same judgement the health page shows" *testable*
rather than *true* — the truth of it rests on three call sites agreeing. The
deeper fix is one loader in `lib/data/`, taking an optional `Database` handle,
that all three call. It was left because rewiring the health page is a change
to Day 039's and Day 040's work with no behaviour of its own, and a day that
touches the portfolio's inputs — rates, thresholds, a fifth table — is the
right one to do it in. Whoever reads this on that day: this is the duplication.

**The flattening is called on two fields of one reading, not inside the
layout.** `wrapLines` splits on spaces only, so a function whose contract is
"lines" would return a string holding a newline if a caller handed it one.
Collapsing inside it would make the guarantee unconditional for every caller,
present and future. It was left because the invariant is already held one layer
up, at the only place free text enters a line, and a second collapse on every
wrap is a regex pass per line for a case the reading has already removed. If a
third piece of free text ever reaches a digest line — a deliverable title, a
note, a contact — the cheaper fix is to collapse it there and the deeper one is
`requiredText` at the column, which only trims the ends today.

**A name with nothing visible in it is still creatable, and two other surfaces
still print it.** The digest now refuses to render a blank name, which is the
renderer's own invariant and has to hold whatever the table contains — a column
fix is forward-only, and a renderer that trusts the column prints a blank link
the first time it is wrong. But the row can still be written, and the altitude
pass traced every caller of the two validators and found the change bounded:

- `lib/forms/text.ts`'s `requiredText` is the person-facing half, used by
  `lib/{clients,projects,deliverables,templates}/form.ts` and
  `lib/deliverables/import.ts`. That is the layer where a name of one escape
  character should become "Name is required." rather than a stored row.
- `lib/data/fields.ts`'s `isPresentText` has to move with it, because its own
  doc says it "is the condition the guard throws on, so the two cannot drift".
  Leaving the form stricter than the column is harmless; leaving the column
  stricter than the form turns a field error into a thrown write.
- Every other `requiredText` caller is an id, where "has one visible
  character" is a no-op. The one interesting caller is
  `lib/data/deliverables.ts`'s pre-write check on stored rows, which would
  start *reporting* an invisibly-named row instead of copying it silently —
  which is what that predicate is for.
- Two surfaces print the same names into a `Link` today and have the same empty
  anchor: `app/health/portfolio-table.tsx` for the project and
  `components/client-link.tsx` for the client — and the second is shared, so it
  is every page that lists a client, not only the health page.

It was left because it is a change to every form in the app and to Day 002's
and Day 039's work, with a new error message to phrase, on a day whose
milestone is the digest. `lineText` is the predicate all of them should use,
and it is in `lib/text.ts` rather than in `lib/digest/` for exactly that
reason. Whoever picks this up: the wording is the only open question, and
"Untitled project" is the digest's answer rather than a house style.

**The separator is a character in one renderer and an entity in the other.**
`text.ts` writes `" · "` and `html.ts` writes `" &middot; "`, bound together by
a test in `render.test.ts` that maps one onto the other. The honest critique is
sharper than the duplication: every *value* in the HTML already goes out as a
raw character, so a studio named with an em dash relies on the declared charset
anyway — which means the entity is protecting two strings that need it least.
Both spellings are deliberate, documented and pinned by the parity test, and
changing either is a change to what lands in an inbox rather than a cleanup. It
is the right question for the day that sends the digest, against a real client.

**The typography is declared on a parent and inherited by the paragraphs.**
Every text style in `DIGEST_HTML_STYLES` carries margins and sometimes a
colour; the family, the size and the line height are declared once, on the
`body` div, and the `<p>`, `<li>`, `<h1>` and `<a>` elements under it inherit
them. Word-based Outlook is documented as resetting font properties on block
elements rather than inheriting them, which is why email developers put font
declarations on every `<td>` — and if that is true here, the message arrives in
that one client as the reader's default serif with the app's margins. The three
rules the fifth date did fix are ones where the mechanism is certain: a unit
that cannot be resolved, a shorthand that is not in the supported list, a
missing declaration. This one is a claim about inheritance that could not be
established without the client in front of it, and getting it wrong costs the
family, size and line height repeated on eleven styles in a record whose point
is that the house style is one object to read. The way to settle it is to send
the message to an Outlook account and look, which is the day that sends it.

**The inbox preview line repeats the subject.** A mail client's message list
shows the subject and then the first text in the body, and the first text in
this body is `DIGEST_TITLE` — the same words the subject opens with. So the
one line a reader sees before deciding to open is spent saying the name of the
message twice, when the sentence worth putting there is the summary: "5 at
risk, 1 newly flagged, 1 recovered". The standard answer is a preheader, a
block of text at the top of the body hidden with `display:none;max-height:0`,
and the reason it was not done is that hidden text is the one thing in this
message a screen reader would read twice — the summary is already a paragraph
three lines down. It is a real improvement with a real cost and no way to
judge either without a client, so it belongs with the one above it.

Also noted and out of scope: `formatCents` builds a fresh `Intl.NumberFormat`
on every call, which is about a millisecond per digest and the dominant CPU
cost of rendering one — noise beside four libSQL round trips, and pre-existing
in `lib/money.ts`, where the health page pays it on more cells than this.

## Day 042 came up a sixth time, and this date read a full message

The box in `ROADMAP.md` was still unticked on 2026-12-13, so the workflow
picked Day 042 for a sixth date. `npm run verify` was green on arrival — 224
files, 5814 tests — and the milestone was whole, as it has been since the
second date: both renderers, the reading they share, `renderDigest`, the
response and its headers, the route handler at `/digest/preview`, and the
panel on the health page that links both renderings.

What this date did that none before it had done is **print a populated
message and read it**. The fifth date ran the route, which was the first time
anybody had, and what came back was a studio with no projects — so what it
found were the two sentences an empty studio should not be sent. Nobody had
looked at six entries with figures on them. This date rendered the fixture
studio both ways and read every line of it, then seeded a local database with
four engagements, ran `npm run build` and `next start` against it, and read
what `curl` returned from both formats.

Three things came out of looking, and none of them is visible in a test that
asserts a substring is present:

**The 78 columns were counted in code units.** `wrapLines` measured a line
with `String.prototype.length`, which is the right answer for Latin and wrong
twice over for anything else: an ideograph is one code unit and two columns, a
combining accent is one unit and none, and a decomposed Hangul syllable is
three units and two columns. So a studio with Japanese client names had every
heading measured at half its width and went out at up to 150 columns — the
exact failure the 78 exists to prevent, in the half of the message that cannot
reflow. `characterWidth` and `textWidth` now answer in columns, `wrapLines`
fills and breaks by them, and `lineRoom` measures the prefix the same way.
The width table is deliberately conservative and the direction of its error is
written down: a wide character outside it is counted as one column, which is
the error every line made before.

**The HTML part did not break a word the text part breaks.** A project name
may be 120 characters and nothing requires a space in one. `wrapLines` breaks
exactly that name, because a plain-text line that overruns stays overrun;
the HTML part left it to a client, and a word wider than its container does
not wrap — it runs out of the 640px frame with a horizontal scrollbar or a
clipped line behind it. `word-wrap:break-word;overflow-wrap:break-word;` is
now on the body style, in both spellings for the reason the colour scheme is
in two metas, and `render.test.ts` holds the two parts to answering for the
same name in the two ways their media allow.

**A first warning said twice that nobody had been told.** An entry read
"Flagged for the first time, so nobody has been told about it yet." and then
"Not reported before." — one fact at one resolution, on every line of its
kind, in both parts. `raised` is exactly the movement with no record, so the
second sentence was unconditional rather than occasional. The reading drops
it; `DigestEntryReading.history` is nullable now and the HTML part prints it
through the same path as the record and the caveat. `NOT_REPORTED_BEFORE`
stays in `words.ts`, because `describeDigestHistory` is a function about a
count and nought is an answer it should have, but no digest line asks for it
and both doc comments now say so.

## No milestone sends this message (Day 042, sixth date)

Three of the deferrals below are conditioned on "the day that sends the
digest, against a real client" — the separator written as a character in one
renderer and an entity in the other, the typography declared on a parent and
inherited by the paragraphs, and the preheader that would stop the inbox
preview line repeating the subject. Whoever wrote them assumed such a day was
coming.

It is not. `grep -i 'digest\|email\|mail\|send' ROADMAP.md` matches Day 041,
Day 042 and one invoice milestone, and nothing in Phases 5 to 10 sends
anything. The preview route is this message's only destination in the hundred
days as planned.

That does not make the three decidable. Each is a claim about what a mail
client does with markup — whether Word resets inherited font properties on
block elements, whether a client that ignores a declared charset mangles a
middot, whether a hidden preheader is read twice by a screen reader — and the
way to settle any of them is to send the message to that client and look,
which no amount of reading the code substitutes for. What changes is the
shape of the question: it is no longer "wait for the day that sends it" but
"these are open against a real inbox, and nothing in this plan opens one".

The three CSS rules the fifth date did fix are the ones where the mechanism is
certain rather than client-dependent — a unit that cannot be resolved, a
shorthand that is not in the supported list, a missing declaration — and the
break this date added is a fourth of the same kind: a word wider than its
container does not wrap, in every renderer, which is why it could be fixed
without an inbox to check it in.

## What running it against a seeded studio confirmed (Day 042, sixth date)

`npm run db:migrate` against the local file database, four engagements written
through the data layer — two over scope with no record, one worse than a
warning on record, one healthy, one named with 120 characters and no space in
it, two clients named in Japanese — then `npm run build` and `next start`, and
`curl` at both formats. What it settled, beyond the three things above:

- Both formats answer **200** with exactly the headers `response.ts` claims:
  `cache-control: no-store`, `x-content-type-options: nosniff`, the five-
  directive policy, and `content-type: text/html; charset=utf-8` and
  `text/plain; charset=utf-8` respectively.
- `?format=nonsense` answers **200 with the HTML part**, which is
  `parseDigestFormat` falling back as it is documented to.
- The served text part holds 78 columns, measured in columns rather than
  characters by a script outside this repo that reimplements the table — so
  the measurement was checked against something other than itself.
- The break declaration appears **once** in the served document, which is the
  claim the style test makes about the record read back off the wire.
- The 120-character name is broken across two lines in the text part and whole
  in the HTML part, which is the parity test's claim end to end.
- The health page serves both links, `/digest/preview` and
  `/digest/preview?format=text`.

One thing worth knowing for whoever runs it next: `next start` serves the
*built* output, so a change made after `npm run build` is not in what `curl`
returns. The first reading of this date's output showed the old behaviour and
looked like a bug in the fix. Rebuild, and check the port is not still held by
the previous server — a `next start` that loses the port logs `EADDRINUSE` and
exits while the old one keeps answering.

## Day 042 came up a seventh time, and this date read the message it serves

The box in `ROADMAP.md` was still unticked on 2026-12-16, so the workflow
picked Day 042 for a seventh date. `npm run verify` was green on arrival — 224
files, 5849 tests — and the milestone was whole, as it has been since the
second date.

The sixth date found what it found by printing a populated message and reading
it. This date did the same thing a level down: it read the message *as a
client lays it out*, which is a different question from whether the right
words are in it. Three things came out of that, and a fourth out of fixing the
third. None of them is visible in a test that asserts a substring is present,
and all four are about a name somebody typed rather than about a word this app
chose.

**A break fell inside a glyph when a joiner was holding it together.** The
sixth date made `wrapLines` break between *characters* so a Hangul syllable or
an Indic one was never cut in half. A character is the wrong unit twice over:
a family emoji is three pictographs and two zero-width joiners, a flag is two
regional indicators, an emoji and its skin tone are two code points — and all
of them are one thing on the page. A project named with ten families went out
as a man at the end of one line and a woman and a girl at the start of the
next, which is exactly the mangling the character-by-character walk was
written to avoid. `graphemes` is `Intl.Segmenter` at grapheme granularity, and
the break now falls between clusters. `ATTACHES_TO_PREVIOUS` went with it: the
segmenter binds a mark to its base and knows the rest of UAX #29 besides, and
a regular expression over three combining categories re-implemented from the
inside of a text module is how a wrap comes to be subtly wrong about one
script nobody tests in.

**A star and a tick were measured at one column and drawn in two.** The width
table is the East Asian Wide blocks, and the symbols a studio actually types —
`⭐`, `✅`, `❗`, `⚡`, `⬛` — are scattered through the symbol and dingbat
blocks among characters that are genuinely one column, so there is no range to
write them out as. `\p{Emoji_Presentation}` is the question Unicode answers and
JavaScript supports, which is why it is asked rather than approximated.
Regional indicators are carved out at one column each: they have the property,
they are only ever written in pairs, and the pair is one flag two columns
wide. The presentation *selector* is a cluster's question rather than a
character's — `⚠` is one column and `⚠️` is two — so `clusterWidth` answers it,
and `textWidth` is the sum of clusters rather than of characters.

**A separator was left to open a line.** Read at 78 columns, a heading whose
project name ends two columns short of the width put the middot at the head of
the continuation: `    · Portside Developments Limited`, four spaces of indent
and a bullet, under a line that looked finished. Reachable at exactly two name
lengths in every hundred, in the half of the message that cannot reflow — and
in the HTML part at every window width a client cares to be. Both separators
now carry a no-break space in front of them, `&nbsp;` in the HTML part for the
reason the middot is an entity there.

**Which the wrapper did not honour.** Binding with a no-break space only works
if the wrapper agrees, and it did not: the break policy walked clusters and
would cut at U+00A0 as readily as anywhere else, so a 73-character name still
left the middot opening a line. `unbreakablePieces` is the fix — a word as the
pieces a break may fall *between*, which is not the same as its clusters —
and a sweep of every name length from 1 to 120, in two shapes, is in
`text.test.ts` because one length is one point on a curve and every failure
here was at a boundary.

## What a figure's label is now bound to (Day 042, seventh date)

The HTML part puts all six figures on one wrapping line, which is deliberate:
markup reflows and plain text does not, so breaking at three the way the text
part does would put a hard break in the middle of a row on a wide screen. What
nobody had looked at is where a client *does* break it. At phone width it
breaks between twelve words, including between "Burned" and the figure it is
the label for — a label at the end of one line and a number at the start of
the next, in a row whose whole point is that no number in it is unlabelled.

`figureHtml` binds the two with `&nbsp;` now, so a client breaks the row at
the middots, which is where the author put the seams. The text part does not
need it and does not get it: three figures of the largest sums this app can
hold come to 75 columns including the indent, so `FIGURES_PER_LINE` already
guarantees by arithmetic what a client's window has no arithmetic to do about.
That is the one character of a figure the two parts deliberately spell
differently, and `render.test.ts` holds each part to its own spelling rather
than comparing one against the other.

## What running it against a seeded studio confirmed (Day 042, seventh date)

`npm run db:migrate` against the local file database, five engagements written
through the data layer — one named in 73 characters with no space in it, one
in Japanese for a client named in Japanese, one holding a star, a selector-ed
warning sign and a family emoji, one two-word name built to land two columns
short of the width — then `npm run build`, `next start`, and `curl` at both
formats. What it settled:

- Both formats answer **200** with the headers `response.ts` claims, and
  `?format=nonsense` answers 200 with the HTML part, which is
  `parseDigestFormat` falling back as documented.
- The served text part's **widest line is exactly 78 columns** — measured by a
  script outside this repo that reimplements the width table, the emoji
  presentation property and the cluster walk, so the measurement was checked
  against something other than itself. No line opens with a separator, no line
  ends in whitespace, and the file ends in exactly one newline.
- There are **24 no-break spaces** in the served message: four entries, each
  with a heading dash, a heading middot and four figure separators. Every one
  of them is the renderer's. A name cannot carry one in, because `lineText`
  collapses `\s` and U+00A0 is in it.
- The served HTML document contains **thirteen tag names** and no others, and
  `onload=` appears in it only as `onload=&quot;` — which is the same claim the
  new whole-document test makes, confirmed on the wire.
- The health page serves both links, and the emoji name arrives whole in the
  HTML part and broken between glyphs in the text part.

One thing worth knowing for whoever runs it next, beyond the sixth date's note
about rebuilding: the test that counted the document's tags passed with
`strong` missing from its list, because the hostile fixture's movement is a
standing warning and only a *development* is set in bold. Reading the served
document is what found it. A test that enumerates what a renderer writes has
to be built from an input that exercises every branch, or it enumerates the
subset the fixture happened to reach.

## What the seventh date's reviews found (Day 042)

`/code-review high` over the whole range raised four, two of them real:

- **`clusterWidth` read the presentation selector off the whole cluster**,
  which short-circuited the rule directly above it. A rainbow flag is a white
  flag *with* a selector joined to a rainbow, so the short-circuit answered two
  columns for a pair a client that cannot compose the sequence draws in four —
  an under-count, which is the one direction this module's own policy says it
  does not err in. The selector is now asked of each joined part and the parts
  are summed, so `👨‍👩‍👧` is six, `🏳️‍🌈` is four, and `⚠️` is still two.
- **The break path segmented every word three times.** `unbreakablePieces`
  walked the clusters and summed their widths, handed back the strings alone,
  and the caller measured each piece again; `lineRoom` re-measured the prefix
  per piece on top of that. The pieces now carry the number that was already
  added up, and each prefix is measured once per wrap. A fixture digest renders
  in 2.7ms rather than 3.6ms, which is not why it was done.

The third was the emoji modifiers: `\p{Emoji_Presentation}` matches the skin
tones, so a thumb and a tone measure four columns where a client that composes
them draws two. That one was **kept**, because it is the same arithmetic the
joined sequences get and for the same stated reason — the narrower of the two
drawings is the one that overruns somebody's line — and the cost of being
wrong this way is a name that wraps earlier than it had to. It is written down
in `clusterWidth` now rather than left as a consequence nobody declared. The
fourth was a doc comment reflowed past the file's own column, fixed in place.

`/security-review` found nothing at its bar. What it checked is worth
recording, because this day's surface is the one that most looks like it
should have something: every interpolation in `html.ts` still goes through
`escapeHtml` and the three new strings are module constants in content
position; `lineText` — the one door free text enters a line by — is untouched,
and U+00A0 is inside its `\s`, so the binding rule only ever sees separators
the renderer itself wrote; and the cluster walk is a partition, so no
character is dropped, duplicated or reordered on the way through the wrapper.

## Left alone deliberately (Day 042, seventh date)

Four more, with the reason, so the next run does not have to rediscover the
argument. The eight from the earlier dates stand as written; three of those
are still open against a real inbox and nothing in the roadmap opens one.

**Japanese punctuation can still open a line.** A line in CJK breaks between
ideographs because there are no spaces, and the kinsoku rules say a line may
not *begin* with `、`, `。` or a closing bracket, nor end with an opening one.
`wrapLines` knows nothing about them, so a Japanese project name with a comma
in it can put the comma at the head of a line. It was left because it is a
typographic nicety rather than a mangling — nothing is unreadable, nothing is
forged, and the reader can see what the line says — where the four things this
date did fix are each a glyph cut in half or a line that reads as something
nobody wrote. The place for it is `unbreakablePieces`, which is already the
function that answers "where may a break fall", and the rule is the mirror of
the no-break space: a cluster that may not open a line is bound to the one in
front of it.

**`linkHtml` does not look at the scheme.** It escapes the address, which stops
a value ending the attribute, and says nothing about `javascript:`. Every
address in the message is built by `digestProjectUrl` or `digestHealthUrl` out
of a rooted path and a base URL, and the base URL is configuration — the
preview route passes the empty string, and nothing else calls a renderer. So
the hole needs a caller that does not exist, handing a renderer a base nobody
configured. It was left because a guard would be a renderer refusing to render
rather than a validator refusing a bad value, and the layer that should refuse
it is whatever first reads an origin out of the environment. Whoever writes
that: this is the function that trusts you.

**A combining mark with no base can now open a line.** The regular expression
the cluster walk replaced prevented it; the segmenter treats a base-less mark
as a degenerate cluster of its own, so a name beginning with one can start a
line with a dotted circle. Left because a mark with nothing to attach to is a
dotted circle wherever it lands — the old rule moved it to the end of the
previous line, which is the same glyph one line up.

**The subject's middot is not the renderers'.** `digestSubject` writes `" · "`
with an ordinary space while both renderers now bind theirs. That is in the
doc comment as of this date rather than in anybody's head: a subject goes in a
header a client truncates rather than wraps, so there is no break to prevent
and a no-break space is a character an encoder has to deal with for nothing.

## Day 043 ran over two dates

Day 043 — scope creep attribution, the ranking of which deliverables consumed
the overage — was built on 2026-12-17 in 68 commits (`6a224f3..be69aa8`): the
variance split, `lib/overage/{lines,rank,attribution}.ts`, the words in
`lib/projects/overage.ts`, the table and panel, and the wiring into the time
tab. That run ended before the workflow ticked the box, so 2026-12-18 picked
Day 043 up again and found it delivered, with `npm run verify` green.

As on **Day 013**, rather than rebuild it or pad the history, 2026-12-18
audited what was there: `/code-review` over the whole milestone diff, a
four-angle `/simplify` pass, and the first render of the panel against a real
database. So Day 043's history is spread across two dates, and the second is
short on purpose.

## What the Day 043 audit changed

Two findings about what the panel *claims*, which is the part of this feature
that can be wrong without any test noticing:

- The stray-time caveat said the rollup's logged total was the only figure on
  the tab still counting time attributed to a deliverable the page does not
  have. The rollup's figure against the estimate is that total less the scope
  list's sizing, so it carries those minutes too — a reader reconciling the two
  panels on the sentence's word would have found this one short by exactly the
  figure they were warned about. The correction then over-corrected, naming the
  stray minutes as the reason those two totals exceed their own rows; the hours
  against no deliverable are outside the rows for the same reason and are
  ordinarily the larger half.
- Nothing held the ranked row of a line sized below zero to printing the
  estimate that put it there. That cell is the evidence the backwards-estimate
  caveat sends a reader to the scope list to check.

The rest was surface: the empty-bucket wording the figure gate already made
unreachable, a `describeOverBy` that only forwarded to `formatMinutes`, a
one-use `Pick` type, and four strings that two panels each held a copy of
(`AGAINST_NO_DELIVERABLE_LABEL`, `RATE_UNKNOWN_TAIL`, `READ_A_MOMENT_APART`,
`describeStrayMinutes`). `overageRows` replaced the panel's own row mapping,
which was the one place a row could have been priced at a rate the lines were
not valued at.

**The panel rendered byte-identical before and after all of it**, against a
migrated database with a seeded overage — which is how a pass like this should
end.

## What the Day 043 audit left, and why

- **A general `shareOf(part, whole)`.** `overageShare` is the fourth copy of
  one rule — `consumedShare` (`lib/burn.ts`), `loggedShare`
  (`lib/time/rollup.ts`), `deliveredShare` (`lib/scope.ts`) — and the first
  written generically, so the name is wrong at half its call sites
  (`accountedShare` is not a share of an overage). Unifying them touches three
  tested modules outside this milestone. Whoever does it: the rule to document
  once is "null is an absence, nought is a measurement".
- **The scope counts on `ProjectRollup`.** `lineCount`, `unestimatedCount` and
  `negativeEstimateCount` now have three routes — `ScopeSummary` carries them,
  the rollup's words recompute one inline, and `attributeOverage` computes all
  three. `allDelivered` is the precedent for carrying them on the rollup.
- **Derived figures as fields on `OverageAttribution`.** `BurnSummary` and
  `ScopeSummary` both carry theirs, and `unaccountedMinutes`,
  `accountedShare` and `reconciledVarianceMinutes` are functions over the
  record instead. Deliberate here: every one of them derives from the buckets,
  so a test fixture that overrides a bucket cannot leave a stale total behind
  it — which is exactly what fields would allow.
- **`OverageRow.share` stays nullable** though `rankOverage` guarantees a
  positive denominator. The nullability is real one layer down on
  `OverageLine`, which is built for every line before the filter runs;
  narrowing the row would need an assertion rather than a type.
- **`isUnrated(rate)`.** `rate.source === "none"` is spelled out six times
  across the burn and overage words, deliberately not `!hasRate` — a rate
  overridden to nought *is* a rate. The predicate belongs in `lib/rates.ts`
  beside `hasRate` and `isNegativeRate`, and converting all six sites is a
  change to the burn panel, which is not this milestone.
- **`formatCents` builds an `Intl.NumberFormat` per call** — about 21µs a cell,
  so roughly 0.9ms for a forty-row table. Pre-existing, and the fix is a
  module-scope cache in `lib/money.ts`.
