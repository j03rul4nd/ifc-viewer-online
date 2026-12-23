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
