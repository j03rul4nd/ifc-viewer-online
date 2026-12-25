// ─── Clashes of a round: many crossings, few decisions ───────────────────────
// The latest version of each discipline is measured against the others, and
// the crossings are gathered by what probably causes them. Every cause is a
// rule a person can check on screen, never a guess.

import type { FitSay, Placing } from '../../evidence/fit'
import type { Affected } from '../round-affected/types'
import type { RoundHoles } from '../round-holes/types'

export const CLASH_RUN_VERSION = 1

export interface ClashSide {
  deliveryId: string; stream: string; label: string; fileName: string
  /** Discipline of the project's own chain, that has no code: its file says it inside, and its name may not. */
  t?: string
  /** What the project calls it beside the others of its discipline: INT. */
  name?: string
}

/** One element in one of the sides. `d`: index in `ClashRun.sides`. */
export interface ClashElement {
  d: number; g: string; n: string; c: string; s?: string
  /** Name of its type. */
  t?: string
  /** Height of its storey, metres, in the file's own coordinates. The name of a storey changes between sides; its height does not. */
  z?: number
}

/** Whether a model was where it goes when it was crossed (lib/evidence/seats). */
export interface ClashSeat {
  /** What was done to it before crossing it: `at` and the rest of a clash are in the coordinates of the project, not in the ones of its file. */
  p?: Placing
  /** It fits with the others, or somebody who looked said so. Without it, no clashes between it and the others means nothing. */
  ok: boolean
  say: FitSay
  /** What is out of place is the correction that somebody accepted: as its file says, it fits. */
  spare?: true
  /** Nothing is against it, and nothing drawn proves it. */
  likely?: boolean
  /** Side it was looked at with. */
  with?: number
  /** Degrees it is turned; metres it is away, or from where it fits. */
  turn?: number; by?: number
  /** Of one that is apart: metres to where it fits, when that is known. `by` is only the empty space between the two. */
  step?: number
  /** In plan it agrees, and its floors are this many metres higher: it is not in its place until somebody says so. */
  floors?: number
}

export interface RoundClash {
  a: ClashElement
  b: ClashElement
  /** They cross; or one is a copy on top of the other. */
  kind: 'hard' | 'duplicate'
  /** Metres one goes into the other, as the engine measures it. Absent when it could not. */
  depth?: number
  /** Where, in metres, IFC axes (x east, y north, z up), in the file's own coordinates. */
  at: [number, number, number]
  /** Height of the middle of what they share. `at` is any point where they touch; this one can be compared between storeys. */
  mid?: number
  /** Middle of b seen from the middle of a, metres, IFC axes. Moving both does not change it. Absent in the runs made before it was kept. */
  rel?: [number, number, number]
  /** Sides of the box the two share, metres, the longest first. A beam that grows evenly on both sides goes no deeper and its middle stays: only this says it. Absent in the runs made before it was kept. */
  size?: [number, number, number]
}

/**
 * Why several crossings are one decision. In the order they are tried: a
 * crossing belongs to the first that explains it, and to one only.
 */
export type CauseKind =
  /** Most of one model crosses the other the same way: it is out of place as a whole. */
  | 'moved-model'
  /** Copies on top of each other. */
  | 'duplicates'
  /** One element crosses many: move or open that one. */
  | 'one-element'
  /** The same pair of types at the same height or offset, storey after storey. */
  | 'repeated'
  /** The same kind of element against the same kind, on the same storey. */
  | 'same-pair'
  /** Alone. */
  | 'single'

export interface ClashCause {
  /** Stable between runs when the elements are the same. */
  id: string
  kind: CauseKind
  /** Indexes in `ClashRun.clashes`. */
  clashes: number[]
  /** The one element, for 'one-element'. */
  main?: ClashElement
  /** Classes on each side, the most common first. */
  classes: [string, string]
  storeys: string[]
  /** Numbers the sentence needs ({{n}} crossings, metres of the shift…). */
  params: Record<string, string | number>
  /** The deepest crossing: the one to show first. */
  show: number
}

export interface ClashRun {
  v: typeof CLASH_RUN_VERSION
  /** The delivery whose round asked for it. */
  id: string
  projectId: string
  at: string
  sides: ClashSide[]
  /** One for each side. Absent when it was not looked at: then it is not known if the models were in their place. */
  seats?: ClashSeat[]
  clashes: RoundClash[]
  /** All the crossings found; `clashes` keeps at most MAX_CLASHES. */
  total: number
  cut?: boolean
  /** Together they cover every crossing in `clashes`, once each. */
  causes: ClashCause[]
  /** What was not measured. Shown whenever there is any: 0 clashes means nothing without it. */
  notChecked: Array<{ side: ClashSide; why: 'no-file' | 'too-big' | 'unreadable' | /** Not of its real size: everything in it would cross everything. */ 'units' }>
  /** Elements that should have been measured and have no shape. */
  noShape: number
  /** The same ones by class. Absent in the runs made before it was kept. */
  noShapeOf?: Record<string, number>
  /** Left out because they are drawn that way on purpose, counted by reason (./design). */
  byDesign?: Partial<Record<'twice' | 'covering' | 'mounted' | 'embedded', number>>
  /** Reinforcement that was not measured, by side: with its bars that model does not fit in memory (./read). Shown whenever there is any. */
  steel?: Array<{ d: number; n: number }>
  /** Pairs of sides (indexes) that do not even meet in space: 0 clashes between them means nothing. */
  apart?: Array<[number, number]>
  /** A model has been put in another place since, so this is of another moment. Said by whoever reads it (decide/open), never kept. */
  elsewhere?: true
  /** What goes through walls and slabs, and whether it has its hole (round-holes). Absent: nobody has looked yet. */
  holes?: RoundHoles
  /** Then, how each one sits today. Not kept: it is worked out when it is read. */
  today?: ClashSeat[]
  /** Crossings less deep than this were left out, in metres. */
  tolerance: number
  ms: number
  /** Elements of the issues that have another GlobalId in these versions: the one in the issue → the one here. */
  renamed?: Record<string, string>
  /** What the versions that arrived did to the others (../round-affected). Absent: nobody looked. */
  affected?: Affected[]
}
export const MAX_CLASHES = 20_000
