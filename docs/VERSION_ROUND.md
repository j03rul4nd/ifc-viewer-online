# La Ronda (version round)

> Status: being built on `feat/version-round`, **off** (`VITE_FEATURE_ROUND`, or `?round=1` for one tab,
> on top of `?preview=pricing`). Types: `src/lib/workspace/round/types.ts`.

**Promise.** Drop the version. In two minutes, everybody knows what is theirs. Two minutes is a goal we
measure (`Round.timings`), never a claim in the interface.

## Rules that decide every doubt

1. What could not be compared is said, and never counts as fixed or as unchanged.
2. A problem whose element was deleted is `gone`, not `fixed`.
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
