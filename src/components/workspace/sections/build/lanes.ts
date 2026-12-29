// ─── The seam: what the bar of days takes from others ─────────────────────────
// docs/JOB_IN_TIME.md, "The seam between A and B". A lane is a line under the bar
// with the same width of day; a pin is the same thing on its piece, in the 3D and
// in the plan. The page draws them and knows nothing of what they are of. Days
// are written `2027-03-14`: the ten characters, that no time zone moves.
//
// Who fills them: `theirs.ts` gives the page a hook (`UseTheirs`). It is asked
// with where one is (`Here`) and answers with its lanes, its pins, and what goes
// in the side (`Theirs`).

import type { ReactNode } from 'react'

/** Others may add theirs (`addSource`): a map, the weather, a service. */
export type LaneKind = 'model' | 'group' | 'issues' | 'photos' | 'scans' | 'notes' | (string & Record<never, never>)
/** Closed has a tick, open is hollow, mine is filled with the accent, plain with ink: never only a colour. */
export type Tone = 'plain' | 'open' | 'closed' | 'mine'

export interface Mark {
  id: string; day: string
  /** Its last day, when it is more than one. */
  to?: string
  tone: Tone; label: string
  onPress(): void
}
/** With a name, from a day to another: a stage. */
export interface Band {
  id: string; label: string
  /** After the name, and fainter: "4 of 9 done". */
  sub?: string
  from: string; to: string
  onPress(): void
  /** Its ends can be dragged. Called once, when it is let go: the undo is of who keeps it. */
  onMove?(from: string, to: string): void
}
export interface Lane {
  id: string; label: string; kind: LaneKind
  /** A low drawing: how much there is in each week. The first one is of the week of `weeksFrom`; without it, of the first week of the bar. */
  weeks?: number[]; weeksFrom?: string
  marks: Mark[]; bands?: Band[]
  /** A week of its drawing was pressed; its Monday. */
  onWeek?(monday: string): void
}
/** On a piece, or in a place: metres of the project, as in the file (z is up). */
export interface Pin {
  id: string
  /** `model`: the discipline (`streamOf`) or the delivery; '' looks for the piece in all the ones that are open. */
  at: [number, number, number] | { model: string; guid: string }
  tone: Tone; label: string
  onPress(): void
  /** Which tick of "What is seen" hides it. Without it, the one of the issues. */
  kind?: LaneKind
}

// ── What can be seen ──────────────────────────────────────────────────────────
// Each line of "What is seen" is of a kind. The page has its own; who brings
// another one says here how it is called and where it goes, once, when its file
// is loaded. A kind with no lane and no pin is not offered: there is nothing in it.

export interface Source { kind: LaneKind; /** In the language of the page. */ name: (lang: string) => string; /** The ones of the page go 10 by 10: models 10, scans 20, map 30, photos 40, issues 50, notes 60. */ at: number }
const sources = new Map<string, Source>()
export const addSource = (s: Source): void => { sources.set(s.kind, s) }
export const addedSources = (): Source[] => [...sources.values()].sort((a, b) => a.at - b.at)

// ── Asked and answered ────────────────────────────────────────────────────────

/** What was pressed, to put something on it. */
export interface Pressed {
  /** Of the bar: a day, or from one to another. */
  day: string; to?: string
  /** The pieces: one when it was pressed in the 3D or the plan; none when it was the bar. */
  pieces: Array<{ guid: string; name: string; model: string; delivery: string }>
  /** Names of the tasks of the plan that build them. */
  tasks: string[]
}
export interface Here {
  projectId: string
  /** May look at this project and not change it: nothing to write is offered. */
  looks: boolean
  /** The day of the bar, and the first and last it has. */
  day: string; first: string; last: string
  /** The disciplines that move with the days now, and the ones that are seen: `streamOf`. */
  moving: readonly string[]; seen: readonly string[]
  /** The pieces that begin from a day to another, by the plan in sight. For "what is in the way". */
  begins(from: string, to: string): Array<{ guid: string; name: string; model: string; delivery: string; day: string; tasks: string[] }>
  /** Moves the bar, and lights a piece going to it. */
  go(day: string): void; look(model: string, guid: string): void
  /** A picture of what is seen now; null when there is no 3D yet. */
  picture(): Promise<Blob | null>
  /** Something of yours goes in the side: what the page had there is closed. */
  take(): void
  /** The piece is in one of the models that are read: a plan can move it, and a version can take it away. */
  has(model: string, guid: string): boolean
}
export interface Theirs {
  lanes: Lane[]; pins: Pin[]
  /** In the side instead of what the page has. `close` is called when something of the page is pressed. */
  side?: { title: string; body: ReactNode; close(): void } | null
  /** In the side when nothing is pressed: what is in the way. Nothing to say, null: the side stays closed. */
  rest?: ReactNode
  /** Under what was pressed: the line to write on it. */
  write?(at: Pressed): ReactNode
  /** Colleagues on their days, over the bar. */
  faces?: Array<{ id: string; day: string; initials: string; name: string; onPress(): void }>
  /** Beside the day in sight, in a line: who is being followed. */
  told?: ReactNode
  /** Lines of yours in "More". */
  menu?(close: () => void): ReactNode
  /** Over the page: a notice with its undo, a window of yours. */
  over?: ReactNode
}
export type UseTheirs = (here: Here) => Theirs
export const NOTHING: Theirs = { lanes: [], pins: [] }
