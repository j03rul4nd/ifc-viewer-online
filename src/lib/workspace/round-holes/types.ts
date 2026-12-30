// ─── Does it have its hole ──────────────────────────────────────────────────
// What goes through a wall or a slab, and whether somebody left a hole for it.
// Not a structural check nor a fire one.

import type { ClashElement } from '../round-clash/types'

export type HoleAnswer =
  /** It goes through a hole of that wall, all of its thickness, and fits. */
  | 'made'
  /** There is a hole and it does not fit whole: `short` says by how much. */
  | 'tight'
  /** No hole, and somebody asks for it in its model (`by`). `short`: what is asked is too small. */
  | 'asked'
  | 'none'
  /** The wall has no two flat faces (it is curved, or odd): nobody can say. */
  | 'unseen'

export interface Passing {
  x: ClashElement
  host: ClashElement
  says: HoleAnswer
  /** Metres. */
  short?: number
  /** The hole, or the asking for it. A hole drawn in the shape of the wall has none. */
  by?: ClashElement
  /** It goes through where a door or a window is: that hole is not for it. */
  door?: true
  /** It does not come out at the other side: it ends inside, or runs along inside. */
  way?: 'ends' | 'along'
  /** Its insulation is counted, because the file says it has one. */
  skin?: true
  /** The same wall, drawn in another model: its place in the list. */
  twin?: number
  /** It has its hole here and not in the layer that stands against this one: the place of that one in the list. */
  layer?: number
}
export interface Idle { d: number; /** Of the hole. */ g: string; n: string; host: ClashElement }
export interface RoundHoles {
  list: Passing[]
  /** All of them, when the list is cut. */
  total: number
  /** Holes that go all through, with no door nor window, and nothing in them. Only looked for when there are services. */
  idle: Idle[]
  /** Models that have no holes for services drawn: one sentence, and not a list. `n`: what goes through its walls; `made`: how much of it has a hole. */
  mute: Array<{ d: number; n: number; made: number }>
}
/** More than these and the project does not fit in the browser. */
export const MAX_PASSING = 6000

/** A hole of a wall or an asking for one, as the file has it. */
export interface VoidInfo { g: string; n: string; c: string; /** Index of its wall in the elements of the file; -1 for one that is asked. */ host: number; /** With its door or its window. */ filled: boolean; asked: boolean }
/** Triangles as those of a file (round-clash/read): each relative to its own origin. */
export interface Voids { list: VoidInfo[]; positions: Float32Array; offsets: Uint32Array; origins: Float64Array; /** Insulation and what it covers, as indexes of the elements of the file. */ covers: Array<[number, number]> }
