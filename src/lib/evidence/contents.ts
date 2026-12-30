// ─── What there is in a room, of every model ─────────────────────────────────
// From the box that is kept of each element of the current versions: nothing is
// read nor searched again. An element is of the room when its middle is in the
// outline and between its floor and the next one; what only passes is told
// apart. The storey written in the file is not trusted: it is the usual mistake,
// and the ones that say another one are counted. Pure.

import type { SnapElement } from '../compare/types'
import { placed, type Placing } from './fit'
import { inside, toEdge } from './rooms'

export interface Thing {
  /** GlobalId, class and name. */
  g: string; c: string; n: string
  /** Within `EDGE_M` of the outline, inside or outside: it may be of the other side. */
  edge?: true
  /** Its middle is somewhere else, and it goes through. */
  pass?: true
  /** The level that its file says, when it is another one. */
  says?: string
}
export interface Holding { d: string; things: Thing[]; /** It was kept before the boxes were: nobody knows what it has here. */ old?: true }
export interface HeldModel { d: string; elements: readonly SnapElement[]; /** What is done to it to put it in its place. */ move: Placing | null; /** Its storeys, already in their place. */ storeys: ReadonlyArray<{ name: string; z: number }> }

export const EDGE_M = 0.1
/** What makes the room, and what is not a thing. A slab of the whole floor has its middle in one room, and it is not in it. */
const SHELL = /^IFC(WALL|SLAB|ROOF|DOOR|WINDOW|CURTAINWALL|PLATE|OPENING|PROVISION|VOIDING|FOOTING|PILE|SPACE|SPATIAL|SITE|BUILDING$|BUILDINGSTOREY|BUILDINGELEMENTPART|VIRTUAL|GRID|ANNOTATION|EXTERNALSPATIAL|GEOGRAPHIC|PROJECT|FACILITY|REINFORC|TENDON|MECHANICALFASTENER|FASTENER)/i
/** Wider than this on the plan, its box does not say which way it goes. */
const THIN_M = 0.8
const LONG = 2.5, STEP_M = 0.2
/** A pipe under the floor covering is of the room above it. */
const UNDER_M = 0.05

export function contentsOf(ring: readonly number[], /** Height of its floor and of the next one, in metres of the project. */ low: number, high: number, models: readonly HeldModel[]): Holding[] {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); y0 = Math.min(y0, ring[i + 1]); y1 = Math.max(y1, ring[i + 1]) }
  const near = (x: number, y: number, m: number): boolean => x >= x0 - m && x <= x1 + m && y >= y0 - m && y <= y1 + m, floor = low - UNDER_M, roof = high - UNDER_M
  return models.flatMap(({ d, elements, move, storeys }) => {
    const levels = new Map<string, number | null>(); for (const s of storeys) { const k = s.name.trim(); levels.set(k, levels.has(k) ? null : s.z) }
    const things: Thing[] = []; let boxes = 0, some = 0
    for (const e of elements) {
      if (!e.globalId || SHELL.test(e.ifcClass)) continue
      some++
      const b = e.geo; if (!b?.m || !b.s) continue
      boxes++
      const w = b.s[0] / 2, l = b.s[2] / 2, cx = b.m[0] + w, cy = -(b.m[2] + l), [x, y] = move ? placed(move, cx, cy) : [cx, cy], up = move?.dz ?? 0, bottom = b.m[1] + up, top = bottom + b.s[1], z = (bottom + top) / 2
      const thing: Thing = { g: e.globalId, c: e.ifcClass, n: e.name ?? '' }, at = near(x, y, EDGE_M) ? { x, y } : null, far = at && toEdge(ring, at), isIn = !!at && (inside(ring, at) || far! <= EDGE_M)
      if (isIn && z >= floor && z < roof) {
        const says = (e.storey ?? '').trim(), of = says ? levels.get(says) : undefined
        things.push({ ...thing, ...(far! <= EDGE_M ? { edge: true as const } : {}), ...(typeof of === 'number' && (of >= roof || of < floor - 0.35) ? { says } : {}) }); continue
      }
      // A riser of three floors has its middle in one of them, and it is in the three.
      const tall = Math.min(top, roof) - Math.max(bottom, floor)
      if (isIn) { if (tall >= 0.3 && b.s[1] >= LONG * 0.8 * Math.max(b.s[0], b.s[2])) things.push({ ...thing, pass: true }); continue }
      if (z < floor || z >= roof || Math.min(w, l) * 2 > THIN_M || Math.max(w, l) < LONG * Math.min(w, l)) continue
      const along = Math.max(w, l); if (!near(x, y, along)) continue
      for (let s = -along; s <= along; s += STEP_M) {
        const [px, py] = move ? placed(move, cx + (w > l ? s : 0), cy + (w > l ? 0 : s)) : [cx + (w > l ? s : 0), cy + (w > l ? 0 : s)], p = { x: px, y: py }
        if (inside(ring, p) && toEdge(ring, p) > EDGE_M) { things.push({ ...thing, pass: true }); break }
      }
    }
    return things.length ? [{ d, things }] : some && !boxes ? [{ d, things, old: true as const }] : []
  })
}

/** By class, the most first; what only passes goes after. */
export function byClass(things: readonly Thing[]): Array<{ c: string; pass: boolean; list: Thing[] }> {
  const by = new Map<string, { c: string; pass: boolean; list: Thing[] }>()
  for (const t of things) { const k = `${t.c}|${!!t.pass}`, had = by.get(k); if (had) had.list.push(t); else by.set(k, { c: t.c, pass: !!t.pass, list: [t] }) }
  return [...by.values()].sort((a, b) => +a.pass - +b.pass || b.list.length - a.list.length || a.c.localeCompare(b.c))
}
