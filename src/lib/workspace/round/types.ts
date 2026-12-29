// ─── La Ronda: what happened between two versions of one model ───────────────
// The contract every part of the feature shares (docs/VERSION_ROUND.md). A round
// belongs to ONE delivery and compares it with the delivery before it in the
// same discipline. It is derived data: it can always be made again from the two
// files, so it lives apart from projects and issues (./store) and losing it
// loses no work.
//
// The rule that decides every doubt: what could not be compared is said, and
// never counts as fixed or as unchanged.

import type { RoundRules } from './causes'
import type { ChangeKind, GeoDelta, MatchMethod } from '../../compare/revision-types'
import type { QuantityRow } from '../../compare/quantity-deltas'

export const ROUND_VERSION = 1

// ── What a delivery's problems turned into ────────────────────────────────────

/**
 * - `fixed`: it failed before, the element (or the file, or the property) is
 *   still there, the same check ran again and it no longer fails.
 * - `same`: it failed before and it still fails.
 * - `new`: it fails now and it did not before.
 * - `gone`: it failed before and its element is not in this version any more.
 *   Nobody fixed it: it was deleted, or it moved to another file.
 * - `unknown`: we cannot tell. `why` says the reason, always.
 */
export type RoundState = 'fixed' | 'same' | 'new' | 'gone' | 'unknown'
export const ROUND_STATES: readonly RoundState[] = ['new', 'same', 'fixed', 'gone', 'unknown']

export type UnknownWhy =
  /** The two versions were checked against different requirements. */
  | 'other-check'
  /** The rule could not run to its end in one of the versions (validator coverage). */
  | 'not-run'
  /** One side has more problems of this rule than the ones kept. */
  | 'list-cut'
  /** The problems of the version before are not on this device any more. */
  | 'no-findings'
  /** The version before (or this one) could not be read element by element. */
  | 'no-snapshot'
  /** The identifiers were made again and this element could not be recognised. */
  | 'not-recognised'
  /** The two files are not the same building. */
  | 'other-model'
  /** The same identifier is on several elements: which is which is not known. */
  | 'repeated-id'
  /** The element is here and the check does not look at it any more: another class, or it is not one of those the requirement is about. */
  | 'not-asked'
  /** The empty data was not filled in: the field is not there any more. */
  | 'field-gone'
  /** What was empty now has something that says nothing: "-", "?". The check has no more to say, and nobody would call it done. */
  | 'says-nothing'

/** An element as the round shows it. `g` is its GlobalId in the newest version it is in. */
export interface RoundElement {
  g: string
  /** Its GlobalId in the version before, when the exporter changed it. */
  was?: string
  /** Its own name; '' when it has none. */
  n: string
  /** IFC class. */
  c: string
  storey?: string
  /** Its Tag in the file: in an IFC from Revit, the number that finds it there. */
  tag?: string
}

/** One problem (a rule on an element, a property, or the file itself). */
export interface RoundItem {
  /** Stable inside a round. */
  id: string
  state: RoundState
  /** Rule id, or `ids:<specification>`. */
  rule: string
  severity: 'error' | 'warning' | 'info'
  /** Null when the problem is of the whole file. */
  el: RoundElement | null
  /** The validator's own message, for lib/issue-message. */
  m: string
  /** The value it has, when an IDS asks for another. */
  v?: string
  /** What it asks for: of what, and which value when it says one. */
  q?: [string, string]
  why?: UnknownWhy
  /** A line that speaks for many elements: how many, in each version. */
  count?: { before: number | null; after: number | null }
  /** Of an empty field: the elements that have it empty, by GlobalId. Absent when it is not known one by one. */
  ids?: string[]
  /** The first of them, to say where. */
  some?: RoundElement[]
  /** The element itself also changed in this version. */
  changed?: ChangeKind
  /** Only in `new`: an earlier version had it fixed. */
  again?: true
  /** Only in `new`: the version before had it too, and its rules did not ask for it. The model did not get worse. */
  asked?: true
  /** Only in `unknown`: it failed in the version before, and nothing says that it fails now. */
  old?: true
}

export interface RoundCounts extends Record<RoundState, number> {}

// ── What changed in the model ─────────────────────────────────────────────────

export interface RoundChange {
  kind: Exclude<ChangeKind, 'unchanged'>
  kinds: ChangeKind[]
  el: RoundElement
  /** How the two versions of the element were recognised, and how sure we are (0–1). */
  match: { method: MatchMethod; confidence: number }
  delta?: GeoDelta
  /** Site sentence of the compare engine: key + params (compare.revision.* texts). */
  summary: { key: string; params: Record<string, string | number> }
}

/** Why the two models could not be compared element by element. Null = they were. */
export type CompareFailure =
  | null
  /** First version: there is nothing before it. */
  | 'first'
  /** The file of the version before is not on this device. */
  | 'no-file'
  /** A file could not be read by the geometry engine (`detail`). */
  | 'unreadable'
  /** The machine ran out of memory or time. */
  | 'too-big'
  /** Almost nothing in common: it does not look like the same model. */
  | 'other-model'
  /** The person skipped it. */
  | 'skipped'

export interface ModelComparison {
  failure: CompareFailure
  detail?: string
  /** Changed elements, by weight. At most MAX_CHANGES are kept; `byKind` counts all. */
  changes: RoundChange[]
  byKind: Partial<Record<ChangeKind, number>>
  elements: { before: number; after: number }
  /** Share of the elements of the version before found in this one (0–1). */
  overlap: number
  guidRegenerated: boolean
  /** Whole-model shift in metres, IFC axes, already discounted. */
  originShift: [number, number, number] | null
  /** The whole model turned, already discounted: degrees, anticlockwise seen from above. */
  turn?: number
  /** The same elements are this many times bigger (under 1: smaller) than before: the file says other units. Absent when they are as they were. */
  scale?: number
  /** The file says another place on Earth than before (its site, or its map coordinates). Absent when it is the same, or not known. */
  place?: true
  /** What was not compared, in numbers. Shown whenever any is over 0. */
  notCompared: {
    /** Elements without a GlobalId, or whose GlobalId is repeated (either version). */
    noIdentity: number
    /** Lines the reader could not read (either version). */
    unreadable: number
    /** Elements whose shape could not be measured in one version or in both. */
    noGeometry: number
    /** Same size, volume and centre but another mesh: most of the times it was only exported again. */
    meshOnly: number
    /**
     * Elements of one version that were not found in the other, when that does
     * not mean they were deleted or added: the identifiers were made again, or
     * part of a file could not be read. They are not in `changes`. Absent = none.
     */
    notRecognised?: { before: number; after: number }
  }
}
export const MAX_CHANGES = 5000

// ── Issues ────────────────────────────────────────────────────────────────────

/** Why nobody can say if a clash is still there. */
export type ClashWhy =
  /** Nobody has looked for clashes with this version. */
  | 'not-searched'
  /** One of its two disciplines has no version in the project. */
  | 'no-version'
  /** One of the two files is not on this device, is too big, could not be read or is not of its real size. */
  | 'no-file' | 'too-big' | 'unreadable' | 'units'
  /** The two models do not meet anywhere. */
  | 'apart'
  /** One of the two moved, or turned, as a whole and the other did not go with it. */
  | 'model-moved'
  /** There were more clashes than the ones kept. */
  | 'cut'
  /** One of its elements has no shape in this version. */
  | 'no-shape'
  /** Its GlobalId is on several elements. */
  | 'repeated-id'
  /** One of its elements is not in the file with its id, and nothing says that it was deleted. */
  | 'not-recognised'
  /** They still cross, and now it is counted as a normal crossing (round-clash/design). */
  | 'normal'

/** What a search for clashes knows about an issue made from them. */
export interface ClashStand {
  /** The delivery of each of its disciplines it speaks of; '' = there was none. When another one is the last, this is out of date. */
  with: Record<string, string>
  /** Clashes nobody can tell about, by reason. */
  why?: Partial<Record<ClashWhy, number>>
}

/**
 * What the round suggests about an issue. Nothing here is applied by itself,
 * with one exception: an issue that A ROUND resolved (Event.via === 'round')
 * and whose problem is back is opened again at once.
 */
/** An open issue made from clashes that a search with these versions still finds. `left` and `of` count clashes. */
export interface ClashStill { guid: string; left: number; of: number; /** Of the ones that were not found, those that nobody can say were put right. */ unsure?: number; /** The versions that were crossed: with a newer one of any of them it says nothing. */ with: Record<string, string> }

export interface IssueProposal {
  guid: string
  n: number
  title: string
  assignee: string
  /**
   * - `resolve`: every element it was about is still there and none fails.
   * - `reopen`: it was resolved and at least one fails again.
   * - `ask`: a person has to look: part of it was deleted or could not be compared.
   */
  suggest: 'resolve' | 'reopen' | 'ask'
  left: number
  of: number
  gone: number
  unknown: number
  /** Elements to frame, GlobalIds in this version and in the one before. */
  now: string[]
  before: string[]
  /** What was decided about it, and when. */
  done?: { what: 'resolved' | 'reopened' | 'kept'; at: string; by: string }
  /** Keys in the pictures store. */
  shots?: { before?: string; after?: string }
  /** Only in an issue made from clashes. Then `left`, `of`, `gone` and `unknown` count clashes, and not elements. */
  clash?: ClashStand
}

// ── The round ─────────────────────────────────────────────────────────────────

export interface RoundTimings {
  /** Milliseconds from the drop (or from "prepare") to the round on screen. */
  total: number
  read?: number; check?: number; snapshot?: number; before?: number; compare?: number
}

export interface Round {
  v: typeof ROUND_VERSION
  /** Same as the delivery it is about. */
  id: string
  projectId: string
  /** Null in the first version of a discipline. */
  fromId: string | null
  /** The check of this version that it speaks of. Absent in the ones made before a version could be checked twice. */
  checkKey?: string
  /** Discipline key of the chain ('' = the project's own). */
  stream: string
  at: string
  items: RoundItem[]
  counts: RoundCounts
  /** `items` keeps at most MAX_ITEMS; `counts` counts all. */
  cut?: boolean
  model: ModelComparison
  proposals: IssueProposal[]
  quantities: QuantityRow[] | null
  /**
   * Elements of the project's issues whose GlobalId changed since the issue was
   * made: the one in the issue → the one in this version. The next round starts
   * from here, so an issue is still followed two exports later. Absent = none.
   */
  renamed?: Record<string, string>
  /**
   * Elements of the project's issues that this round, or one before it, saw
   * deleted. Two versions later they are in neither file, and that alone would
   * not say whether they were deleted or never could be read. Absent = none.
   */
  gone?: string[]
  /**
   * Elements somebody decided about, or that crossed another model, whose way was
   * lost: the one it had then → why. `renamed` has the last id it was seen with.
   * Absent = none.
   */
  lost?: Record<string, UnknownWhy>
  /** Open issues that still fail in part: of the rest, how many nobody can say that were put right (deleted ones are not counted here). By guid. Absent = none. */
  doubts?: Record<string, number>
  /** Items of an element that were fixed in this version or in an earlier one, and have not come back: when one does, it is not "new". Absent = none. */
  solved?: string[]
  /** A person said that it is the same project, although it does not look like the same model: nobody asks again. */
  sameProject?: true
  /** Of a version that came out of an option: the issues it opened by itself. They go with it if somebody goes back. Absent = none. */
  opened?: string[]
  /** The deliveries, by discipline, of the last search for clashes. Absent = none since this version arrived. */
  searched?: Record<string, string>
  /** Of that search. Absent = none, or searched before this was kept. */
  still?: ClashStill[]
  /** The version before had been checked with other rules: what is new because of them, and what they do not ask for any more (./causes). Absent = with the same ones, or compared before this was told apart. */
  rules?: RoundRules & { /** How many of `counts.new` are of the rules. */ asked: number }
  timings: RoundTimings
}
export const MAX_ITEMS = 20_000
/** The line for the ones that were counted and do not fit in the list stands for all of them; any other line, for itself. */
export const standsFor = (i: Pick<RoundItem, 'why' | 'el' | 'm' | 'count'>): number => (i.why === 'list-cut' && !i.el && !i.m ? i.count?.after ?? i.count?.before ?? 1 : 1)
export const MAX_SOLVED = 20_000
/** GlobalIds of empty fields kept in a round, all together: some megabytes. */
export const MAX_IDS = 200_000

// ── Where a dropped file belongs ──────────────────────────────────────────────

/** Evidence, strongest first. Shown to the person in plain words. */
export type IntakeReason = 'same-project-id' | 'same-elements' | 'same-code' | 'similar-name' | 'only-project' | /** Everything that could point to the project was looked at, and nothing does. */ 'nothing-shared' | /** Its name is written by the rule of the ones there are, with another number: 0002 beside 0001. */ 'other-number' | /** Beside 'same-elements': its name and its IfcProject are of another one, as in a house copied to make the next. */ 'copied' | /** Beside 'same-elements', in a batch: its name is not like the one it would follow, so it may be another solution. */ 'own-name' | /** What it would follow was put away: it is said by its name, and it is studied again only if somebody says so. */ 'put-away'
/**
 * How many of its elements are in the version it would follow. Only what was
 * counted: `about` comes from a sample of a file too big to count, in per cent.
 */
export type Shared = { is: 'same' } | { is: 'all' } | { is: 'theirs' | 'its'; n: number; of: number } | { is: 'about'; n: number }

export interface IntakeCandidate {
  projectId: string
  /** The chain it would join, or a new one in that project. */
  stream: string
  newStream: boolean
  /** When the question is what the file is, and not only where it goes (../projects/lines). */
  as?: 'option' | 'next' | 'part'
  /** v3… */
  label: string
  /** The delivery it would be compared with, or null. */
  afterId: string | null
  score: number
  reasons: IntakeReason[]
  shared?: Shared
}

export type IntakeProposal =
  /** The same bytes are already there. */
  | { kind: 'twin'; projectId: string; deliveryId: string; label: string }
  /** One clear answer. */
  | { kind: 'sure'; pick: IntakeCandidate; discipline: string; others: IntakeCandidate[] }
  /** One question: which of these, or a new project. */
  | { kind: 'ask'; candidates: IntakeCandidate[]; discipline: string; newName: string }
  /** There is nothing it could belong to. */
  | { kind: 'new'; discipline: string; newName: string; /** Its name starts with the code of another project (HOSP-… beside CASA-…). */ foreign?: true }

/** Read from the text of the file in milliseconds, before any engine. */
export interface FileFacts {
  fileName: string
  size: number
  sha256: string
  schema: string | null
  projectGid: string | null
  projectName: string
  /** Some GlobalIds of its elements, spread over the file. */
  sample: string[]
  /** The sample is every element there is. */
  whole?: true
  /** When it was exported, by its own header. */
  exported?: string
  /** Discipline its elements point to (lib/federation codes), when it is clear. The file name goes first. */
  discipline?: string
}
