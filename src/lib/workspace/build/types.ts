// What an IFC says of when it is built, as it is kept: read once by file.
// docs/BUILD_TIMELINE.md

import type { Day } from './days'

/** Raise it when something is read in another way: what was kept is of no use then. */
export const BUILD_LOOK = 1

/** A side that the file does not give is null. */
export interface Span { s: Day | null; e: Day | null }
export interface Thing { id: number; g: string; c: string; /** Its name. */ n: string; tag: string; /** The storey, or what holds it. */ at: string; /** It has something to draw. */ shape: boolean }
/** Puts, takes down, or neither (it is moved, checked, looked after). */
export type Does = 'up' | 'down' | 'none'
export interface Task {
  id: number; g: string; n: string; code: string
  /** As the file says: CONSTRUCTION, RENOVATION, DEMOLITION… */
  type: string; does: Does
  /** The one it is inside of, or −1. */
  up: number
  /** It has others inside: it is a title. */
  title: boolean
  plan: Span | null; real: Span | null
  /** The schedules it is in, by their place in `schedules`. */
  in: number[]
}
export type ScheduleKind = 'planned' | 'baseline' | 'actual' | ''
export interface Schedule { n: string; kind: ScheduleKind; tasks: number }
/** Two tasks, the one that waits second. `kind`: START_START, FINISH_START… */
export interface Wait { a: number; b: number; kind: string }
/** A property of the elements that looks like a day or like a phase. */
export interface Clue {
  set: string; name: string; what: 'day' | 'phase'
  /** The different values, in the order they were found; `of` says the one of each element, by their places. */
  values: string[]; of: Int32Array
}
export interface BuildFile {
  look: number; schema: string
  things: Thing[]; tasks: Task[]; schedules: Schedule[]; waits: Wait[]; clues: Clue[]
  /** What comes out of a task and what goes into it: task, thing, task, thing… */
  out: Int32Array; into: Int32Array
  /** Whole, part, whole, part… */
  parts: Int32Array
  /** Tasks that name a storey or a room and not its elements. */
  places: number
  /** Tasks whose days are the early ones: it gives no others. */
  early: number
}
