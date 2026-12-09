// Qto probe (F4c, D-444): extrusion length and mesh volume/area of the
// requested elements, streamed in batches with every geometry freed. Runs in
// the validation worker only, and only over the ids it is given (never the
// whole model). Results are in SI (m, m², m³); the project's own units travel
// with them so the planner can write values in project units.
import {
  type IfcAPI,
  IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCSLABSTANDARDCASE, IFCBEAM, IFCBEAMSTANDARDCASE,
  IFCCOLUMN, IFCCOLUMNSTANDARDCASE, IFCMEMBER, IFCMEMBERSTANDARDCASE, IFCPLATE, IFCPLATESTANDARDCASE,
  IFCRELDEFINESBYPROPERTIES, IFCELEMENTQUANTITY, IFCRELASSOCIATESMATERIAL, IFCMATERIAL,
  IFCEXTRUDEDAREASOLID, IFCRECTANGLEPROFILEDEF, IFCISHAPEPROFILEDEF, IFCLSHAPEPROFILEDEF, IFCUSHAPEPROFILEDEF,
  IFCTSHAPEPROFILEDEF, IFCRECTANGLEHOLLOWPROFILEDEF, IFCCIRCLEHOLLOWPROFILEDEF, IFCBOOLEANCLIPPINGRESULT, IFCBOOLEANRESULT,
  IFCPROJECT, IFCSIUNIT, IFCCONVERSIONBASEDUNIT, IFCMEASUREWITHUNIT,
} from 'web-ifc'
import { PROBE_LEAN_LIMIT, type ProbeOptions } from './options'

export type QtoClass = 'IfcWall' | 'IfcSlab' | 'IfcBeam' | 'IfcColumn' | 'IfcMember' | 'IfcPlate'

/** Factors from one project unit to SI (m, m², m³, kg). */
export interface ProjectUnitFactors { length: number; area: number; volume: number; mass: number }

export interface QtoProbeElement {
  expressId: number
  ifcClass: QtoClass
  name: string
  /** Extrusion depth, m (null when the body is not a plain extrusion). */
  depth: number | null
  /** Rectangle profile of the extrusion, m (walls: length × width). */
  profileX: number | null
  profileY: number | null
  /** Exact section area of a parametric profile, m² (null = use volume / depth). */
  sectionArea: number | null
  /** Closed-mesh volume, m³, and outer surface area, m². */
  volume: number
  area: number
  /** Material names say steel (steel/acero/S235/S355…). */
  steel: boolean
  materials: string[]
  /** Names of the element's existing IfcElementQuantity sets. */
  existingQtos: string[]
}

export interface QtoProbeExcluded {
  expressId: number
  ifcClass: string
  reason: 'unsupported-class' | 'no-geometry' | 'open-mesh'
}

export interface QtoProbeResult {
  kind: 'qto'
  schema?: string
  units?: ProjectUnitFactors
  elements?: QtoProbeElement[]
  excluded?: QtoProbeExcluded[]
}

const CLASS_OF: Record<number, QtoClass> = {
  [IFCWALL]: 'IfcWall', [IFCWALLSTANDARDCASE]: 'IfcWall',
  [IFCSLAB]: 'IfcSlab', [IFCSLABSTANDARDCASE]: 'IfcSlab',
  [IFCBEAM]: 'IfcBeam', [IFCBEAMSTANDARDCASE]: 'IfcBeam',
  [IFCCOLUMN]: 'IfcColumn', [IFCCOLUMNSTANDARDCASE]: 'IfcColumn',
  [IFCMEMBER]: 'IfcMember', [IFCMEMBERSTANDARDCASE]: 'IfcMember',
  [IFCPLATE]: 'IfcPlate', [IFCPLATESTANDARDCASE]: 'IfcPlate',
}

export const STEEL_MATERIAL = /steel|acero|acier|stahl|acciaio|a[cç]o\b|staal|\bS\s?(235|275|355|420|450|460|690)\b/i

const PREFIX: Record<string, number> = {
  EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 1e2, DECA: 1e1,
  DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9, PICO: 1e-12,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any

const val = (x: AnyLine): AnyLine => (x && typeof x === 'object' && 'value' in x ? x.value : x)

function line(api: IfcAPI, modelId: number, id: number | undefined | null): AnyLine {
  if (!id) return null
  try { return api.GetLine(modelId, id, false) } catch { return null }
}

/** SI factor of one named unit (IfcSIUnit or a conversion-based one), or null. */
function unitFactor(api: IfcAPI, modelId: number, u: AnyLine, depth = 0): number | null {
  if (!u || depth > 3) return null
  if (u.type === IFCSIUNIT) {
    const p = val(u.Prefix)
    const f = p ? PREFIX[String(p)] ?? 1 : 1
    const kind = String(val(u.UnitType))
    const power = kind === 'AREAUNIT' ? 2 : kind === 'VOLUMEUNIT' ? 3 : 1
    // The SI base of mass is the kilogram, written GRAM with prefix KILO.
    const base = String(val(u.Name)) === 'GRAM' ? 1e-3 : 1
    return Math.pow(f, power) * base
  }
  if (u.type === IFCCONVERSIONBASEDUNIT) {
    const mwu = line(api, modelId, val(u.ConversionFactor))
    if (!mwu || mwu.type !== IFCMEASUREWITHUNIT) return null
    const n = Number(val(val(mwu.ValueComponent)))
    const inner = unitFactor(api, modelId, line(api, modelId, val(mwu.UnitComponent)), depth + 1)
    return Number.isFinite(n) && inner !== null ? n * inner : null
  }
  return null
}

/**
 * The project's length/area/volume/mass units as SI factors. A unit the file
 * does not declare (or we cannot read) is SI base: m², m³, kg.
 */
export function readProjectUnits(api: IfcAPI, modelId: number): ProjectUnitFactors {
  const out: ProjectUnitFactors = { length: 1, area: 1, volume: 1, mass: 1 }
  const projects = api.GetLineIDsWithType(modelId, IFCPROJECT)
  if (projects.size() === 0) return out
  const project = line(api, modelId, projects.get(0))
  const assignment = line(api, modelId, val(project?.UnitsInContext))
  for (const ref of assignment?.Units ?? []) {
    const u = line(api, modelId, val(ref))
    if (!u) continue
    const kind = String(val(u.UnitType))
    const f = unitFactor(api, modelId, u)
    if (f === null || !(f > 0)) continue
    if (kind === 'LENGTHUNIT') out.length = f
    else if (kind === 'AREAUNIT') out.area = f
    else if (kind === 'VOLUMEUNIT') out.volume = f
    else if (kind === 'MASSUNIT') out.mass = f
  }
  return out
}

/** First extrusion of the body (through boolean clippings), or null. */
function bodyExtrusion(api: IfcAPI, modelId: number, el: AnyLine): AnyLine {
  const shape = line(api, modelId, val(el?.Representation))
  for (const repRef of shape?.Representations ?? []) {
    const rep = line(api, modelId, val(repRef))
    if (!rep) continue
    const id = String(val(rep.RepresentationIdentifier) ?? '')
    if (id && id !== 'Body') continue
    const items = rep.Items ?? []
    for (const itemRef of items) {
      let item = line(api, modelId, val(itemRef))
      let clipped = false
      for (let guard = 0; item && guard < 8 && (item.type === IFCBOOLEANCLIPPINGRESULT || item.type === IFCBOOLEANRESULT); guard++) {
        item = line(api, modelId, val(item.FirstOperand))
        clipped = true
      }
      if (item?.type === IFCEXTRUDEDAREASOLID) return { ext: item, plain: !clipped && items.length === 1 }
    }
  }
  return null
}

const n = (x: AnyLine): number => { const v = Number(val(x)); return Number.isFinite(v) ? v : 0 }
const QUARTER = 1 - Math.PI / 4

/**
 * Exact section area (project units²) of a parametric profile, fillets
 * included; null for other profiles. web-ifc over-tessellates fillets
 * (IPE200 reads ~6 % heavy), so rolled sections use this instead of the mesh.
 */
export function profileArea(p: AnyLine): number | null {
  if (!p) return null
  let a: number
  switch (p.type) {
    case IFCISHAPEPROFILEDEF: {
      const b = n(p.OverallWidth), h = n(p.OverallDepth), tw = n(p.WebThickness), tf = n(p.FlangeThickness), r = n(p.FilletRadius)
      a = 2 * b * tf + (h - 2 * tf) * tw + 4 * QUARTER * r * r
      break
    }
    case IFCLSHAPEPROFILEDEF: {
      const d = n(p.Depth), w = n(p.Width) || d, t = n(p.Thickness), r = n(p.FilletRadius), e = n(p.EdgeRadius)
      // Root fillet adds, the two toe radii take away.
      a = t * (d + w - t) + QUARTER * r * r - 2 * QUARTER * e * e
      break
    }
    case IFCUSHAPEPROFILEDEF: {
      const d = n(p.Depth), b = n(p.FlangeWidth), tw = n(p.WebThickness), tf = n(p.FlangeThickness), r = n(p.FilletRadius), e = n(p.EdgeRadius)
      // Parallel flanges (FlangeSlope ignored: tf is the mean thickness).
      a = 2 * b * tf + (d - 2 * tf) * tw + 2 * QUARTER * r * r - 2 * QUARTER * e * e
      break
    }
    case IFCTSHAPEPROFILEDEF: {
      const d = n(p.Depth), b = n(p.FlangeWidth), tw = n(p.WebThickness), tf = n(p.FlangeThickness), r = n(p.FilletRadius)
      const fe = n(p.FlangeEdgeRadius), we = n(p.WebEdgeRadius)
      a = b * tf + (d - tf) * tw + 2 * QUARTER * r * r - 2 * QUARTER * (fe * fe + we * we)
      break
    }
    case IFCRECTANGLEHOLLOWPROFILEDEF: {
      const x = n(p.XDim), y = n(p.YDim), t = n(p.WallThickness), ri = n(p.InnerFilletRadius), ro = n(p.OuterFilletRadius)
      a = x * y - (x - 2 * t) * (y - 2 * t) - 4 * QUARTER * ro * ro + 4 * QUARTER * ri * ri
      break
    }
    case IFCCIRCLEHOLLOWPROFILEDEF: {
      const r = n(p.Radius), t = n(p.WallThickness)
      a = Math.PI * (r * r - (r - t) * (r - t))
      break
    }
    default: return null
  }
  return a > 0 && Number.isFinite(a) ? a : null
}

/** Extrusion straight along its local Z (volume = area × depth holds). */
function straight(api: IfcAPI, modelId: number, ext: AnyLine): boolean {
  const d = line(api, modelId, val(ext.ExtrudedDirection))
  const c = (d?.DirectionRatios ?? []).map(n)
  const len = Math.hypot(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0)
  return len > 0 && Math.abs(Math.abs(c[2] ?? 0) / len - 1) < 1e-6
}

/** Material names reachable from an association (material, layers, profiles, constituents). */
function materialNames(api: IfcAPI, modelId: number, ref: AnyLine, out: Set<string>, depth = 0): void {
  if (depth > 5) return
  const l = line(api, modelId, val(ref))
  if (!l) return
  if (l.type === IFCMATERIAL) { const n = val(l.Name); if (n) out.add(String(n)); return }
  for (const [k, v] of Object.entries(l)) {
    if (k === 'expressID' || k === 'type') continue
    const items = Array.isArray(v) ? v : [v]
    for (const it of items) {
      if (it && typeof it === 'object' && it.type === 5 && typeof it.value === 'number') materialNames(api, modelId, it, out, depth + 1)
    }
  }
}

interface MeshStats { volume: number; area: number; closed: boolean }

/** Signed-tetrahedra volume and triangle area of placed geometry, in metres. */
export function meshVolumeArea(
  parts: { verts: Float32Array | number[]; idx: Uint32Array | number[]; m: number[] }[],
): MeshStats {
  let v0 = 0, v1 = 0, area = 0
  // Second reference point: a closed mesh gives the same volume from anywhere.
  const o = [1.37, -2.11, 0.73]
  for (const { verts, idx, m } of parts) {
    const p = (i: number): [number, number, number] => {
      const x = verts[i * 6], y = verts[i * 6 + 1], z = verts[i * 6 + 2]
      return [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
      ]
    }
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const a = p(idx[t]), b = p(idx[t + 1]), c = p(idx[t + 2])
      v0 += det(a, b, c)
      v1 += det(sub(a, o), sub(b, o), sub(c, o))
      const ab = sub(b, a), ac = sub(c, a)
      const cx = ab[1] * ac[2] - ab[2] * ac[1], cy = ab[2] * ac[0] - ab[0] * ac[2], cz = ab[0] * ac[1] - ab[1] * ac[0]
      area += Math.hypot(cx, cy, cz) / 2
    }
  }
  const volume = Math.abs(v0) / 6
  const drift = Math.abs(v0 - v1) / 6
  const closed = volume > 1e-12 && drift <= Math.max(1e-9, volume * 1e-3)
  return { volume, area, closed }
}

const sub = (a: number[], b: number[]): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const det = (a: number[], b: number[], c: number[]): number =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])

export function probeQto(api: IfcAPI, modelId: number, opts: ProbeOptions): QtoProbeResult {
  if (!opts.ids || opts.ids.length === 0) return { kind: 'qto' }
  const units = readProjectUnits(api, modelId)
  const ids = opts.lean ? opts.ids.slice(0, PROBE_LEAN_LIMIT) : opts.ids
  const wanted = new Set(ids)
  const elements: QtoProbeElement[] = []
  const excluded: QtoProbeExcluded[] = []

  // Existing quantity sets and materials: walk the relationships only.
  const qtos = new Map<number, string[]>()
  const rels = api.GetLineIDsWithType(modelId, IFCRELDEFINESBYPROPERTIES)
  for (let i = 0; i < rels.size(); i++) {
    const rel = line(api, modelId, rels.get(i))
    const related: number[] = (rel?.RelatedObjects ?? []).map(val).filter((id: number) => wanted.has(id))
    if (related.length === 0) continue
    const def = line(api, modelId, val(rel.RelatingPropertyDefinition))
    if (def?.type !== IFCELEMENTQUANTITY) continue
    for (const id of related) {
      const list = qtos.get(id) ?? []
      list.push(String(val(def.Name) ?? ''))
      qtos.set(id, list)
    }
  }
  const mats = new Map<number, Set<string>>()
  const matRels = api.GetLineIDsWithType(modelId, IFCRELASSOCIATESMATERIAL)
  for (let i = 0; i < matRels.size(); i++) {
    const rel = line(api, modelId, matRels.get(i))
    const related: number[] = (rel?.RelatedObjects ?? []).map(val).filter((id: number) => wanted.has(id))
    if (related.length === 0) continue
    const names = new Set<string>()
    materialNames(api, modelId, rel.RelatingMaterial, names)
    for (const id of related) {
      const set = mats.get(id) ?? new Set<string>()
      for (const n of names) set.add(n)
      mats.set(id, set)
    }
  }

  const supported: { id: number; cls: QtoClass; el: AnyLine }[] = []
  for (const id of ids) {
    const el = line(api, modelId, id)
    const cls = el ? CLASS_OF[el.type] : undefined
    if (!el || !cls) {
      excluded.push({ expressId: id, ifcClass: el ? String(api.GetNameFromTypeCode?.(el.type) ?? el.type) : '?', reason: 'unsupported-class' })
      continue
    }
    supported.push({ id, cls, el })
  }

  // Meshes: only the requested ids, in batches, every geometry freed.
  const meshes = new Map<number, MeshStats>()
  const batch = PROBE_LEAN_LIMIT
  for (let s = 0; s < supported.length; s += batch) {
    const chunk = supported.slice(s, s + batch).map((x) => x.id)
    api.StreamMeshes(modelId, chunk, (mesh) => {
      const parts: { verts: Float32Array; idx: Uint32Array; m: number[] }[] = []
      const n = mesh.geometries.size()
      for (let i = 0; i < n; i++) {
        const pg = mesh.geometries.get(i)
        try {
          const g = api.GetGeometry(modelId, pg.geometryExpressID)
          const verts = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize())
          const idx = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize())
          parts.push({ verts: Float32Array.from(verts), idx: Uint32Array.from(idx), m: [...pg.flatTransformation] })
          g.delete()
        } catch { /* unreadable piece: the mesh will read as open */ }
      }
      meshes.set(mesh.expressID, meshVolumeArea(parts))
    })
  }

  for (const { id, cls, el } of supported) {
    const stats = meshes.get(id)
    if (!stats) { excluded.push({ expressId: id, ifcClass: cls, reason: 'no-geometry' }); continue }
    if (!stats.closed) { excluded.push({ expressId: id, ifcClass: cls, reason: 'open-mesh' }); continue }
    const body = bodyExtrusion(api, modelId, el)
    const ext = body?.ext ?? null
    const depth = Number(val(ext?.Depth))
    const profile = ext ? line(api, modelId, val(ext.SweptArea)) : null
    const rect = profile?.type === IFCRECTANGLEPROFILEDEF
    const d = Number.isFinite(depth) && depth > 0 ? depth * units.length : null
    const rawArea = body?.plain && straight(api, modelId, ext) ? profileArea(profile) : null
    const sectionArea = rawArea !== null ? rawArea * units.length * units.length : null
    const materials = [...(mats.get(id) ?? [])]
    elements.push({
      expressId: id,
      ifcClass: cls,
      name: String(val(el.Name) ?? '') || `#${id}`,
      depth: d,
      profileX: rect ? Number(val(profile.XDim)) * units.length : null,
      profileY: rect ? Number(val(profile.YDim)) * units.length : null,
      sectionArea,
      volume: sectionArea !== null && d !== null ? sectionArea * d : stats.volume,
      area: stats.area,
      steel: materials.some((m) => STEEL_MATERIAL.test(m)),
      materials,
      existingQtos: qtos.get(id) ?? [],
    })
  }
  return { kind: 'qto', schema: api.GetModelSchema(modelId), units, elements, excluded }
}
