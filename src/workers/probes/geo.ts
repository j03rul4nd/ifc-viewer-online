// Geo probe (F4a, D-444): the few facts the georeference + units preview
// needs. Runs in the validation worker only, on demand, and returns a small
// JSON (no meshes):
//  - the length unit (line ids, prefix, metres per unit);
//  - IfcMapConversion / IfcProjectedCRS (or the IFC2x3 ePsets), classified by
//    runGeorefLadder so the preview reads the georeference the way the viewer does;
//  - the IfcSite / IfcBuilding placement Location and its IfcAxis2Placement3D id;
//  - storey elevations and, with fewer than two storeys, a few wall heights;
//  - the centres of a bounded sample of element bounding boxes.
//
// Phones ('lean'): the mesh sample shrinks to LEAN_SAMPLE elements; nothing
// walks the whole model's geometry.
import {
  IFCAXIS2PLACEMENT3D, IFCBEAM, IFCBUILDING, IFCBUILDINGELEMENTPROXY, IFCBUILDINGSTOREY, IFCCARTESIANPOINT,
  IFCCOLUMN, IFCDOOR, IFCGEOMETRICREPRESENTATIONCONTEXT, IFCLOCALPLACEMENT, IFCMAPCONVERSION, IFCMEMBER,
  IFCPLATE, IFCPROJECT, IFCPROPERTYSET, IFCSITE, IFCSLAB, IFCUNITASSIGNMENT, IFCWALL,
  IFCWALLSTANDARDCASE, IFCWINDOW,
} from 'web-ifc'
import type { IfcAPI } from 'web-ifc'
import * as WebIfc from 'web-ifc'
import { num, ref, str, numArray } from '../../lib/geo/ifc-value'
import { runGeorefLadder, type MapConversionSource } from '../../lib/geo/georef-ladder'
import type { GeorefExtraction } from '../../lib/geo/geo-types'
import type { ProbeOptions } from './options'

/** Mesh sample size: full device / phone. */
export const FULL_SAMPLE = 200
export const LEAN_SAMPLE = 60
/** Walls measured when the storeys give no unit signal. */
const WALL_SAMPLE = 20
/** "Far": geometry centre beyond this many metres from the origin (same as RULE_COORDINATE_OFFSET). */
export const FAR_M = 10_000

export interface GeoLengthUnit {
  unitAssignmentId: number | null
  /** The current LENGTHUNIT line, null when the file declares none. */
  unitId: number | null
  /** 'MILLI' | 'CENTI' | … for an IfcSIUnit, null for plain metres / missing / conversion-based. */
  prefix: string | null
  /** 'METRE', or the IfcConversionBasedUnit name ('FOOT', 'inch'…). */
  name: string | null
  conversionBased: boolean
  /** Metres per project unit (1 when missing). */
  factor: number
}

export interface GeoMapConversion extends MapConversionSource {
  source: 'entity' | 'epset'
  /** IfcProjectedCRS line (entity only). */
  crsId: number | null
  /** SourceCRS of the IfcMapConversion (entity only). */
  contextId: number | null
  /** IFC4x3 ADD2 IfcMapConversionScaled: report only. */
  scaled: boolean
}

export interface GeoPlacementInfo {
  expressId: number
  /** IfcAxis2Placement3D of the object's IfcLocalPlacement, null when unreadable. */
  axisPlacementId: number | null
  /** Local Location (relative to the parent placement), project units. */
  location: [number, number, number] | null
  /** Absolute Location after the PlacementRelTo chain, project units. Equals `location` without a parent. */
  absolute?: [number, number, number] | null
  /** Parent placement axes (world X, Y, Z of the parent frame as columns' rows: [xAxis, yAxis, zAxis]); null = identity. */
  parentAxes?: [[number, number, number], [number, number, number], [number, number, number]] | null
}

export interface GeoProbeResult {
  kind: 'geo'
  schema: string
  unit: GeoLengthUnit
  mapConversion: GeoMapConversion | null
  /** The 3D "Model" representation context (where a new IfcMapConversion goes). */
  modelContextId: number | null
  site: GeoPlacementInfo | null
  building: GeoPlacementInfo | null
  /** Storey elevations in project units, sorted. */
  storeyElevations: number[]
  /** Storeys with their line ids (E-PROJECT P9 storey alignment), Elevation in project units. */
  storeys?: { id: number; name: string; elevation: number; placementZ?: number | null }[]
  /** Wall bbox heights in PROJECT units (read only with < 2 storeys). */
  wallHeights: number[]
  /** Element bbox centres, IFC axes (X east, Y north, Z up), metres. */
  sampleCentres: [number, number, number][]
  extraction: GeorefExtraction
}

type Line = Record<string, unknown>

function line(api: IfcAPI, modelId: number, id: number | null): Line | null {
  if (id === null) return null
  try { return (api.GetLine(modelId, id) as Line | null) ?? null } catch { return null }
}

function idsOf(api: IfcAPI, modelId: number, type: number | undefined, cap = Infinity): number[] {
  if (type === undefined) return []
  const out: number[] = []
  try {
    const v = api.GetLineIDsWithType(modelId, type)
    for (let i = 0; i < v.size() && out.length < cap; i++) out.push(v.get(i))
  } catch { /* type absent in this schema */ }
  return out
}

const SI_PREFIX: Record<string, number> = { MILLI: 0.001, CENTI: 0.01, DECI: 0.1, KILO: 1000 }

/** web-ifc returns enums as { type: 3, value: 'LENGTHUNIT' }. */
const enumVal = (v: unknown): string | null => str(v)

function readUnit(api: IfcAPI, modelId: number): GeoLengthUnit {
  const project = idsOf(api, modelId, IFCPROJECT, 1)[0]
  let uaId = ref(line(api, modelId, project ?? null)?.['UnitsInContext'])
  if (uaId === null) uaId = idsOf(api, modelId, IFCUNITASSIGNMENT, 1)[0] ?? null
  const none: GeoLengthUnit = { unitAssignmentId: uaId, unitId: null, prefix: null, name: null, conversionBased: false, factor: 1 }
  const ua = line(api, modelId, uaId)
  const units = Array.isArray(ua?.['Units']) ? (ua!['Units'] as unknown[]) : []
  for (const u of units) {
    const id = ref(u)
    const unit = line(api, modelId, id)
    if (!unit || enumVal(unit['UnitType']) !== 'LENGTHUNIT') continue
    const name = enumVal(unit['Name'])
    if (unit['ConversionFactor'] !== undefined) {
      const mwu = line(api, modelId, ref(unit['ConversionFactor']))
      const value = num(mwu?.['ValueComponent'])
      return { ...none, unitId: id, name, conversionBased: true, factor: value && value > 0 ? value : 1 }
    }
    const prefix = enumVal(unit['Prefix'])
    return { ...none, unitId: id, name, prefix, factor: prefix ? SI_PREFIX[prefix] ?? 1 : 1 }
  }
  return none
}

function modelContext(api: IfcAPI, modelId: number): number | null {
  let first: number | null = null
  for (const id of idsOf(api, modelId, IFCGEOMETRICREPRESENTATIONCONTEXT)) {
    const l = line(api, modelId, id)
    // Sub-contexts are IfcGeometricRepresentationSubContext (another type): not listed here.
    first ??= id
    if (str(l?.['ContextType'])?.toLowerCase() === 'model') return id
  }
  return first
}

function readMapConversion(api: IfcAPI, modelId: number): GeoMapConversion | null {
  const scaledCode = (WebIfc as unknown as Record<string, number | undefined>).IFCMAPCONVERSIONSCALED
  const plain = idsOf(api, modelId, IFCMAPCONVERSION).map((id) => ({ id, scaled: false }))
  const scaled = idsOf(api, modelId, scaledCode).map((id) => ({ id, scaled: true }))
  const all = [...plain, ...scaled]
  if (all.length === 0) return null
  let chosen = all[0]
  for (const c of all) {
    const src = line(api, modelId, ref(line(api, modelId, c.id)?.['SourceCRS']))
    if (str(src?.['ContextType'])?.toLowerCase() === 'model') { chosen = c; break }
  }
  const mc = line(api, modelId, chosen.id)
  if (!mc) return null
  const crsId = ref(mc['TargetCRS'])
  const crs = line(api, modelId, crsId)
  let mapUnitScale = 1
  const mapUnit = line(api, modelId, ref(crs?.['MapUnit']))
  if (mapUnit) {
    const prefix = enumVal(mapUnit['Prefix'])
    if (prefix) mapUnitScale = SI_PREFIX[prefix] ?? 1
    else if (mapUnit['ConversionFactor'] !== undefined) {
      const v = num(line(api, modelId, ref(mapUnit['ConversionFactor']))?.['ValueComponent'])
      if (v && v > 0) mapUnitScale = v
    }
  }
  return {
    source: 'entity', crsId: crs ? crsId : null,
    contextId: ref(mc['SourceCRS']), scaled: chosen.scaled,
    eastings: num(mc['Eastings']), northings: num(mc['Northings']), orthogonalHeight: num(mc['OrthogonalHeight']),
    xAxisAbscissa: num(mc['XAxisAbscissa']), xAxisOrdinate: num(mc['XAxisOrdinate']), scale: num(mc['Scale']),
    crsName: str(crs?.['Name']), mapUnitScale,
  }
}

function readEpsets(api: IfcAPI, modelId: number): GeoMapConversion | null {
  let map: Map<string, unknown> | null = null
  let crs: Map<string, unknown> | null = null
  for (const id of idsOf(api, modelId, IFCPROPERTYSET)) {
    const pset = line(api, modelId, id)
    const name = str(pset?.['Name'])?.toLowerCase()
    if (name !== 'epset_mapconversion' && name !== 'epset_projectedcrs') continue
    const props = new Map<string, unknown>()
    for (const p of (Array.isArray(pset!['HasProperties']) ? pset!['HasProperties'] as unknown[] : [])) {
      const prop = line(api, modelId, ref(p))
      const pname = str(prop?.['Name'])
      if (prop && pname) props.set(pname.toLowerCase(), prop['NominalValue'])
    }
    if (name === 'epset_mapconversion') map = props
    else crs = props
  }
  if (!map) return null
  return {
    source: 'epset', crsId: null, contextId: null, scaled: false,
    eastings: num(map.get('eastings')), northings: num(map.get('northings')),
    orthogonalHeight: num(map.get('orthogonalheight')), xAxisAbscissa: num(map.get('xaxisabscissa')),
    xAxisOrdinate: num(map.get('xaxisordinate')), scale: num(map.get('scale')),
    crsName: crs ? str(crs.get('name')) : null, mapUnitScale: 1,
  }
}

type V3 = [number, number, number]
type Frame = { o: V3; x: V3; y: V3; z: V3 }
const IDENTITY: Frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }
const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

function v3(api: IfcAPI, modelId: number, id: number | null, fallback: V3): V3 {
  const l = line(api, modelId, id)
  const c = l ? numArray(l['DirectionRatios'] ?? l['Coordinates']) : null
  return c ? [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0] : fallback
}

/** Local frame of an IfcAxis2Placement3D. */
function axisFrame(api: IfcAPI, modelId: number, axis: Line): Frame {
  const o = v3(api, modelId, ref(axis['Location']), [0, 0, 0])
  const z = norm(v3(api, modelId, ref(axis['Axis']), [0, 0, 1]))
  const xr = v3(api, modelId, ref(axis['RefDirection']), [1, 0, 0])
  const x = norm(xr.map((c, i) => c - dot(xr, z) * z[i]) as V3)
  return { o, x, y: cross(z, x), z }
}

/** parent ∘ child. */
function compose(p: Frame, c: Frame): Frame {
  const dir = (v: V3): V3 => [0, 1, 2].map((k) => p.x[k] * v[0] + p.y[k] * v[1] + p.z[k] * v[2]) as V3
  const o = dir(c.o).map((v, k) => v + p.o[k]) as V3
  return { o, x: dir(c.x), y: dir(c.y), z: dir(c.z) }
}

/** World frame of an IfcLocalPlacement, following PlacementRelTo (cycle- and depth-guarded). */
export function worldFrame(api: IfcAPI, modelId: number, lpId: number | null, depth = 0): Frame {
  const lp = line(api, modelId, lpId)
  if (!lp || lp['type'] !== IFCLOCALPLACEMENT || depth > 32) return IDENTITY
  const axis = line(api, modelId, ref(lp['RelativePlacement']))
  const local = axis && axis['type'] === IFCAXIS2PLACEMENT3D ? axisFrame(api, modelId, axis) : IDENTITY
  const parentId = ref(lp['PlacementRelTo'])
  return parentId === null ? local : compose(worldFrame(api, modelId, parentId, depth + 1), local)
}

function readPlacement(api: IfcAPI, modelId: number, expressId: number): GeoPlacementInfo {
  const obj = line(api, modelId, expressId)
  const lpId = ref(obj?.['ObjectPlacement'])
  const lp = line(api, modelId, lpId)
  const axisId = lp && lp['type'] === IFCLOCALPLACEMENT ? ref(lp['RelativePlacement']) : null
  const axis = line(api, modelId, axisId)
  if (!axis || axis['type'] !== IFCAXIS2PLACEMENT3D) return { expressId, axisPlacementId: null, location: null }
  const pt = line(api, modelId, ref(axis['Location']))
  const c = pt && pt['type'] === IFCCARTESIANPOINT ? numArray(pt['Coordinates']) : null
  const location: V3 | null = c ? [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0] : null
  const parentId = ref(lp!['PlacementRelTo'])
  if (parentId === null) return { expressId, axisPlacementId: axisId, location, absolute: location, parentAxes: null }
  const parent = worldFrame(api, modelId, parentId)
  const absolute = location ? compose(parent, { ...IDENTITY, o: location }).o : null
  return { expressId, axisPlacementId: axisId, location, absolute, parentAxes: [parent.x, parent.y, parent.z] }
}

interface Box { min: [number, number, number]; max: [number, number, number] }

/** World bbox of one element, IFC axes (X east, Y north, Z up), metres. web-ifc meshes are Y-up. */
function elementBox(api: IfcAPI, modelId: number, expressId: number): Box | null {
  let mesh: ReturnType<IfcAPI['GetFlatMesh']>
  try { mesh = api.GetFlatMesh(modelId, expressId) } catch { return null }
  if (!mesh || mesh.geometries.size() === 0) return null
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (let gi = 0; gi < mesh.geometries.size(); gi++) {
    const placed = mesh.geometries.get(gi)
    const m = placed.flatTransformation
    let geom: ReturnType<IfcAPI['GetGeometry']>
    try { geom = api.GetGeometry(modelId, placed.geometryExpressID) } catch { continue }
    try {
      const v = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize())
      for (let i = 0; i < v.length; i += 6) {
        const x = v[i], y = v[i + 1], z = v[i + 2]
        const wx = m[0] * x + m[4] * y + m[8] * z + m[12]
        const wy = m[1] * x + m[5] * y + m[9] * z + m[13]
        const wz = m[2] * x + m[6] * y + m[10] * z + m[14]
        // Y-up (three.js) back to IFC Z-up: (x, y, z) -> (x, -z, y).
        const p = [wx, -wz, wy]
        for (let k = 0; k < 3; k++) { if (p[k] < min[k]) min[k] = p[k]; if (p[k] > max[k]) max[k] = p[k] }
      }
    } catch { /* unreadable geometry */ }
    finally { geom.delete() }
  }
  return min[0] === Infinity ? null : { min, max }
}

const SAMPLE_TYPES = [IFCWALL, IFCWALLSTANDARDCASE, IFCSLAB, IFCCOLUMN, IFCBEAM, IFCMEMBER, IFCPLATE, IFCDOOR, IFCWINDOW, IFCBUILDINGELEMENTPROXY]

/** Up to `cap` element ids, round-robin across types so one class cannot fill the sample. */
function sampleIds(api: IfcAPI, modelId: number, cap: number): number[] {
  const perType = SAMPLE_TYPES.map((t) => idsOf(api, modelId, t, cap))
  const out: number[] = []
  for (let i = 0; out.length < cap; i++) {
    let any = false
    for (const list of perType) {
      if (i < list.length) { out.push(list[i]); any = true; if (out.length >= cap) break }
    }
    if (!any) break
  }
  return out
}

/** Storeys read for P9 alignment (placement chain walked per storey). */
const STOREY_CAP = 200

export function probeGeo(api: IfcAPI, modelId: number, opts: ProbeOptions): GeoProbeResult {
  let schema = 'IFC4'
  try { schema = api.GetModelSchema(modelId) ?? 'IFC4' } catch { /* keep IFC4 */ }
  const unit = readUnit(api, modelId)
  const entity = readMapConversion(api, modelId)
  const epset = entity ? null : readEpsets(api, modelId)
  const mapConversion = entity ?? epset

  const siteId = idsOf(api, modelId, IFCSITE, 1)[0]
  const buildingId = idsOf(api, modelId, IFCBUILDING, 1)[0]
  const site = siteId !== undefined ? readPlacement(api, modelId, siteId) : null
  const building = buildingId !== undefined ? readPlacement(api, modelId, buildingId) : null

  const storeys: NonNullable<GeoProbeResult['storeys']> = []
  for (const id of idsOf(api, modelId, IFCBUILDINGSTOREY, STOREY_CAP)) {
    const l = line(api, modelId, id)
    const elevation = num(l?.['Elevation'])
    // Absolute placement Z (project units): tells a wrong attribute from a real 3D offset (P9).
    const placementZ = readPlacement(api, modelId, id).absolute?.[2] ?? null
    if (elevation !== null) storeys.push({ id, name: str(l?.['Name']) ?? str(l?.['LongName']) ?? '', elevation, placementZ })
  }
  const storeyElevations = storeys.map((s) => s.elevation).sort((a, b) => a - b)

  const cap = opts.lean ? LEAN_SAMPLE : FULL_SAMPLE
  const ids = opts.ids && opts.ids.length > 0 ? opts.ids.slice(0, cap) : sampleIds(api, modelId, cap)
  const sampleCentres: [number, number, number][] = []
  for (const id of ids) {
    const b = elementBox(api, modelId, id)
    if (b) sampleCentres.push([(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2])
  }

  const wallHeights: number[] = []
  if (new Set(storeyElevations).size < 2) {
    for (const id of [...idsOf(api, modelId, IFCWALL, WALL_SAMPLE), ...idsOf(api, modelId, IFCWALLSTANDARDCASE, WALL_SAMPLE)].slice(0, WALL_SAMPLE)) {
      const b = elementBox(api, modelId, id)
      // web-ifc meshes are in metres; back to project units for the unit guess.
      if (b && b.max[2] > b.min[2]) wallHeights.push((b.max[2] - b.min[2]) / unit.factor)
    }
  }

  const far = sampleCentres.some(([x, y]) => Math.hypot(x, y) > FAR_M)
  const siteLine = siteId !== undefined ? line(api, modelId, siteId) : null
  const extraction = runGeorefLadder({
    mapConversion: entity,
    epsetConversion: epset,
    site: siteLine ? {
      refLatitude: numArray(siteLine['RefLatitude']), refLongitude: numArray(siteLine['RefLongitude']),
      refElevation: num(siteLine['RefElevation']), expressId: siteId,
    } : null,
    trueNorth: null,
    farCoordinates: far,
  })

  return {
    kind: 'geo', schema, unit, mapConversion,
    modelContextId: modelContext(api, modelId),
    site, building, storeyElevations, storeys, wallHeights, sampleCentres, extraction,
  }
}
