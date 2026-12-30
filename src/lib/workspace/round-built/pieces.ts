// ─── The pieces of a model, by storey and by what they are ───────────────────
// Pure. For saying what is built: only what is built counts, and a stair made of
// flights is one stair. Its parts go with it, because the place is theirs.

import type { ModelSnapshot, SnapElement } from '../../compare/types'
import type { BuiltOne, BuiltState } from './said'

/** Not something that somebody builds. */
const NOT_BUILT = /^IFC(?:PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|SPATIALZONE|ZONE|FACILITY\w*|BRIDGE(?:PART)?|ROAD(?:PART)?|RAILWAY(?:PART)?|MARINE\w*|OPENING\w*|VOIDINGFEATURE|SURFACEFEATURE|PROJECTIONELEMENT|GRID|ANNOTATION|VIRTUALELEMENT|ALIGNMENT\w*|REFERENT|PORT|DISTRIBUTIONPORT|GROUP|SYSTEM\w*|\w+SYSTEM|STRUCTURAL(?!STEEL)\w*|ACTOR|TASK|EVENT|PROCEDURE|WORK\w+|COST\w+|CONTROL|RESOURCE|ASSET|INVENTORY|\w+TYPE|\w+STYLE)$/i

export interface Piece { g: string; /** Itself and its parts: what is said of it is said of all. */ ids: string[]; n: string; c: string }
export interface Kind { c: string; pieces: Piece[] }
export interface Floor { /** '' when the model does not say. */ name: string; kinds: Kind[]; pieces: Piece[] }

const wholeOf = (e: SnapElement): number | undefined => e.partOf?.find((p) => p.relation === 'IFCRELAGGREGATES')?.parentExpressId

/** From the lowest storey; the ones of no storey at the end. */
export function floorsOf(s: ModelSnapshot): Floor[] {
  const by = new Map(s.elements.map((e) => [e.expressId, e])), times = new Map<string, number>()
  for (const e of s.elements) if (e.globalId) times.set(e.globalId, (times.get(e.globalId) ?? 0) + 1)
  const real = (e: SnapElement | undefined): e is SnapElement => !!e && !!e.globalId && times.get(e.globalId) === 1 && !NOT_BUILT.test(e.ifcClass)
  const wholes = new Map<number, Piece & { floor: string; z: number[] }>()
  for (const e of s.elements) {
    if (!real(e)) continue
    let top: SnapElement = e
    for (let k = 0; k < 12; k++) { const up = by.get(wholeOf(top) ?? -1); if (!real(up)) break; top = up }
    const p = wholes.get(top.expressId) ?? { g: top.globalId!, ids: [top.globalId!], n: top.name ?? '', c: top.ifcClass, floor: '', z: [] }
    if (e !== top) p.ids.push(e.globalId!)
    p.floor ||= top.storey || e.storey || ''
    if (e.geo) p.z.push(e.geo.c[1])
    wholes.set(top.expressId, p)
  }
  const floors = new Map<string, { z: number[]; kinds: Map<string, Piece[]> }>()
  for (const { floor, z, ...p } of wholes.values()) {
    const f = floors.get(floor) ?? { z: [] as number[], kinds: new Map<string, Piece[]>() }, c = p.c.toUpperCase().replace(/STANDARDCASE$/, '')
    const of = f.kinds.get(c); if (of) of.push(p); else f.kinds.set(c, [p])
    for (const y of z) f.z.push(y)
    floors.set(floor, f)
  }
  const middle = (l: number[]): number => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : 0)
  return [...floors].map(([name, f]) => ({ name, z: middle(f.z), kinds: [...f.kinds].map(([c, pieces]) => ({ c, pieces })).sort((a, b) => b.pieces.length - a.pieces.length || (a.c < b.c ? -1 : 1)) }))
    .sort((a, b) => Number(!a.name) - Number(!b.name) || a.z - b.z || (a.name < b.name ? -1 : 1)).map(({ name, kinds }) => ({ name, kinds, pieces: kinds.flatMap((k) => k.pieces) }))
}

export type Tally = Record<BuiltState | 'unsaid', number>
export function tallyOf(pieces: readonly Piece[], of: ReadonlyMap<string, BuiltOne>): Tally {
  const t: Tally = { done: 0, part: 0, none: 0, unsaid: 0 }
  for (const p of pieces) t[of.get(p.g)?.state ?? 'unsaid']++
  return t
}
