// ─── Who is affected by a new version ────────────────────────────────────────
// Measured with the shapes, before and now. It says what an element had with
// what changed and what it has today; never that it falls or whose fault it is.

import type { Placing } from '../../evidence/fit'
import type { ClashElement, ClashSide } from '../round-clash/types'

/** Metres. Nearer than this, two elements touch: rested, hung or against. */
export const CONTACT = 0.02

/** What the other element had with this one before. `same`: both models drew the same element. */
export type Had = 'hole' | 'touch' | 'same' | 'none'
/** What it has now. `unlike`: they were the same element and are not in the same place any more. */
export type Has = 'cross' | 'apart' | 'unlike' | 'gone'

export type Way = 'up' | 'down' | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface AffectedItem {
  /** The element of another discipline. `d`: index in `ClashRun.sides`. */
  x: ClashElement
  /** What changed: as it is now, or as it was when it is gone (then `d` is still the side of the new version). */
  e: ClashElement
  had: Had
  has: Has
  /** Metres one goes into the other. Not said of one that lost its hole: it is measured against the whole wall, as if the hole were not there. */
  depth?: number
  /** Metres between them now; or between the two that were one. */
  gap?: number
  /** Metres `e` moved, when it kept its size. Absent: it changed in another way, or it is new. */
  moved?: number
  /** Which way, when nearly all of it is one: up, down, or eighths of a turn from the north of the project, clockwise. In the axes of its file. */
  way?: Way
  /** Metres of the only side of `e` that changed, before and now; `up`: its height. Absent when more than one did: what is measured then is its box, and not it. */
  side?: { was: number; is: number; up?: true }
  /** `e` did not exist before. */
  fresh?: true
  /** Names of what `x` still touches in the new version. Only when it lost a contact. */
  still?: string[]
  /** Metres, IFC axes, in the coordinates of the project. */
  at: [number, number, number]
}

/** What an element of another discipline had, and lost, with one that changed. `pair`: as in the clashes (../round-clash/pairs). */
export interface Lost { pair: string; had: Exclude<Had, 'none'> }

export interface AffectedCount { stream: string; /** Crossed before and does not now. */ solved: number; /** Had something with what changed, and still has it. */ same: number; /** Finishes that only lost contact: a skirting away from its wall leaves nobody without anything. */ finish: number }

/**
 * Part of a clash run (`ClashRun.affected`): the same versions, in the same
 * places, so it is worth what the run is worth and it goes where the run goes.
 */
export interface Affected {
  /** Index in `ClashRun.sides` of the version that arrived. */
  d: number
  /** The one before, it is compared with. */
  from: Pick<ClashSide, 'deliveryId' | 'label' | 'fileName'>
  /** Where that one was put. */
  p?: Placing
  /** It could not be compared: then nothing is known, and nobody is said to be fine. */
  failed?: 'no-file' | 'too-big' | 'unreadable'
  /** The most important first. */
  items: AffectedItem[]
  total: number
  counts: AffectedCount[]
  /** The crossings that this version solved, with the others as they are now: `e` as it was, and `gone` when it is not there any more. Absent in a search of before this was kept, and when they were too many. */
  went?: Array<{ x: ClashElement; e: ClashElement; gone?: true }>
  /** Of the pairs of the open issues that lost something: the ones that have it again in this version. */
  again?: string[]
  /** Elements of this discipline that are not as they were. */
  changed: number
  /** Nearly all of it moved the same: metres, IFC axes. What is in `items` is what changed besides. */
  whole?: { by: [number, number, number]; n: number; /** Degrees, anticlockwise seen from above, when it turned: that is what is said of it. */ turn?: number }
}
export const MAX_AFFECTED = 2000, MAX_WENT = 1000

/** A clue, never a fact: this discipline seems to have been drawn over the version before. */
export interface OlderFit { stream: string; broke: number; solved: number }
export function fitsOlder(a: Pick<Affected, 'items' | 'counts' | 'whole'>, sides: ReadonlyArray<Pick<ClashSide, 'stream'>>): OlderFit[] {
  // With the whole model moved, everything fits worse and the reason is another.
  if (a.whole) return []
  return a.counts.flatMap(({ stream, solved }) => {
    const broke = a.items.filter((i) => i.has === 'cross' && sides[i.x.d]?.stream === stream).length
    return broke >= 3 && broke >= 4 * solved ? [{ stream, broke, solved }] : []
  })
}
