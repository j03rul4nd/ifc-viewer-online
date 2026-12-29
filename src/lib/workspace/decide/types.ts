// ─── La Ronda: decisions, and what is left to decide ─────────────────────────
// The contract of the second batch (docs/VERSION_ROUND.md, "Decisions with
// memory"). A round is derived data and can be made again. A DECISION cannot: a
// person took it. So it lives apart from the round, goes in the backup, and
// making the round again never touches it.
//
// Decisions are a log that only grows. Taking one back is another line, so two
// tabs, two browsers or a restored backup are joined by keeping every line of
// both: none is ever lost, and what holds is read from the log.

import type { ClashCause, RoundClash } from '../round-clash/types'
import type { RoundElement, UnknownWhy } from '../round/types'
import type { Priority } from '../issues/model'

export const DECISION_VERSION = 1

// ── What was decided about: its print ─────────────────────────────────────────

/** How a problem was when it was accepted. */
export interface ProblemPrint {
  k: 'problem'
  rule: string
  /** issueKey() of the problem, with the GlobalId it had. */
  key: string
  /** Null for a problem of the file. */
  g: string | null
  n: string
  c: string
  /** The validator's sentence without STEP numbers: what it said was wrong, with its values. */
  m: string
  /** What a requirement asked for: of what, and which value when it says one. Absent in the rules of the program, and in what was accepted before this was kept. */
  q?: [string, string]
  /** A line that speaks for many elements: how many. */
  count?: number
  /** And which ones, by GlobalId: two filled in and two new ones are the same number and not the same thing. Absent when they are not known. */
  ids?: string[]
}

/** One end of a clash: discipline (tradeOf + part, never an option), GlobalId, name, class. */
export interface ClashEnd { s: string; g: string; n: string; c: string }

/** How a crossing was when it was accepted. `a` and `b` in a fixed order (by discipline, then GlobalId). */
export interface ClashPrint {
  k: 'clash'
  a: ClashEnd
  b: ClashEnd
  kind: RoundClash['kind']
  /** Metres. Absent when it could not be measured: then nobody can say it did not get worse. */
  depth?: number
  /** Middle of b seen from the middle of a, metres. Moving the whole building does not change it. */
  rel?: [number, number, number]
  /** What the two share, the longest side first, metres. */
  size?: [number, number, number]
}
export type Print = ProblemPrint | ClashPrint

/**
 * What still counts as the same thing that was accepted.
 * - depth: up to 1 cm more. Less deep is still accepted.
 * - rel: up to 5 cm in any direction, plus what it got better: to get out 11 cm,
 *   somebody had to move it 11. Further, somebody moved one of the two.
 * - size: no side of what they share is more than 5 cm longer.
 * - ids: no element that was not in what was accepted. Only when they are not
 *   known, count: the same or fewer elements in a line that speaks for many.
 * - m: the same sentence. A different value is a different problem.
 * - q: the same thing asked for. A rule that asks for another value was not what
 *   somebody accepted; one that only changed its name was.
 */
export const SAME = { depth: 0.01, rel: 0.05 } as const

// ── The log ───────────────────────────────────────────────────────────────────

export type DecisionWhat =
  /** It stays as it is, and it is fine. Always with a reason. */
  | 'accept'
  /** Not now: until the next version of the chain, or a day. */
  | 'later'
  /** Somebody has it. The issue is the truth about who and until when; this is the line in the story. */
  | 'assign'
  /** Takes back the line `of`. */
  | 'undo'

export interface Decision {
  v: typeof DECISION_VERSION
  id: string
  projectId: string
  /** Chain of the version it was taken in. */
  stream: string
  deliveryId: string
  /** Label of that version, kept: the version can be deleted. */
  label: string
  at: string
  by: string
  what: DecisionWhat
  /** Never empty in `accept`. At most 500 letters. */
  why?: string
  /** For `later`: a day (yyyy-mm-dd), or absent for "the next version". */
  day?: string
  /** For `assign`: the issue. */
  issue?: string
  /** For `undo`: the line it takes back. */
  of?: string
  /** What it is about, one by one: accepting a cause of 50 accepts those 50 and nothing else. */
  prints: Print[]
  /** The group it was taken for, to say "3 more in something you accepted". */
  group?: { kind: 'rule'; rule: string } | { kind: 'cause'; /** familyOf(cause): the same when crossings are added to it. */ family: string; cause: ClashCause['kind'] }
}
/** More are split in several lines with the same `at`. */
export const MAX_PRINTS = 5000

// ── What holds today about one thing ──────────────────────────────────────────

export type PrintDiff =
  | { what: 'deeper'; from: number; to: number }
  | { what: 'moved'; by: number }
  /** As deep as it was, and one side of what they share is longer. Metres. */
  | { what: 'bigger'; from: number; to: number }
  /** Many at once. `from`: how many were accepted. `stay`: of those, how many are still there; absent when only the numbers are known. `lost`: how many nobody can say if they are still there. */
  | { what: 'more'; from: number; to: number; stay?: number; lost?: number }
  | { what: 'value'; from: string; to: string }
  /** The model says the same, and the rule asks for another thing. `of`: of what. */
  | { what: 'asks'; of: string; from: string; to: string }
  /** It was accepted with a measure and now there is none, or the other way round. */
  | { what: 'not-measured' }

export interface Standing {
  /**
   * - `accepted`: the same print. It does not bother, and it can always be seen.
   * - `changed`: it was accepted and it is not the same any more. It comes back, with `diff`.
   * - `later`: put off and not due yet.
   * - `due`: put off, and the day or the version has come.
   * - `assigned`: it has an open issue.
   * - `open`: nobody has said anything, or what was said was taken back.
   */
  state: 'accepted' | 'changed' | 'later' | 'due' | 'assigned' | 'open'
  /** The line that says so. */
  by?: Decision
  diff?: PrintDiff
  /** Only in `accepted`: degrees, seen from above, that the whole building has turned since. Nothing changed inside it. */
  turned?: number
  /** Only in `open`: something like it was accepted, and nobody can say if this is that one. */
  why?: UnknownWhy | ClashUnknownWhy
}

// ── Clashes between two versions ──────────────────────────────────────────────

/**
 * - `resolved`: both elements are still there, both models were measured in both
 *   runs, the pair of models was crossed, and they do not cross any more.
 * - `gone`: one of the two elements is not in its model any more.
 * - `unknown`: a side was not measured, or an element could not be recognised.
 */
export type ClashState = 'new' | 'same' | 'resolved' | 'gone' | 'unknown'
export type ClashUnknownWhy = 'side-not-measured' | 'not-recognised' | 'no-shape' | 'list-cut' | 'side-missing' | 'first-run' | 'other-tolerance'
  /** They still cross, and now it is counted as a normal crossing (round-clash/design). */
  | 'normal'
  /** The two models do not meet anywhere in this version. */
  | 'apart'
  /** One of the two models moved as a whole and the other did not go with it. */
  | 'model-moved'
export interface ClashTrend {
  /** Run it is compared with. Null = there is none before it, and then nothing is new or resolved. */
  fromId: string | null
  counts: Record<ClashState, number>
  /** By index of `ClashRun.clashes` of this run: new, same or unknown. */
  now: Array<{ state: 'new' | 'same' | 'unknown'; /** Index in the run before. */ was?: number; /** Metres deeper (+) or less (−). */ deeper?: number; why?: ClashUnknownWhy; /** Only in `new`: the last version that had it, before the one it is compared with. */ back?: string }>
  /** The ones of the run before that are not here. */
  /** What `new` is said against: the version compared with and, when every version before it was looked at too, `all`. Without it, nobody can say that it had never been there. */
  against?: { label: string; all?: true }
  before: Array<{ i: number; state: 'resolved' | 'gone' | 'unknown'; why?: ClashUnknownWhy }>
  /** The `unknown` ones of `before`, by what their two elements are called now: "discipline|id~discipline|id". */
  untold?: string[]
}

// ── One decision after another ────────────────────────────────────────────────

/** The order they are shown in, and why: it is read on screen. */
/** 'built': it is already built, and this version changes it (../round-built). Before everything else: the rest is still on paper. */
export type ReviewGroup = 'built' | 'back' | 'changed' | 'new' | 'close' | 'unknown'
export const REVIEW_ORDER: readonly ReviewGroup[] = ['built', 'back', 'changed', 'new', 'close', 'unknown']

/** What proves it. Two equal pictures prove nothing: a value is shown as a value. */
export type Proof =
  | { kind: 'value'; field: string; before: string | null; after: string | null; /** What an IDS asks for, as it writes it: `one of [a, b]`, `matching /x/`, `≥ 2.2`. */ asked?: string; /** What it had before is not kept: say so, and not that it had nothing. */ unsure?: true }
  | { kind: 'views'; now: string[]; before: string[] }
  | { kind: 'clash'; clash: number }
  /** It went with its element. `where`: deleted in this version, in one before it, or an element of the other discipline. */
  | { kind: 'gone'; before: string[]; where?: 'here' | 'earlier' | 'other' }
  | { kind: 'unknown'; why: UnknownWhy | ClashUnknownWhy }

export type ReviewAction = 'assign' | 'accept' | 'later' | 'close' | 'reopen' | 'keep'
/** The place of each one on the screen, and its key: 1, 2 and 3. It never changes; what changes is which one is proposed. */
export const PLACES = { decide: ['assign', 'accept', 'later'], issue: ['close', 'reopen', 'keep'] } as const satisfies Record<string, readonly ReviewAction[]>

export interface ReviewItem {
  /** The same after reloading and after making the round again: what "3 of 7" and "go back to where I was" hang from. */
  id: string
  group: ReviewGroup
  about: 'problems' | 'cause' | 'issue' | 'built'
  severity: 'error' | 'warning' | 'info'
  /** How many problems or crossings it settles. */
  size: number
  /** Of those, the ones that were not in the version before. Absent when that is not known: nothing before, or nobody had looked. */
  fresh?: number
  /** Of the new ones, how many an earlier version had fixed. */
  again?: number
  /** Of the new ones, how many the version before had too, when nobody asked for it. */
  asked?: number
  /** Of the new crossings: against which version they are new and, of those that an earlier one had, how many and which. */
  against?: NonNullable<ClashTrend['against']> & { back?: number; in?: string }
  /** It cannot be told if it is solved, and this many went with an element that was deleted. */
  gone?: number
  /** Of them, the ones that were there before this version and nobody has decided about. */
  old?: number
  /** An issue about these same clashes was marked as done before this version came, and they are still there. */
  shut?: { guid: string; n: number; by: string }
  /** Of the same cause and not in this list: somebody settled them. */
  settled?: number
  rule?: string
  /** Index in ClashRun.causes. */
  cause?: number
  /** Of a cause: metres of the deepest of the ones asked about here. One already given to somebody is not one of them. */
  most?: number
  issue?: { guid: string; n: number; title: string; assignee: string; priority: Priority; /** "Marta said it was done in v3". */ said?: Said }
  prints: Print[]
  /** Elements to show, the clearest one first. */
  els: RoundElement[]
  storeys: string[]
  proof: Proof
  /** For `changed`: what was accepted, and what is different. */
  was?: { by: Decision; diff: PrintDiff; /** How many of the accepted ones came back, and how many are added to them. */ back: number; added: number; /** They were accepted in more than one go: `by` is the last one. */ several?: true }
  /** What can be done with it, in the order of PLACES. */
  actions: ReviewAction[]
  /** The one that is proposed, 'assign' when it is not said; it is never done alone. */
  propose?: ReviewAction
  /** Settled in this version: by a decision or by the issue. */
  done?: { what: ReviewAction; at: string; by: string; decision?: string }
}

// ── What a person answered ────────────────────────────────────────────────────

/** What came back from the person who has it. It closes nothing: the next version confirms it. */
export interface Said {
  /** One answer pasted twice is one answer. */
  id: string
  at: string
  by: string
  what: 'done' | 'question' | 'not-mine'
  /** Version of the sheet it answers. */
  label: string
  deliveryId: string
  note?: string
  /** When it was pasted here, by the clock of this computer. `at` is of theirs and has no seconds. */
  kept?: string
  /** Only in what leaves, never kept: `what` in the language of who sends it. */
  word?: string
}
