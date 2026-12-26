# La Ronda (version round)

> Status: being built on `feat/version-round`, **off** (`VITE_FEATURE_ROUND`, or `?round=1` for one tab,
> on top of `?preview=pricing`). Types: `src/lib/workspace/round/types.ts`.

**Promise.** Drop the version. In two minutes, everybody knows what is theirs. Two minutes is a goal we
measure (`Round.timings`), never a claim in the interface.

## Rules that decide every doubt

1. What could not be compared is said, and never counts as fixed or as unchanged.
2. A problem whose element was deleted is `gone`, not `fixed`.
   And it is `fixed` only while the check still looks at that element (`round/asked.ts`): exported as another class, or out of what a requirement is about, it is `unknown` (`not-asked`).
3. A round suggests; a person decides. The one thing done alone: an issue **a round** resolved
   (`Event.via === 'round'`) whose problem is back is opened again. What a person closed or resolved by
   hand is never touched: at most it is suggested.
4. Nothing leaves the browser.
5. A round is derived data. It can be made again from the two files; losing it loses no work. Saved
   projects, deliveries and issues only gain optional fields.
6. At most one question on the way in, and at most two actions from the drop to the round.

## Pieces and owners

| Owner | Files |
|---|---|
| Contract (coordinator) | `round/types.ts`, `round/flag.ts`, `projects/model.ts`, `issues/model.ts`, `issues/follow-up.ts`, `compare/revision-*.ts`, this document |
| A · logic | everything else in `src/lib/workspace/round/`, `projects/check.ts`, `projects/deliver.ts`, their tests |
| B · screens | `src/components/workspace/sections/round/` except `viewer/`, `WorkspacePreview.tsx`, `registry.ts`, `RealProjects.tsx`, `Overview.tsx`, `search/` |
| C · 3D and papers | `src/components/workspace/sections/round/viewer/`, `src/lib/workspace/round-send/`, `src/lib/workspace/round-clash/` |

## Disciplines

A project can hold several chains of versions, one per discipline: `Delivery.stream` (`'S'`, `'M'`…, the codes
of `lib/federation.ts`). Absent = the project's own chain, which is every delivery saved before this
feature: it stays one chain whatever its file names say. `previous()` and `latestIn()` work inside a chain.

## What A gives (all in `src/lib/workspace/round/`)

```ts
// facts.ts — from the text of the file, no engine, milliseconds
readFacts(file: { name: string; bytes: Uint8Array; sha256: string }): FileFacts
// intake.ts — pure
proposeIntake(projects: readonly Project[], f: FileFacts, known?: ReadonlyMap<string /*delivery id*/, ReadonlySet<string>>): IntakeProposal
// compute.ts — pure
interface RoundSide { delivery: Delivery; findings: StoredIssue[] | null; snapshot: ModelSnapshot | null }
buildRound(i: { project: Project; from: RoundSide | null; to: RoundSide; failure?: CompareFailure; detail?: string; issues: readonly Issue[]; at?: string; timings: RoundTimings }): Round
// issues.ts — pure
decide(issue: Issue, p: IssueProposal, what: 'resolved' | 'reopened' | 'kept', by: string, label: string, at?: string): Issue
autoReopen(issues: readonly Issue[], r: Round, label: string, at?: string): { issues: Issue[]; reopened: string[] }
// store.ts — IndexedDB `ifc-workspace-rounds`, stores rounds / snapshots / shots
getRound(id): Promise<Round | null>; putRound(r): Promise<boolean>; useRound(id): Round | null | 'loading'
changeRound(id, f: (r: Round) => Round): Promise<boolean>
getSnapshot(deliveryId): Promise<ModelSnapshot | null>; putSnapshot(deliveryId, s): Promise<boolean>
putShot(key, jpegDataUrl): Promise<boolean>; getShots(keys): Promise<Record<string, string>>
dropRounds(deliveryIds): Promise<void>
// prepare.ts — the only one with side effects
type Step = 'read' | 'rules' | 'ids' | 'model' | 'before' | 'compare'
openFile(file: File, signal?): Promise<Opened>          // hash + facts + proposal; throws NotIfcError
prepareRound(o: { opened: Opened; to: { projectId: string; stream: string; discipline?: string } | { newProject: ProjectInput; discipline?: string }; by: string; droppedAt: number; signal?; onStep?: (s: Step, pct: number) => void; ruleTitle?: (r: string) => string }): Promise<PrepareResult>
makeRound(projectId: string, deliveryId: string, o?: { signal?; onStep? }): Promise<Round | null>   // for deliveries that have none, or again
type PrepareResult = { ok: true; projectId: string; delivery: Delivery; round: Round; kept: boolean } | { ok: false; why: 'twin' | 'gone' | 'no-room' | 'stopped'; label?: string; projectId?: string; deliveryId?: string }
```

## What C gives (`src/components/workspace/sections/round/viewer/`)

```tsx
export interface RoundTarget { now: string[]; before: string[] }       // GlobalIds in each version
export interface RoundViewerHandle { shoot(t: RoundTarget): Promise<{ before?: string; after?: string }> }  // JPEG data URLs, same camera
export default function RoundViewer(p: {
  before: { file: CdeFile; label: string } | null; after: { file: CdeFile; label: string } | null
  target: RoundTarget | null; side: 'before' | 'after'; onSide: (s: 'before' | 'after') => void
  shift: [number, number, number] | null                                // Round.model.originShift
  className?: string; onReady?: () => void; ref: RoundViewerHandle
}): JSX.Element
```

The version before is loaded only when somebody asks for it or for a picture.

---

# Second delivery: clashes by cause, cost, and sending (points 3, 4 and 6)

Same switch, same rules. Types: `round-clash/types.ts`, `round-send/types.ts`, `round/cost-types.ts`.

**Honesty, again.** "0 clashes" is said only with what was measured beside it. An amount is an estimate with the user's own prices; what has no price or no volume is counted and named. `clash/cost.ts` (invented weights) is not used.

## Owners

| Who | Files |
|---|---|
| C | `src/lib/workspace/round-clash/`, `src/workers/round-clash.worker.ts`, `sections/round/viewer/` |
| A | `src/lib/workspace/round-send/`, `src/lib/workspace/round/cost.ts`, `Project.prices` in `projects/model.ts` |
| B | the screens in `sections/round/`, the public page of the link, navigation |

## C gives

```ts
// round-clash/run.ts — reads the kept file of the latest delivery of each chain
export function runRoundClash(i: { project: Project; deliveryId: string; signal?: AbortSignal; onProgress?: (p: { step: 'read' | 'cross' | 'group'; pct: number; name?: string }) => void }): Promise<ClashRun>
export function loadClashRun(deliveryId: string): Promise<ClashRun | null>   // IndexedDB
export function dropClashRuns(deliveryIds: readonly string[]): Promise<void>
// round-clash/causes.ts — pure
export function causesOf(clashes: readonly RoundClash[], sides: readonly ClashSide[]): ClashCause[]
```
The viewer shows two elements of two different models for a clash (`RoundTarget` grows an optional second element, or a second component: C decides).

## A gives

```ts
// round/cost.ts — pure
export function costOf(rows: readonly QuantityRow[], prices: PriceList | undefined): Cost
// round-send/send.ts — pure
export function toAssign(i: { project: Project; round: Round; issues: readonly Issue[] }): ToAssign[]
export function assign(i: { project: Project; delivery: Delivery; findings: readonly StoredIssue[]; round: Round; issues: readonly Issue[]; rule: string; who: string; title: string; due?: string | null }): Draft   // for issues/store, only the elements that are new
export function parcels(i: { project: Project; round: Round; issues: readonly Issue[]; today?: string }): Parcel[]   // every open issue of the project, in all its disciplines
// round-send/parts.ts
export function partsBcf(parcels: readonly Parcel[], i: { project: Project; delivery: Delivery; nobody: string; round?: Round | null }): Promise<Array<{ who: string; name: string; blob: Blob }>>
// round-send/link.ts — pure
export function sheetOf(parcel: Parcel, i: { project: Project; delivery: Delivery; by: string; round?: Round | null }): LinkSheet   // with the round, the identifiers of the newest file
export function packSheet(s: LinkSheet): Promise<string>      // gzip + base64url, never longer than MAX_LINK: drops details, then issues, and says how many
// round-send/link-open.ts — all the public page needs, apart so it stays small
export function openSheet(packed: string): Promise<LinkSheet | null>   // null for anything damaged; every field checked and cut to length
// round-send/minutes.ts — pure
export interface MinutesData { … }  // what the minutes say, without words: version, counts by state, model changes, quantities and cost, clashes and causes, issues closed / open by person, what was not compared
export function minutesData(i: { project: Project; delivery: Delivery; from: Delivery | null; round: Round; issues: readonly Issue[]; clashes: ClashRun | null; withCost?: boolean; withPeople?: boolean }): MinutesData   // both off unless the sender asks
```

## The link

Projects live in this browser, so a normal address would open nothing for anybody else. The sheet of one person travels inside the link, after the `#`: browsers never send that part to a server. It opens at `/round/#l=…` (`/r/` was already the validation report), a page of its own without React, analytics or any request but its own files. It shows the list, offers to copy an answer, and says that whoever sent the link wrote it. Whoever has the link can read it: the screen says so before copying.

# The menu (point 7)

With the switch on the menu is Today, Projects and Team. Every other section stays in the search, in "All tools" and, when it belongs to a project, inside the project. `round-menu.test.tsx` fails when a section cannot be reached. With the switch off the menu is the one before.

# Issues made from clashes

They carry `clash` and not `origin`: no version closes them by itself. Until somebody looks for clashes with the new version they wait, together, in one line of the round (`not-searched`). A search (`round-clash/run.ts`) then answers for the last version of every discipline (`follow.ts` decides, `settle.ts` writes): the proposals go to `Round.proposals`, where the others are, with the same buttons, the same undo and the same line in Today.

- "Solve it" needs every clash gone in a search that could have found it, with both elements in their files and with a shape. A deleted element is said as deleted. A missing file or version, an element without a shape, an id that is not matched for sure, models that do not meet or a list that was cut: a person looks, with the reason (`ClashWhy`).
- A later version of either discipline leaves the proposal out of date: `upToDate` hides it until the next search.
- `noShape` counts every element built without a shape, wherever it hangs from. A whole is measured in its parts, and a part in the shape of its whole.

# An issue asks only when there is something to decide

While an element of an issue still fails, the issue is simply open. It proposes to close when all are fixed, and asks when none fails any more but some were deleted or could not be compared.

# When a round stops being true

A round compares a version with the one before it. `round/stale.ts` (pure) says when that is no longer so: `isStale(project, round)`. Deleting a version or moving it makes it happen. Then:

- the round page shows no numbers and compares again by itself, once; if it cannot, it says so and offers the button;
- the minutes, the link and the BCF refuse (`mustBeCurrent`), and Today says what the round needs instead of its numbers;
- `Delivery.recount` marks a version whose new and fixed are not known until it is compared: the table shows a dash.

The next one is made again by `sections/round/again.ts`, apart from the queue of dropped files, which opens what it finishes.

# A version of another building

```ts
// round/separate.ts — takes a version, and the ones after it that go with it, out of a chain they do not belong to
separate(projectId, deliveryId, o?: { to?: string; facts?; signal?; onStep?; remake? }): Promise<Separated>
undoSeparate(projectId /* the one they went to */, o?): Promise<Undone>     // refused ('changed') when either project has another version or the new one was edited
finishSeparation(projectId, o?): Promise<boolean>                            // ends what a full disk or a closed tab cut short
versionsTogether(project, deliveryId): Promise<Delivery[]>                   // what would move, for the words of the button
```

The versions change project in one write of the project list, and the record of the move (`Project.split`) goes in that same write. Everything else is then put where its version is now, not by a list of steps: any of it can fail, any tab can finish it, and going back is the same work the other way. Delivery ids never change. `Round.sameProject` is a person saying that it is not another building: nobody asks again.

---

# Nothing that was said to be saved is lost

Files: `lib/workspace/keep/` (`keep.ts`, `merge.ts`, `state.ts`). For everybody, with the switch on or off: the fault was there before La Ronda.

**Why.** Projects, the tree of Files, tasks, scenes, rules and the log of the gate are text in localStorage. Chrome writes it to the disk seconds or minutes later, so a browser that dies takes it along, while everything in IndexedDB survives without an owner.

**The copy.** Each change of one of those texts (`KEPT`) is also written, whole, in IndexedDB with `durability: 'strict'`: a row `#kept:<key>` of the store `issues` of `ifc-workspace-projects`. In that store and not in one of its own because yesterday's app also erases it with "delete everything in this browser", and its other rows go by the id of a delivery, so nobody meets it. localStorage stays the truth on screen: reading is synchronous, and the `storage` event works as always. "It is ready" is only said once the copy is on the disk (`kept()`).

**What names a state.** Next to each text, `<key>#kept` says `<n>.<hash>`: a number that grows with each change, and the hash of the text it belongs to. Its *sign* is that mark, or, when the mark is not of that text (an older app wrote it, or a hand), mark + hash of the text. The row keeps the text, its sign and `past`: the signs of the last 500 states it comes from. The number is there so that adding something and taking it away is not the state from before.

**The rule when the workspace opens** (`recover()`, before anything is drawn, 3 seconds at most):

| localStorage | The copy | What holds |
|---|---|---|
| the same sign | | nothing to do |
| a sign that is in `past` | | the browser went back in time: the copy |
| there is no text | there is one | the copy: nothing in the app takes the text away without the copy |
| cannot be read | can be read | the copy; what could not be read is kept apart, and it is said |
| cannot be read | there is none | it is kept apart, it is said, and it can be downloaded. Never written over |
| any other sign | | localStorage: it has something the copy has not seen (an older app, a copy that did not fit), and the copy is written again |

So what was deleted does not come back: deleting is one more change, with its own sign. Either the copy has it, or localStorage has a sign the copy does not know, and localStorage holds.

**The rule when it is written** (one transaction, after the change is in localStorage). The change started from a state. If the copy has already gone past that state, somebody else changed it meanwhile (two tabs at once, or a change made before `recover()` ended): the two are joined, three ways, against the state both started from (`join3`): what one of them added stays, what one of them deleted goes, and where both changed the same field the last one holds. The joined text goes to both places.

**What it does not cover.** An older app that writes over a text that had gone back in time: its change holds, and what only the copy had is lost. No room for the copy: the text is saved as it always was, and a browser that dies in the next seconds can still take it. The lists `ifc-ws-*` and the client pages have no copy.

**What is missing is said by name.** `state.ts` answers what this browser has of a version: its file, its problems, what was read of the model. `lacks()` is asked when it is shown, never remembered.
- A version whose list of problems cannot be saved does not come in. One whose file cannot be kept does, and says so.
- The same file dropped again on a version that lacks something is not "you already have it": it completes it (`completeVersion()`), without a new version.
- A version without a round whose list was here and is not any more is `lost`, not "never compared": its round page asks for its file. When all have lost it and there is no issue, no round and no file either, this browser was cleared (`isCleared()`): no "0 open issues", it is said over every page, and a backup brings back what it has. A full copy also brings back the files that are in the tree without their contents.
- `keepFile()` writes the contents first and reads the tree after, and a screen that saves the tree it had read (`save(next, from)`) is joined with what is stored: two tabs at once never drop each other's files.
- A backup says what it could not read (`Backup.missing`), is not counted as a copy, and restoring it takes nothing away.

---

# Batch 2: from "what changed" to "what do I do now"

Brief: `/home/joel/joel/ronda-avances/SEGUNDA-TANDA.md`. State: `VERSION_ROUND_STATE.md`. Types: `src/lib/workspace/decide/types.ts`. When two things pull apart: truth, then never losing work, then clarity, speed, beauty, number of functions.

## A. Decisions with memory

1. A decision is taken by a person and cannot be worked out again. It never lives inside `Round` or `ClashRun`. `IssueProposal.done` stays as it is (saved rounds have it); new decisions go to the log.
2. **The log only grows.** IndexedDB `ifc-workspace-decisions`, store `decisions` (key `id`, index `projectId`). Nothing edits or deletes a line, except deleting the whole project. Undo is a line of its own. What holds about a thing is read from the lines about it, the newest first (`at`, then `id`), leaving out the ones taken back. Two tabs that decide differently at once: both lines stay in the story, the newest holds, and the screen says there were two.
3. A failed write is said, and what the person had written stays on screen. A tab hears the others (BroadcastChannel, or `storage` as the rest does).
4. **Same or not** is `SAME` in the types, and only there. No measure now where there was one: `not-measured`, it comes back.
5. Accepting a cause accepts its crossings one by one. New ones in the same `family` are new, and say "3 more in something you accepted".
6. New identifiers: a print follows `Round.renamed` version by version. To make that possible a round follows, besides the elements of the issues, the ones of live decisions. Not recognised = not accepted, and it says why.
7. Accepted things are always counted next to the total ("158 problems, 12 accepted"), can be listed and taken back, and never change the score.
8. An option's round takes no decisions that the current version sees.
9. **A building turned as a whole** changes nothing of what was accepted: `Ctx.turns` compares two whole searches, and `Standing.turned` says the degrees. Three crossings at least, nine of every ten with the same angle, not all facing the same way. Otherwise it comes back.
10. Less deep is still accepted, also when it had to move to get out: what it got better is added to the 5 cm of `SAME.rel`.
11. The value an element has when an IDS asks for another is kept with the finding (`StoredIssue.v`): another wrong value is another problem.

**Depth** is measured along the sides of the two elements (`round-clash/depth.ts`), so a building not square to the axes of its file gives the same figures. **The search before** is the last one with an earlier version of this discipline and none newer of the others, whoever asked for it. `model-moved`: one of the two models moved as a whole without the other, and nothing is said to be solved.

The truth is in `decide/truth/` (models made by somebody who had not read the logic) and `decide/truth.test.ts`. When it fails, find out which of the two is wrong before touching either.

**Clashes between versions** (`ClashTrend`): a pair is its two elements (discipline + GlobalId, following renames). `resolved` needs all of: both elements still there, both sides measured in both runs with shape, the pair of sides crossed, the same tolerance, neither list cut. Otherwise it is `gone` or `unknown` with its reason. `lib/clash/trend.ts` counts statuses over time and `suppress.ts` hides by class: neither answers this, so they are not used, and `suppress` stays out of La Ronda because hiding by rule accepts things nobody has seen.

**Backup.** The weekly file (`backup.ts`) gains `decisions` and, per round, its memory (`renamed`, `gone`, decided proposals). The full one gains rounds, clash runs and their pictures. Both keep `v: 1` and only add fields: an old backup restores as today, and an old app reads a new one leaving the rest out. Restoring joins logs by `id`.

```ts
// decide/log.ts — the only one that writes
decisionsOf(projectId): Promise<Decision[]>; useDecisions(projectId): Decision[] | 'loading'
decide(lines: Draft[]): Promise<Decision[] | null>          // all or none; null = not saved
undoDecision(id, by): Promise<Decision | null>
dropDecisions(projectIds): Promise<void>; joinDecisions(lines): Promise<boolean>   // backup
// decide/print.ts — pure
printOf(item: RoundItem): ProblemPrint; printOfClash(run, i): ClashPrint
standing(p: Print, log: readonly Decision[], ctx: { rename(g: string, stream: string): string | null; today: string; deliveryId: string; stream: string; after(deliveryId: string): boolean }): Standing
familyOf(cause: ClashCause, run: ClashRun): string
// round-clash/versions.ts — pure
compareRuns(before: ClashRun | null, now: ClashRun, ctx): ClashTrend
// decide/review.ts — pure
reviewOf(i: { project; delivery; round; clashes: ClashRun | null; trend: ClashTrend | null; issues; decisions; today }): ReviewItem[]
```

**Which figure is which.** The score (0 to 100) and "problems" speak only of the data rules. Clashes are another count, with its own words, and "not looked for" is never a 0. Discipline and version always go together ("Structure · v1").

### What still counts as the same (24 Dec, after the first breaker)

- Empty data is followed element by element (`RoundItem.ids`, `ProblemPrint.ids`), not by how many. Two filled in and two new ones are one `fixed` line and one `new` line. A field that was taken out is `field-gone`, not `fixed`. Without the two models nobody knows which they are: `unknown`. Prints made before keep the count rule.
- A crossing also keeps the box the two share (`RoundClash.size`). One side more than 5 cm longer brings it back (`bigger`). Not compared when the building turned, or when one of the two has no size.
- `Round.solved` remembers what was fixed: failing again says so (`RoundItem.again`).
- `ModelComparison.scale`: half of the elements three times bigger or smaller means wrong units. It is said on the round and in the review, and then "nothing to decide" is not sure.
- A file that ends well but names lines it does not have, and has no project, is not whole: refused like one cut short.
- Known limit: a file dropped on a project by hand, with a name that says nothing and in a discipline the project did not have, goes in without a question. Only ISO codes tell it is of another project.

## B. Review

Question: *what do I do with this one?* Main action: the first of `ReviewItem.actions`. Order: `REVIEW_ORDER`, and inside a group by severity, then size. One rule or one cause is one decision, whatever its size. Address `/workspace/round/<project>/<delivery>/review`; the place is kept by item `id` in `ifc:workspace-review:v1` (a convenience: losing it loses no work). The full list stays. Keys through `src/lib/workspace/single-keys.ts`. The 3D moves the camera only when the item changes.

**Whose crossing it is.** Four disciplines are crossed in one search, and each version is asked only about the crossings it is part of (`decide/scope.ts`, used by `openReview()`). One between two others is counted (`Checked.clashes.others`) and said at the end. A crossing is asked in two reviews and decided once: the log belongs to the project.

**The picture of a crossing** (`src/lib/crossing/`). Both elements are always seen, each in its colour, with a red line where their surfaces cut each other.

- The library only fades the building. The two are our own meshes in a fixed order (`layer.ts`): it paints in another thread, drops `transparent: true` when the opacity is 1 and then draws by the age of the paint, so the small one could end under the big one, or not, depending on what had been on the screen before.
- Where to look from is measured (`see.ts`): the two are drawn very small from about 60 places and the dots of each one are counted. If the big one hides the small one from all of them, it is see-through, and the line under the 3D says so. The other elements of the same cause are painted fainter, and count as something in the way.
- `set-viewpoint { across }` answers `how` (which one is see-through), `share` (part of the picture of each one) and `apart` (as drawn, they do not touch there; it is said under the 3D). With `prepare` it only makes the picture ready: the one of the next card, while this one is read. `wipe` takes the colours away and leaves the building.
- If one of the two has no shape or is not in its model, it is said and no picture is kept with the issue.
- The scene follows the theme (`theme`). `screenshot { paper, models }` is always light: it is what is printed and sent.
- With the 3D in focus, the keys of the page go on working (`useFrameKeys`).

Elements spread over the whole building fill the picture.

**The search nobody asks for.** When everything that was dropped is in, `clash/alone.ts` starts one search for each project, with the last version that arrived. It never starts when it could choke the computer; then the end of the review says "What was checked is decided" and its main button is the search.

## C. The person's sheet and the answer

- `LinkSheet` stays `v: 1` and gains optional fields: `ref` (short marks of project and delivery), per element `tag` and place, per item what is expected and how it is fixed. Old links open; old pages leave the new fields out. Under `MAX_LINK` the order of what is dropped is: identifiers beyond the first ones, then more elements, then how to fix, then text. What and where are the last to go, and what is missing is said.
- The fields: of the sheet, `ref`, `lang`, `models`, `cut`; of each item, `g`, `rule`, `std`, `need`, `want`, `facts`, `in`, `nums`, `said`, `fixed`. What each one is, beside its type in `round-send/types.ts`.
- **Numbers for Revit** only when the file says it was exported by Revit, the `Tag` is all digits, and nearly every element of the sheet has one, never repeated. Otherwise it is not offered.
- **The code of an answer**: `LR1.<base64url>.<check>`, on its own line at the end of the message. Inside: marks of project and delivery, who, and per issue its number, a mark of its guid and `done | question | not-mine`. Reading it: at most 20,000 letters of message and 200 issues; everything is text; a damaged code is said, never half read. It is shown in full before saving anything, item by item, and each can be unticked.
- It is kept in `Issue.said?: Said[]`, with `kept`, when it was pasted here: Today counts from then whether somebody replied, because `at` is of their clock and has no seconds.
- Send hands out only what nobody decided: `undecided()` (`decide/undecided.ts`) takes out of the round what was accepted or put off, for the list, for the count and for the elements of the issue.
- An answer changes no status. When a version arrives, the round says "Marta said it was done in v3; in v4 it still fails", or proposes to close.
- The code is not a signature: whoever has the message can write another. The screen says who the message says it is from.
- **How many are left** (`round-send/left.ts`): an issue keeps the title of its day. Whatever leaves (message, link, minutes, BCF, CSV) says "2 of 8 left in v3" beside it. The title is never rewritten, neither here nor where it goes: one issue has one title everywhere. `gone` (its elements are not in that version any more) is told apart from fixed. In the minutes the accepted ones are always counted apart; the switch adds the reasons and the names.
- **The conversation** (`round-send/talk.ts`): an answer belongs to who gave it, compared with `personKey`. A reply is a comment with `re`, the id of the answer. Only a reply, closing the issue or giving it to somebody else ends a question; other comments never go in a message or a link (a BCF takes them all, as before). `LinkSheet` items gain `left`, `were`, `news`, `told` and `reply`, all optional. Today asks until there is a reply, and then says that it is not copied yet.
- **Lists that are not all there is** (`round-send/examples.ts`): an empty property is one line for hundreds of elements, with one as an example; other checks stop at a number or are kept in part. Message, link, minutes and BCF say how many there are, or that it is not known. An issue that has all its elements (`Origin.all`) tells its own ones that are still empty, counted from the round, and not everybody's (`Sample.every`). `LinkSheet` items gain `sum`, `also`, `part` and `whole`, optional, and `sum` is never cut to nothing to make the link fit.
- **The name of a version** (`round-send/name.ts`): discipline, line and label, "Architecture · FAC · v2", the same words as `chainText`. Send, message, link, minutes, answers and file names use it.
- **Passed to somebody else** (`talk.ts`: `passedWith`, `passedAt`): the message and the page of the new person carry who had it and what they said (`passed`). Until their message is copied, the answer (`AnswerIssue`, a dialog over the screen where one was), Send and Today say that they do not know. `…/send?to=<person>` opens that message.
- **The page of the link has one file of words per language** (`round-link/words/*.json`, written by the test: `npx vitest run src/components/round-link -u`, never by hand). `round-link/strings.ts` is the sheet they come from, with the words for elements of the review. A page and its heaviest language must stay under 16,000 bytes.
- **The minutes for a client**: problems in one table by rule, then clashes in one table by kind of element, then changes, quantities, what was accepted, issues and what was not compared. No code of a program: a class without a word is "other elements".
- **The answer in two tabs**: each writes only the issue that changed over what is kept now; the newest of each issue stays.
- **Issues that cannot be read** are not "none": Send makes no messages and the minutes say so.

## D. Today and Project

- **Today** answers *what is waiting for me?* Main action: the first line. **Project** answers *how is each discipline?* Main action: review the version that asks for something, or drop a new one. One level of navigation; the rest in "More".

How it is made (`sections/round/`): `reads.ts` reads the newest version of each discipline, one after another; `asks.ts` is the only place that says what a version still asks for (`leftToDecide`), so with `reviewOf()` that file changes, `reviewPath()` in it, and its call in `reads.ts` (`openReview()` reads the storage); `today.ts` puts what waits in order (`ORDER`) and is pure; `TodayPage.tsx` and `ProjectPage.tsx` word it. With the switch off `Overview.tsx` and `RealProjects.tsx` show what they always did.

**The example** (`lib/workspace/example/`): a house written by `house.ts` in two versions and taken in by `openFile` + `prepareRound`, like any file. `Project.example` marks it: its files are never offered as a home for a file of the person, its lines only show in Today when there is nothing else, and `removeExample()` takes away everything that came from it. Whoever adds a store with things of a project adds it there, and to the stores that `example.test.ts` compares.

## E. History

Written before its code (24 Dec). Built only after A to D pass their reviewers.

**Any two versions.** The page answers *what changed between these two?* Main action: choosing them. `round/free.ts`:
- `compareAny(projectId, fromId, toId, { signal, onStep }): Promise<FreeRound | null>`. The two are of the same chain; whatever order they are asked in, the older one is `from`. It uses `compareVersions()` as a round does, with `issues: []`.
- `FreeRound` is a type of its own, with no `id` of a delivery and no `proposals`: `putRound`, `changeRound`, `openReview`, the minutes, the link and Send do not take it, and a test proves it does not compile. It lives in memory only (the last two), never in a store, a backup or an issue.
- What it cannot know it says as a round does: other rules (`other-check`), no list kept, no file. Two versions with one in between that made its identifiers again are joined with the `was` of each round of the way; where one of those rounds is missing, by shape, and that is said.
- Next to each other (v2 and v3) it opens the round there is; it does not work it out twice.
- Address: `/workspace/round/<project>/compare?from=<id>&to=<id>`. "Only to look: nothing is decided here", once, with the way to the round where it is.

**Timeline.** In Project, the versions of each discipline in a line, the newest first, with what each one brought. It takes the place of the table: the same facts, one level. Two are chosen on it. A version with no round, or whose file is not here, is a gap with its reason and never a "no changes".

**The story of an element** (`round/story.ts`, pure): `storyOf({ project, stream, g, at, rounds, issues, decisions, runs }): Story`. It starts from the version where the element was pressed and goes both ways through the rounds, following `was`. Each step is one of:
- `appeared`, `changed` (with the change in words), `removed`, `failed` and `fixed` (with the rule), `issue` (with its events), `decided` (accepted, put off, assigned, taken back), `clash`;
- `quiet`: the round compared both versions and saw nothing in it. The words are "no change was seen", not "it did not change", when that round has something in `notCompared` or was cut;
- `gap`: there is no round, or it could not compare. With the reason and what would fill it.
An identifier that is on two elements has no story: it is said. It opens from any element of a round, a review or an issue, in a side panel, and never moves the camera by itself.

Cases that must work: v1 and v4 when v3 changed every identifier; an element that was deleted in v2 and came back in v4; a version that was taken away; two disciplines with the same GlobalId; a version from before La Ronda; 100 versions; a round being made while it is read; a project of the example.

Owners: logic `round/free.ts`, `round/story.ts`; screens `sections/round/history/`; the coordinator joins them in `ProjectPage.tsx` and `Shell.tsx`.

## F. Before the delivery

Written before its code (24 Dec). Built only after E passes its reviewers.

**The supplier checks before sending.** The page answers *will this file pass?* Main action: dropping it.
- Address `/round/#k=…`, the same page and entry as the person's sheet: no app, no account, no analytics. What is after the `#` is not sent. The engines load only when a file is dropped, so the page itself stays as light as the sheet (its size test covers it).
- `round-send/rules-link.ts`: `rulesLink(project, { discipline, lang }): { url } | { file } | { nothing: reason }`. Inside: version of the format, project name, discipline, the check (a profile goes by its id **and** its rules, so that a later change of ours does not change what was asked; an IDS goes whole, compressed), minimum score if there is one, date. Never in it: people, files, results, decisions.
- Over 6,000 characters it is not a link but a file (`.ifcrules.json`), dropped on that same page next to the IFC. The limit is that of the sheet, written once.
- **Before copying** it says what it gives away, in the same place and without a dialog: "Whoever has the link can read these rules: 14 rules of «Structure BCN»". It is said each time the rules are of the client (an IDS), and once for a profile of ours.
- The check is `checkFile()`, the very one of a project: same score and same count for the same bytes, and a test proves it on the house and one of the campus.
- The result: "It passes" / "It does not pass yet: 3 things", then what, where and how to fix it, with the words and pieces of the sheet. The numbers for Revit follow the same rule (`numbersHold`). What was not checked is said (a rule that did not run, an IDS that could not be read) and then it never says "It passes".
- It does not know what was accepted in the project, and says it once: "Some of this may already be agreed: ask whoever sent you the link".
- It keeps nothing. "Copy the result" gives text to send by hand; it is not an answer code and closes no issue.
- A file that is not an IFC, is cut or does not fit in memory: what happened and what to do. Checking can be stopped, and says what it is doing after 1 s.
- An old link or one from a newer format says so, and does not check with other rules in silence.

**A folder that is watched.** Not `connectors/watch.ts`: that one asks a cloud service with a token and writes a report next to the file. This one is on the computer, and only reads. What is shared is the idea of `seen` (file and version once) and of not losing a file for a passing fault.
- `round/folder.ts`, pure, with the folder and the clock given to it: `look(entries, before, now): { ready, waiting, before }`. A file is **ready** when its size and its date are the same in two looks at least 3 s apart, and it starts as an IFC and ends with `END-ISO-10303-21`. If it is still not whole after 2 min it is said, once.
- `sections/round/folder/`: "Watch a folder", in the project's «More». Only where `showDirectoryPicker` exists; elsewhere the same place says "This browser cannot do it: drop the files here". It is asked only on that press, for reading only. Next time it looks at whether permission is still there **without asking**; if not, one line in the project: "The folder is not being watched · Go on".
- It looks every 5 s while the tab is seen, and once when it comes back; one tab at a time does it (`navigator.locks`). It says what it watches, when it last looked, and has "Stop".
- A new file never goes in by itself. A line in Today and in the project: "STR_v4.ifc has arrived in «Deliveries» · Add it", which opens "Where each file goes" as if it had been dropped. "Not this one" is remembered for that name, size and date.
- Only `.ifc` and `.ifczip` of the folder itself, not of the ones inside; hidden and temporary ones are not looked at. More than 50 new at once are one line.
- The handle is kept in IndexedDB by project, out of backups (it is of this computer). Removing the project removes it.

Cases that must work: a file being written for a minute; replaced under the same name; copied and deleted before it is added; permission taken away while it watches; the same bytes as a version there is; the folder renamed; two projects with the same folder; the laptop that sleeps; an IDS of 200 kB; a profile that no longer exists; two rules links in the same tab.

Left for a note, not built: warning by mail, a link that answers on line, watching with the browser closed (they need a server: phase 4).

Owners: `round-send/rules-link.ts` + `components/round-link/check*.ts`; `round/folder.ts` + `sections/round/folder/`; the coordinator joins them in the project's «More» and in Today.

## Owners in batch 2

| Who | Files |
|---|---|
| Coordinator | `decide/types.ts`, `round/types.ts`, `projects/model.ts`, `projects/lines.ts`, `issues/model.ts`, `Shell.tsx`, this document |
| Logic | `decide/` (except types), `round-clash/versions.ts`, `round/compute.ts` and `prepare.ts` (only to follow more identifiers), `projects/backup.ts`, `projects/full-backup.ts` |
| Truth | models and `esperado.json` in `ronda-avances/modelos`, `src/lib/workspace/decide/truth.test.ts`; never the logic |
| Today and Project | `sections/Overview.tsx`, `sections/projects/RealProjects.tsx` and new files next to them, `sections/round/MyRounds*`, `RoundAlerts` |
| Review | `sections/round/review/`, `RoundPage.tsx`, `sections/round/viewer/` |
| Sheet, answer, Send | `round-send/`, `components/round-link/`, `sections/round/send/` |
| Text test | `scripts/round-texts/` and the fixes it finds, agreed with each owner |


## Batch 2, round 2 of the reviewers (24 Dec, morning): what changes

Two new people: first time 2.5 (understood) and 3 (few steps); design eye, only pictures, 2.5 (understood), 2 (care), 2 (sober). Not approved. What is true in both reports is put right like this. Left out, with its reason, at the end.

**Words, everywhere the same (10 languages)**
- A version is always named with its model: "Architecture · FAC · v2". In Send, minutes, message and link too.
- "Round" is the name of the work, not of a button. Buttons: "Review", "Send", "Back to the version", "Add 4 files".
- One word for each idea: Fixed · Still there · New; Score. "28 went away with their element" says that the element was removed.
- One way of counting: decisions first, and of what they are ("19 decisions: 18 of clashes and 1 of data"). A line never mixes decisions and elements.

**Review and version page** (main session)
- The picture of the decision before never stays under the sentence of the next one.
- The buttons keep still: opening one changes the whole row for its form, with "Cancel".
- The deepest clash first, among those of the same severity.
- Each discipline is asked about its own clashes, whatever another one decided (done, `decide/review.ts`).
- What is on every card is said once. A reason is suggested only when it was given for the same rule or cause.
- A card with nothing in it ("version of the file format") says what it is, or is not a decision.
- What was there before and nobody has decided about is in the list, after what the version brings. It replaces what the contract said before (counted apart in `Checked.left`, gone now): the end said "reviewed" with 26 things undecided below, and Today and the review gave two numbers. Accepting it once ends it, so it does not come back with every version.
- Today, the project and the review count decisions with one function (`asks.ts`, `today.ts`, `review/list.ts`), without the ones the round settled by itself.
- Tabs in one line. In the lists, a sentence that repeats its title goes. The 3D shows what is chosen in the tab in sight, or nothing.
- Project: each number once.

**Send, message, link, minutes, answers** (agent, `wip/ronda-enviar`)
- Passing an issue to somebody else says that they do not know yet, with the way to their message; Today says it too, until it is copied. What the first person answered goes with it.
- Same storey and same word for an element as in the review. One element more is shown, not "See 1 more".
- The main button of Send is the one that sends. Fewer ways out.
- Two drawn in the same place: the link explains it and says how to fix it.
- Minutes: what was found in one table, clashes before quantities, two models of the same discipline told apart, no codes of the program.

**Left out**
- A picture in the link: it does not fit in 6,000 characters. Written down for phase 4 (server), which waits for Joel.
- "Preview" and the star of the top bar: they are of the app, not of La Ronda, and the first one goes when it is published.
- The line of Today that says what was looked at and when: without it, an empty list cannot be believed. It gets shorter.
- That a removed line of the client's minutes is missed: the counts of what was not checked stay, always.

### What the breaker found (truth 1, loses nothing 2), and what is true now

Tests with files whose truth is known: `round/truth.test.ts` (tests/fixtures/round-truth), `issues.test.ts`, `projects.test.ts`, `review/two-tabs.test.ts`.

- **"Fixed" is only said by the comparison.** `checkAgainst(issue, project, findings, round)`: with La Ronda on, the list of problems alone never says "fixed": it cannot tell a fixed element from a deleted one, one with another identifier, or another building. No round for that version = "cannot say". New state `gone`: its elements are not in the model any more. `round` not given = La Ronda is off, and it answers as it always did. The Issues page, its "Mark as resolved" button and what leaves from it use this; the message, the link and the minutes pass the round too (`left.ts`, `link.ts`), and `truth.test.ts` looks at what leaves.
- **An issue of an empty field has its elements** (`Origin.all`, up to 2,000): the ones this decision was about, not an example. The next version says whether *these* were filled in. Others left empty later are nobody's, and they are asked about. Issues without it: a field whose empty ones were all filled in, and that others have empty now, is solved for who had it.
- **Repeated names are looked for storey by storey.** Two that are in no storey any more and still share a name: not looked at.
- **Holes.** `GeoFingerprint.w`: the centre of the volume. Same box, same volume and another centre is "another shape", through `RevisionOptions.inside`, which only the round turns on. A version read before this has no `w`: it is not compared by it.
- **The place on the map** (`ModelSnapshot.place`, `ModelComparison.place`): the coordinates of the site and of the map. If they change, "nothing changed" is not said, and the change is.
- **A restored backup** joins comments, events, views and elements of both copies of an issue (`joinIssue`); the fields are of the one changed last. Versions keep the order each copy has: dates only place what the other copy does not know (`joinChains`).
- **Taking back** an assignment does nothing to an issue that was given to somebody else since.
- Left out, with its reason: labels used again after deleting the last version (the comment in `nextLabel` promises only the ones in the middle; the history, piece E, says "a version that was taken away"); a word about a preparation that the browser killed (nothing is lost, and the file is still where it was).

## Batch 2, round 3 of the reviewers (24 Dec, morning): what changes

Marks: understood 2, few steps 3, care 2, sober 2, fast 3, truth 2, loses nothing 3. Not approved.

**Truth**
- A measure told outside (message, link, sheet) is the one of now: `Known.depths`, from the search that crossed the versions of today. When that search is not here, it says of which version the measure is (`depthText`). Never an old one as if it were today's.
- The minutes read the search of the whole drop (`runOf`), also when another discipline asked for it. They said "nobody looked for clashes" when somebody had.
- A round reads shapes one by one (`exact`), with rooms, units and lost types. Millimetres that become metres with the same size are not a change; an opening counts by its host. Compare without a round is as it was.
- An element with two sets of the same name is counted once in "empty data" (also in the published app: #1011).
- A triangle without a surface crosses nothing (`lib/clash/geometry.ts`, also in the published app: #1010). A wall and a terrain metres apart were a 15 cm clash.
- A full copy names the files whose contents it does not have, when it is made and when it is opened, and does not count them.
- The picture of a clash shows both sides and the line where they cut (`lib/crossing/`). When what is drawn does not touch, it says so.

**Loses nothing**
- A file that was being read when the browser died is remembered by name and said when the app opens again (`round/cut.ts`). Its contents are not kept: it has to be added again, and it says that.

**Order and memory**
- What was already decided and what changed since then goes first in a version (`decide/since.ts`, `round/Since.tsx`): "said to be done, and it is still there" before anything new.
- Minutes, table and version page use one word for one state: "Siguen ahí".

## Batch 2, round 3: the review

**The list.** `lookOver` orders it: what came back, what changed since it was accepted, then everything nobody has decided about, new or from before, by severity, clashes before data and the deepest first; then what looks fixed and what nobody can tell. It replaces "after what the version brings". "New" and "Still there" are words on the card, and move nothing. `worstFirst` (`decide/worst.ts`) puts the message, the link and the list of a person in that order.

**The three places.** `PLACES` (`decide/types.ts`): 1 assign, 2 accept, 3 later; for an issue, 1 close, 2 open again, 3 leave it. `ReviewItem.actions` says which can be done and `propose` which one is filled in. The place never changes. While a form is open no key does anything else.

**Put off is not decided.** `tallyOf` (`review/list.ts`) is the only place that counts: `decided`, `later`, `left`. A clash put off is asked again in the discipline where it was put off (`Ctx.asks`), as an assigned one is not asked in the other; if it changed, or that discipline is not there any more, in both.

**Who is proposed** (`decide/who.ts`): who was given the same rule, or the same pair of disciplines, last; then who has more clashes of that pair; then who has more of the discipline. A tie is nobody. The sentence says which of the three it was.

**Several at once** (`undoDecisions`, `act.ts`): one issue or one line for each decision, one reason, and they are taken back all or none.

**What is said, after the second breaker**
- Accepted and more has come: how many were accepted, how many of those are there now (`PrintDiff.stay`) and how many are new. 12 accepted, 5 fixed, 1 deleted and 2 new is 12 → 8.
- An identifier that two elements had in a version since the issue was made (`proposeClashes.twice`): with one deleted, nobody can say that the clash was fixed, and nothing closes it alone.
- A clash that an earlier search had is back, and not new (`ClashTrend.now[].back`). `against.all`: every version before was looked at. Without it the card says "it was not there in v3", and never "new".
- Deleted with its element: in this version, before it, or in the other discipline (`Proof.where`). Only the first one promises a picture of the version before.
- An open issue that still fails in part, and part of the rest cannot be told: `Round.doubts`, `Check.unsure`, `Left` `part`. "5 of 12 left" is not said.
- A rule that leaves many classes out says which ones it looks at (`LOOKS` in `review/say.ts`; a test compares them with the checker).
