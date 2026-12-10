// ─── model.ts ─────────────────────────────────────────────────────────────────
// Opens an IFC with web-ifc in Node for the read-only model tools, and turns
// web-ifc lines into the record shape the viewer's pure readers expect
// (ifc-item-data.ts: `_category`, `_localId`, attributes as `{ value, type }`,
// references as arrays of records, IsDefinedBy / ContainedInStructure /
// HasAssociations filled from the relationship entities).

import {
  IfcAPI,
  IFCRELDEFINESBYPROPERTIES, IFCRELDEFINESBYTYPE, IFCRELCONTAINEDINSPATIALSTRUCTURE,
  IFCRELASSOCIATESMATERIAL, IFCRELAGGREGATES,
} from 'web-ifc'

let shared: Promise<IfcAPI> | null = null

/** One web-ifc instance for the process; models are opened and closed per job. */
function getApi(): Promise<IfcAPI> {
  if (!shared) {
    shared = (async () => {
      const api = new IfcAPI()
      // Single-threaded: no pthread workers in a CLI process. In Node web-ifc
      // finds its own .wasm next to the package (the bundle keeps it external).
      await api.Init(undefined, true)
      return api
    })()
    shared.catch(() => { shared = null })
  }
  return shared
}

/** Open the bytes, run `fn`, always close the model. Callers wrap this in the heavy limiter. */
export async function withModel<T>(bytes: Uint8Array, fn: (m: OpenModel) => T | Promise<T>): Promise<T> {
  const api = await getApi()
  const modelId = api.OpenModel(bytes, { COORDINATE_TO_ORIGIN: false })
  if (modelId < 0) throw new Error('web-ifc could not open this file.')
  try {
    return await fn(new OpenModel(api, modelId))
  } finally {
    try { api.CloseModel(modelId) } catch { /* already gone */ }
  }
}

type Raw = Record<string, unknown>
type Line = Record<string, unknown> & { expressID: number; type: number }
type Attr = { type?: number; value?: unknown; name?: string }

const REF = 5
/** Attributes that lead into geometry, placement or history: never needed by the readers. */
const SKIP = new Set(['OwnerHistory', 'ObjectPlacement', 'Representation', 'RepresentationMaps', 'Dimensions', 'ContextOfItems'])
const SPATIAL = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|FACILITY|FACILITYPART|BRIDGE|BRIDGEPART|ROAD|ROADPART|RAILWAY|RAILWAYPART|MARINEFACILITY|MARINEPART|EXTERNALSPATIALELEMENT|SPATIALZONE)$/
const MAX_DEPTH = 6
const CACHE_MAX = 50_000
/** Records not worth keeping: placed products (one per element) and relationships. */
const PRODUCT = /^IFC(BEAM|COLUMN|MEMBER|PLATE|WALL|SLAB|DOOR|WINDOW|ROOF|STAIR|RAILING|COVERING|FURNISHING|FLOW|DUCT|PIPE|CABLE|BUILDINGELEMENT|MECHANICALFASTENER|ELEMENTASSEMBLY|FOOTING|PILE|CURTAINWALL|OPENINGELEMENT|REL)/

const isAttr = (v: unknown): v is Attr => !!v && typeof v === 'object' && !Array.isArray(v)

export class OpenModel {
  private cache = new Map<number, Raw>()
  private building = new Set<number>()
  private rels: {
    definedBy: Map<number, number[]>
    containedIn: Map<number, number>
    associations: Map<number, number[]>
    parent: Map<number, number>
    contained: Map<number, number[]>
  } | null = null

  constructor(readonly api: IfcAPI, readonly modelId: number) {}

  line(id: number): Line | null {
    try { return this.api.GetLine(this.modelId, id, false, false) as Line } catch { return null }
  }

  /** Class name as web-ifc spells it, upper case (IFCWALL). */
  private classByType = new Map<number, string>()

  className(id: number): string {
    try {
      const t = this.api.GetLineType(this.modelId, id)
      let n = this.classByType.get(t)
      if (n === undefined) { n = String(this.api.GetNameFromTypeCode(t)).toUpperCase(); this.classByType.set(t, n) }
      return n
    } catch { return 'UNKNOWN' }
  }

  ids(typeCode: number): number[] {
    try {
      const v = this.api.GetLineIDsWithType(this.modelId, typeCode)
      const out: number[] = []
      for (let i = 0; i < v.size(); i++) out.push(v.get(i))
      return out
    } catch { return [] }
  }

  typeCode(className: string): number | null {
    try {
      const c = this.api.GetTypeCodeFromName(className.toUpperCase())
      return typeof c === 'number' && c > 0 ? c : null
    } catch { return null }
  }

  schema(): string | null {
    try { return String(this.api.GetModelSchema(this.modelId)) || null } catch { return null }
  }

  totalLines(): number {
    try { return this.api.GetAllLines(this.modelId).size() } catch { return 0 }
  }

  /** Relationship indexes, read once. */
  relations() {
    if (this.rels) return this.rels
    const definedBy = new Map<number, number[]>()
    const associations = new Map<number, number[]>()
    const containedIn = new Map<number, number>()
    const contained = new Map<number, number[]>()
    const parent = new Map<number, number>()
    const refs = (v: unknown): number[] => (Array.isArray(v) ? v : [v]).filter(isAttr).filter((a) => a.type === REF && typeof a.value === 'number' && a.value > 0).map((a) => a.value as number)
    const push = (m: Map<number, number[]>, k: number, v: number) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
    for (const id of this.ids(IFCRELDEFINESBYPROPERTIES)) {
      const l = this.line(id); if (!l) continue
      for (const def of refs(l.RelatingPropertyDefinition)) for (const o of refs(l.RelatedObjects)) push(definedBy, o, def)
    }
    for (const id of this.ids(IFCRELDEFINESBYTYPE)) {
      const l = this.line(id); if (!l) continue
      for (const t of refs(l.RelatingType)) for (const o of refs(l.RelatedObjects)) push(definedBy, o, t)
    }
    for (const id of this.ids(IFCRELASSOCIATESMATERIAL)) {
      const l = this.line(id); if (!l) continue
      for (const m of refs(l.RelatingMaterial)) for (const o of refs(l.RelatedObjects)) push(associations, o, m)
    }
    for (const id of this.ids(IFCRELCONTAINEDINSPATIALSTRUCTURE)) {
      const l = this.line(id); if (!l) continue
      for (const s of refs(l.RelatingStructure)) for (const e of refs(l.RelatedElements)) { containedIn.set(e, s); push(contained, s, e) }
    }
    for (const id of this.ids(IFCRELAGGREGATES)) {
      const l = this.line(id); if (!l) continue
      for (const p of refs(l.RelatingObject)) for (const c of refs(l.RelatedObjects)) parent.set(c, p)
    }
    this.rels = { definedBy, containedIn, associations, parent, contained }
    return this.rels
  }

  /** Every non-spatial product placed in or aggregated under the spatial tree, by id. */
  elementIds(): number[] {
    const r = this.relations()
    const out = new Set<number>(r.containedIn.keys())
    for (const c of r.parent.keys()) if (!SPATIAL.test(this.className(c))) out.add(c)
    return [...out].sort((a, b) => a - b)
  }

  /** The storey (or nearest spatial container) an element sits in. */
  storeyOf(id: number): number | null {
    const r = this.relations()
    let cur: number | undefined = r.containedIn.get(id) ?? r.parent.get(id)
    let first: number | null = null
    for (let i = 0; cur !== undefined && i < 32; i++) {
      const cls = this.className(cur)
      if (SPATIAL.test(cls)) {
        first ??= cur
        if (cls === 'IFCBUILDINGSTOREY') return cur
      }
      cur = r.containedIn.get(cur) ?? r.parent.get(cur)
    }
    return first
  }

  /** A line as a record with its references expanded (bounded depth, shared nodes cached). */
  record(id: number, depth = MAX_DEPTH): Raw | null {
    const hit = this.cache.get(id)
    if (hit) return hit
    if (this.building.has(id) || depth < 0) return null
    const l = this.line(id)
    if (!l) return null
    this.building.add(id)
    const out: Raw = { expressID: id, _localId: { value: id }, _category: { value: this.className(id) } }
    for (const [k, v] of Object.entries(l)) {
      if (k === 'expressID' || k === 'type' || SKIP.has(k) || v === null || v === undefined) continue
      const c = this.convert(v, depth)
      if (c !== undefined) out[k] = c
    }
    this.building.delete(id)
    // Only shared nodes (psets, types, materials, units...) are kept; products are not.
    if (depth === MAX_DEPTH && !PRODUCT.test(String((out._category as { value: string }).value))) {
      if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value as number)
      this.cache.set(id, out)
    }
    return out
  }

  private convert(v: unknown, depth: number): unknown {
    if (Array.isArray(v)) {
      if (v.length && v.every((x) => isAttr(x) && x.type === REF)) {
        return depth > 0 ? v.map((x) => this.record((x as Attr).value as number, depth - 1)).filter(Boolean) : undefined
      }
      const values = v.map((x) => (isAttr(x) ? x.value : x)).filter((x) => x === null || ['string', 'number', 'boolean'].includes(typeof x))
      const first = v.find(isAttr) as Attr | undefined
      return { value: values, ...(first?.name ? { type: first.name } : {}) }
    }
    if (!isAttr(v)) return { value: v }
    if (v.type === REF) {
      if (typeof v.value !== 'number' || v.value <= 0 || depth <= 0) return undefined
      const r = this.record(v.value, depth - 1)
      return r ? [r] : undefined
    }
    return { value: v.value, ...(v.name ? { type: v.name } : {}) }
  }

  /**
   * An element as ifc-item-data's parseItemData reads it: the record plus its
   * property sets and type (IsDefinedBy), storey (ContainedInStructure) and
   * materials (HasAssociations).
   */
  elementRecord(id: number): Raw | null {
    const base = this.record(id)
    if (!base) return null
    const r = this.relations()
    const out: Raw = { ...base }
    const defs = (r.definedBy.get(id) ?? []).map((d) => this.withInverse(d)).filter(Boolean)
    if (defs.length) out.IsDefinedBy = defs
    const storey = this.storeyOf(id)
    const s = storey !== null ? this.record(storey, 0) : null
    if (s) out.ContainedInStructure = [s]
    const mats = (r.associations.get(id) ?? []).map((m) => this.record(m)).filter(Boolean)
    if (mats.length) out.HasAssociations = mats
    return out
  }

  /** A type object also carries its own IsDefinedBy psets and materials (IFC4). */
  private withInverse(id: number): Raw | null {
    const rec = this.record(id)
    if (!rec) return null
    const cls = String((rec._category as { value: string }).value)
    if (!/(TYPE|STYLE)$/.test(cls)) return rec
    const r = this.relations()
    const extra: Raw = {}
    const defs = (r.definedBy.get(id) ?? []).map((d) => this.record(d)).filter(Boolean)
    if (defs.length) extra.IsDefinedBy = defs
    const mats = (r.associations.get(id) ?? []).map((m) => this.record(m)).filter(Boolean)
    if (mats.length) extra.HasAssociations = mats
    return Object.keys(extra).length ? { ...rec, ...extra } : rec
  }
}
