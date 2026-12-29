// ─── The elements of the model, by what a table may call them ────────────────
// From the light copy of each version. The same element in two models is one.

import type { SnapElement } from '../../compare/types'
import { keyOf, loose, plain } from './keys'
import type { By } from './types'

export interface Thing { /** Its class, without the "standard case" of the old versions. */ c: string; /** Its GlobalId; of a zone that somebody drew, its own id. */ g: string; /** The name of what holds it: its storey, or its room. */ s: string }
interface Names { exact: Map<string, number[]>; loose: Map<string, number[]> }
export interface ModelIndex { things: Thing[]; of: Record<By, Names>; at: Map<string, number>; /** How many there are of each class, only of what is built. */ count: Map<string, number> }

const SPATIAL = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|SPATIALZONE|FACILITY|FACILITYPART\w*|BRIDGE|BRIDGEPART|ROAD|ROADPART|RAILWAY|RAILWAYPART|MARINEFACILITY|MARINEPART|EXTERNALSPATIAL\w*)$/
const NOT_BUILT = /^IFC(OPENING\w*|VIRTUALELEMENT|ANNOTATION|GRID|PROJECTIONELEMENT)$/
const STOREY = 'IFCBUILDINGSTOREY', ROOM = /^IFC(SPACE|SPATIALZONE)$/
const put = (m: Map<string, number[]>, k: string, i: number): void => { const l = m.get(k); if (!l) m.set(k, [i]); else if (l[l.length - 1] !== i && !l.includes(i)) l.push(i) }
const names = (): Names => ({ exact: new Map(), loose: new Map() })
const text = (v: unknown): string => (typeof v === 'string' ? plain(v) : typeof v === 'number' ? String(v) : '')

/** `zones`: the pieces of a floor that somebody drew and named. */
export function indexModels(models: ReadonlyArray<{ d: string; elements: readonly SnapElement[] }>, zones: ReadonlyArray<{ id: string; name: string }> = []): ModelIndex {
  const ix: ModelIndex = { things: [], of: { guid: names(), tag: names(), name: names(), storey: names(), zone: names() }, at: new Map(), count: new Map() }
  const add = (by: By, name: string, i: number): void => { if (!name) return; put(ix.of[by].exact, name, i); if (by !== 'guid') put(ix.of[by].loose, loose(name), i) }
  const storey = (name: string, g: string): void => { if (name && !ix.of.storey.loose.has(loose(name))) { ix.things.push({ c: STOREY, g, s: '' }); add('storey', name, ix.things.length - 1) } }
  const from = new Map<string, string>()
  for (const { d, elements } of models) for (const e of elements) {
    const g = e.globalId ?? '', c = e.ifcClass.toUpperCase().replace(/(ELEMENTED|STANDARD)CASE$/, ''), name = text(e.name ?? e.attributes?.Name), other = g ? from.get(g) : undefined
    if (other !== undefined && other !== d) continue
    // Two models of a building have the same storeys, each with its own identifier.
    if (c === STOREY && ix.of.storey.loose.has(loose(name))) { if (g) { const i = ix.of.storey.loose.get(loose(name))![0]; put(ix.of.guid.exact, g, i); ix.at.set(g, i); from.set(g, d) } continue }
    const i = ix.things.push({ c, g, s: text(e.storey) }) - 1
    if (g) { put(ix.of.guid.exact, g, i); from.set(g, d); if (!ix.at.has(g)) ix.at.set(g, i) }
    if (c === STOREY) { add('storey', name, i); add('storey', text(e.attributes?.LongName), i); continue }
    if (ROOM.test(c)) { add('zone', name, i); add('zone', text(e.attributes?.LongName), i); continue }
    if (SPATIAL.test(c)) continue
    if (!NOT_BUILT.test(c)) ix.count.set(c, (ix.count.get(c) ?? 0) + 1)
    add('name', name, i)
    // Revit writes the number of the element at the end of its name, and most exports in its tag too.
    add('tag', text(e.attributes?.Tag) || (/:(\d{4,})$/.exec(name)?.[1] ?? ''), i)
  }
  // A storey that has elements and is not itself in the copy.
  for (const { c, s } of [...ix.things]) if (s && !SPATIAL.test(c) && !ix.of.zone.exact.has(s)) storey(s, '')
  for (const z of zones) { const n = plain(z.name); if (n) add('zone', n, ix.things.push({ c: '', g: z.id, s: '' }) - 1) }
  return ix
}
const NONE: readonly number[] = []
/** The ones that are called so: written the same, or else whatever its capitals. */
export function find(ix: ModelIndex, by: By, cell: string): readonly number[] { const k = keyOf(by, cell), n = ix.of[by]; return !k ? NONE : n.exact.get(k) ?? (by === 'guid' ? NONE : n.loose.get(loose(k)) ?? NONE) }
