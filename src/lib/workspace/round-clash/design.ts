// ─── What crosses on purpose ─────────────────────────────────────────────────
// Four things are drawn one inside the other and nobody has to decide anything.
// They are left out and counted (`ClashRun.byDesign`), never silently. When in
// doubt it is a clash. Openings and spaces never get here (NEVER_TESTED).

import type { ReadElement } from './read'

export type DesignReason =
  /** The same column, wall or slab in two models, in the same place. */
  | 'twice'
  /** A lining, a ceiling or insulation on what it covers. */
  | 'covering'
  /** Made to sit in the other: a socket in a wall, a light in a ceiling, a post in a slab. */
  | 'mounted'
  /** Steel inside concrete. */
  | 'embedded'

export interface Tested extends ReadElement { d: number; stream: string; /** x0 y0 z0 x1 y1 z1, metres. */ box: ArrayLike<number> }

const TWIN: Array<[string, RegExp]> = [
  ['frame', /^IFC(COLUMN|BEAM|MEMBER)(STANDARDCASE)?$/], ['wall', /^IFCWALL(STANDARDCASE|ELEMENTEDCASE)?$/],
  ['slab', /^IFC(SLAB|ROOF)(STANDARDCASE|ELEMENTEDCASE)?$/], ['base', /^IFC(FOOTING|PILE)$/], ['stair', /^IFC(STAIR|RAMP)(FLIGHT)?$/],
]
/** The kinds two disciplines both draw: only these can be "the same thing twice". */
export const twinFamily = (c: string): string | null => TWIN.find(([, r]) => r.test(c))?.[0] ?? null

const HOST = /^IFC(WALL|SLAB|ROOF|COLUMN|BEAM|MEMBER|PLATE|STAIR|RAMP|FOOTING|CURTAINWALL)/
const WALLISH = /^IFC(WALL|PLATE|CURTAINWALL|COVERING)/
const DEVICE = /^IFC(OUTLET|SWITCHINGDEVICE|LIGHTFIXTURE|LAMP|JUNCTIONBOX|ALARM|SENSOR|CONTROLLER|ACTUATOR|UNITARYCONTROLELEMENT|DISTRIBUTIONCONTROLELEMENT|COMMUNICATIONSAPPLIANCE|AUDIOVISUALAPPLIANCE|FIRESUPPRESSIONTERMINAL)/
const STEEL = /^IFC(REINFORCING|TENDON|FASTENER|MECHANICALFASTENER|DISCRETEACCESSORY)/

/** Metres a socket or the foot of a railing goes into what holds it. Deeper is out of place. */
const MOUNT = 0.15
/** Metres two drawings of the same element may differ: the figure of the clash panel for A against S (clash/quality). */
export const TWIN_SLACK = 0.025

/** Along each axis, how much two boxes share. */
const shared = (a: ArrayLike<number>, b: ArrayLike<number>, k: number): number => Math.min(a[k + 3], b[k + 3]) - Math.max(a[k], b[k])
const size = (a: ArrayLike<number>, k: number): number => a[k + 3] - a[k]

/**
 * One is inside the other, along the three axes. Not just near: a column 5 cm
 * away from its twin is not the same column drawn twice, it is a column in two
 * places, and somebody has to say which one is right. Long sides may differ 5 %
 * (a wall that ends at the axis or at the face).
 */
function sameThing(a: Tested, b: Tested): boolean {
  if (twinFamily(a.c) === null || twinFamily(a.c) !== twinFamily(b.c)) return false
  for (let k = 0; k < 3; k++) {
    const least = Math.min(size(a.box, k), size(b.box, k))
    if (shared(a.box, b.box, k) < least - Math.max(TWIN_SLACK, least > 1 ? least * 0.05 : 0)) return false
  }
  // A stair landing inside the big slab of the storey is not that slab.
  const area = (e: Tested): number => size(e.box, 0) * size(e.box, 2)
  return twinFamily(a.c) !== 'slab' || Math.min(area(a), area(b)) >= Math.max(area(a), area(b)) * 0.2
}

export function byDesign(a: Tested, b: Tested): DesignReason | null {
  if (sameThing(a, b)) return 'twice'
  const depth = Math.min(shared(a.box, b.box, 0), shared(a.box, b.box, 1), shared(a.box, b.box, 2))
  for (const [x, on] of [[a, b], [b, a]] as const) {
    // Only on what it covers: a duct through a ceiling is a clash.
    if (/^IFCCOVERING/.test(x.c) && HOST.test(on.c)) return 'covering'
    if (STEEL.test(x.c) && HOST.test(on.c)) return 'embedded'
    if (depth > MOUNT) continue
    if (DEVICE.test(x.c) && WALLISH.test(on.c)) return 'mounted'
    if (/^IFCAIRTERMINAL$/.test(x.c) && /^IFCCOVERING/.test(on.c)) return 'mounted'
    if (/^IFCRAILING/.test(x.c) && /^IFC(SLAB|STAIR|RAMP|BEAM|WALL)/.test(on.c)) return 'mounted'
  }
  return null
}
