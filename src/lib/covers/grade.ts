// ─── The colours of a cover ───────────────────────────────────────────────────
// The ones of the file, brought together: a red of a CAD layer at full strength
// shouts over the building. A model that has no colours of its own gets quiet
// ones by class, the same always. Pure.

import type { V3 } from './camera'

type RGBA = readonly [number, number, number, number]

/** theme-allow-color: of the picture. By class, only for a model without colours. */
const BY_CLASS: Array<[RegExp, V3]> = [
  [/^IFC(WALL|WALLSTANDARDCASE)$/, [0.89, 0.87, 0.83]], [/^IFC(SLAB|FOOTING|PILE)/, [0.76, 0.75, 0.72]], [/^IFCROOF$/, [0.62, 0.45, 0.38]], [/^IFC(COLUMN|BEAM|MEMBER)/, [0.66, 0.68, 0.70]],
  [/^IFCDOOR/, [0.60, 0.46, 0.33]], [/^IFC(WINDOW|CURTAINWALL|PLATE)/, [0.55, 0.65, 0.70]], [/^IFC(STAIR|RAMP|RAILING)/, [0.58, 0.58, 0.56]], [/^IFC(COVERING)$/, [0.84, 0.82, 0.78]],
  [/^IFC(DUCT|AIRTERMINAL|FAN|DAMPER)/, [0.42, 0.61, 0.76]], [/^IFC(PIPE|VALVE|PUMP|SANITARY|WASTE)/, [0.18, 0.50, 0.55]], [/^IFC(CABLE|ELECTRIC|LIGHT|OUTLET|SWITCH|JUNCTION)/, [0.84, 0.66, 0.36]], [/^IFC(FIRE|ALARM)/, [0.76, 0.38, 0.32]],
  [/^IFC(FLOW|DISTRIBUTION|ENERGY|UNITARY|BOILER|TANK|CHILLER)/, [0.24, 0.48, 0.60]], [/^IFC(FURNI)/, [0.72, 0.62, 0.50]], [/^IFC(SITE|GEO|EARTH|SOLID)/, [0.68, 0.70, 0.58]],
]
const PLAIN: V3 = [0.80, 0.78, 0.74]
export const byClass = (cls: string): V3 => BY_CLASS.find(([r]) => r.test(cls))?.[1] ?? PLAIN

/** It has nothing but greys that a program put because nobody chose: one or two, on almost everything. */
export function isPlain(colors: ArrayLike<number>, weight: ArrayLike<number>): boolean {
  const by = new Map<number, number>()
  let all = 0
  for (let i = 0; i < weight.length; i++) { const [r, g, b] = [colors[i * 4], colors[i * 4 + 1], colors[i * 4 + 2]], grey = Math.max(r, g, b) - Math.min(r, g, b) < 10; all += weight[i]; const k = grey ? r >> 4 : 1000; by.set(k, (by.get(k) ?? 0) + weight[i]) }
  const coloured = by.get(1000) ?? 0, greys = [...by].filter(([k]) => k !== 1000).sort((a, b) => b[1] - a[1])
  return all > 0 && coloured / all < 0.02 && (greys[0]?.[1] ?? 0) / all > 0.92
}

/** The colour as the cover has it: quieter, neither black nor pure white. */
export function grade(c: RGBA): RGBA {
  const [r, g, b, a] = c, l = 0.299 * r + 0.587 * g + 0.114 * b, sat = Math.max(r, g, b) - Math.min(r, g, b)
  const keep = 1 / (1 + 1.7 * sat * sat + 0.3 * sat), tone = 0.25 + 0.69 * l
  return [r, g, b].map((x) => Math.min(0.95, Math.max(0.1, tone + (x - l) * keep))).concat(a) as unknown as RGBA
}

/** Something thin on paper needs body: the same colour, never pale. */
export function ink(c: RGBA): RGBA { const l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], k = Math.min(1, 0.52 / Math.max(l, 0.01)); return [c[0] * k, c[1] * k, c[2] * k, c[3]] }
