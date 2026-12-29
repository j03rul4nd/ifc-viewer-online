// What the screen side needs without loading web-ifc or the clash engine.
import type { ClashElement, RoundClash } from './types'

/**
 * Metres. Less than a centimetre is drawing, not building: the figure the
 * quality gate already uses (quality-gate/clash-scan). It is
 * measured along the sides of the two elements, where they overlap least (./depth).
 */
export const TOLERANCE = 0.01
/** Triangle floats of all the files together (~240 MB). More than this and the tab dies: better to say so. */
export const MAX_FLOATS = 60_000_000

/** An element of a side. Name and place only where the file gives no GlobalId. */
export const elementKey = (e: ClashElement, at: readonly number[]): string => `${e.d}|${e.g || `${e.n}|${at.join()}`}`
export const pairKey = (c: RoundClash): string => `${elementKey(c.a, c.at)}~${elementKey(c.b, c.at)}`

/** One of the two is the ground. */
export const inGround = (c: { a: { c: string }; b: { c: string } }): boolean => [c.a.c, c.b.c].some((x) => /^IFC(GEOGRAPHICELEMENT|EARTHWORKS)/i.test(x))

/** The ones that anybody understands, whoever they are. Only of two elements that do cross: the door cannot be opened, the stair cannot be walked. */
export type Plain = 'door' | 'stair' | 'window'
const PLAIN: ReadonlyArray<[Plain, RegExp, RegExp]> = [['door', /^IFCDOOR/i, /^IFCCOLUMN/i], ['stair', /^IFCSTAIR/i, /^IFC(PIPE|DUCT)/i], ['window', /^IFCWINDOW/i, /^IFC(BEAM|COLUMN)/i]]
export function plainOf(a: string, b: string): Plain | null { return PLAIN.find(([, x, y]) => (x.test(a) && y.test(b)) || (x.test(b) && y.test(a)))?.[0] ?? null }
export const plainRank = (classes: readonly [string, string]): number => { const k = plainOf(...classes); return k ? PLAIN.findIndex((x) => x[0] === k) : PLAIN.length }
