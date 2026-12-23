// What the screen side needs without loading web-ifc or the clash engine.
import type { ClashElement, RoundClash } from './types'

/**
 * Metres. Less than a centimetre is drawing, not building: the figure the
 * quality gate already uses (quality-gate/clash-scan). The engine measures it
 * on the boxes of the two elements, along the side where they overlap least.
 */
export const TOLERANCE = 0.01
/** Triangle floats of all the files together (~240 MB). More than this and the tab dies: better to say so. */
export const MAX_FLOATS = 60_000_000

/** An element of a side. Name and place only where the file gives no GlobalId. */
export const elementKey = (e: ClashElement, at: readonly number[]): string => `${e.d}|${e.g || `${e.n}|${at.join()}`}`
export const pairKey = (c: RoundClash): string => `${elementKey(c.a, c.at)}~${elementKey(c.b, c.at)}`
