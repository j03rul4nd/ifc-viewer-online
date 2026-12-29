// ─── Graphs that answer ──────────────────────────────────────────────────────
// docs/FIGURES.md. A graph is a question (`Ask`) with its answer. Each source
// gives facts; `answer` puts them in points, and each point has the list of the
// things it is made of. There is no second count: the figure is the length of
// that list, or the sum of its values. Pure, and plain data only.

export const ASK_VERSION = 1

export type Subject = 'issues' | 'tasks' | 'hours' | 'versions' | 'clashes' | 'photos' | 'papers' | 'pieces' | 'table'
/** What a thing is of. `stream`: one line of versions, "project/chain". */
export type Dim = 'project' | 'discipline' | 'stream' | 'state' | 'label' | 'person' | 'company' | 'fate' | 'kind' | 'floor'
export type TimeStep = 'day' | 'week' | 'month'
/** 'all': everything in one figure. A `Dim`: by kinds, without days. */
export type By = TimeStep | 'version' | 'all' | Dim
export const isTime = (b: By): b is TimeStep => b === 'day' || b === 'week' || b === 'month'

/**
 * - `there`: things that are there at the end of each stretch. Its number is how many.
 * - `count`: things that happened in the stretch.
 * - `sum`: the values of what happened in it.
 * - `half`: a half of them takes that or less. Only from `ENOUGH`.
 * - `share`: how many of how many.
 * - `one`: the value of the one thing that there is there, as the score of a version.
 */
export type How = 'there' | 'count' | 'sum' | 'half' | 'share' | 'one'
export type Unit = 'things' | 'hours' | 'days' | 'score' | 'share' | /** Cubic metres. */ 'volume'
/** With fewer, one that took a month would be "what it takes". */
export const ENOUGH = 5

export interface Fact {
  /** The thing it opens. The same one can be there twice: it was opened, and opened again. */
  key: string
  /** The day where the person is, yyyy-mm-dd. '' = nobody knows. */
  day: string
  /** Of what is there for a time: the day it stopped being. Without it, it still is. */
  until?: string
  /** The instants of those days, where they are known: the versions are told apart by them. */
  ms?: number; msUntil?: number
  value: number
  of: Partial<Record<Dim, string | readonly string[]>>
  /** Of a `share`: it is one of the ones that are. */
  yes?: true
  /** The version it is of, when it is of one and not of a day. */
  version?: string
  /** It was opened again, or it is a part of something: said in its line. */
  again?: true
}

/** A version as a place to stand: which one, when, and what it was checked with. */
export interface Mark { id: string; label: string; at: string; rules: string; /** Its line of versions, "project/chain". */ stream: string }
export type Why = 'aside' | 'unsaid' | 'no-day'
/** Everything that a question can be answered with. */
export interface FactSet {
  how: How; unit: Unit
  facts: readonly Fact[]
  /** What does not count, and why. Each with what it is of, so that a question about one project does not tell of the others. */
  left?: ReadonlyArray<{ why: Why; key: string; of: Fact['of'] }>
  /** From which day something can be known, by project. Before it there is a gap and not a nought. */
  since?: Readonly<Record<string, string>>
  marks?: readonly Mark[]
  /** Versions of which nobody can say it here, and why. */
  unknown?: Readonly<Record<string, 'not-here' | 'cut'>>
  /** What a version changed since the one it was compared with (`from`), when it says it itself: the names of its lines are only its own. `unsure`: nobody can tell whether they were there. */
  moved?: Readonly<Record<string, { from: string; in: readonly Fact[]; out: readonly Fact[]; unsure: readonly Fact[] }>>
  /** Two versions with other rules are not joined. */
  byRules?: true
}

export type Span = { from: string; to: string } | { last: number; unit: 'day' | 'week' | 'month' } | 'all'
export type Where = Partial<Record<Dim, readonly string[]>>
export interface Ask { v: typeof ASK_VERSION; of: Subject; what: string; by: By; split?: Dim; where: Where; span: Span; form?: Form }
export type Form = 'line' | 'columns' | 'bars' | 'small'

export interface Step {
  key: string
  /** The first and the last day it has, cut by the stretch that was asked. Empty in a kind. */
  from: string; to: string
  /** It has not ended: "so far". */
  going?: true
  /** The rules are others than in the step before: the line is not joined. */
  cut?: true
  mark?: Mark
}
/** Why there is no value. `few`: there are some, and too few to say it. */
export type Gap = 'before' | 'not-here' | 'cut' | 'few' | 'none'
export interface Series {
  /** Of what, by the split. '' = there is only one, or it is of none. */
  key: string
  /** The rest of them, together: the keys it holds. */
  others?: readonly string[]
  values: Array<number | null>
  gaps: Partial<Record<number, Gap>>
  /** In `there`: what came in and what went out at each step. In the others: what there is in each one. */
  into: ReadonlyArray<readonly Fact[]>
  out?: ReadonlyArray<readonly Fact[]>
  /** What came and went inside of one step: it is in no figure, and it is said. */
  passed?: ReadonlyArray<readonly Fact[]>
}
/** What moved a point since the one before. */
export interface Movement { in: readonly Fact[]; out: readonly Fact[]; /** Came and went inside of the step. */ passed: readonly Fact[]; unsure?: readonly Fact[] }
export interface Answer {
  ask: Ask; how: How; unit: Unit
  steps: Step[]; series: Series[]
  /** With a split, the whole of them, each thing once. */
  all: Series
  left: Partial<Record<Why, string[]>>
  /** A thing can be in more than one series: they do not add up to the whole. */
  over?: true
}
