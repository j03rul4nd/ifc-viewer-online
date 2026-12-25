// Worker-side collector for ContextSummaryV1 (E-CONTEXT C-1, D-445).
// Reads only counts, the STEP header and small capped samples of a few entity
// kinds — no geometry, no full-model pass. Every step is guarded: a failure
// leaves that field at its default and never breaks validation.

import { parseContainerName } from '../federation-index'
import { createSummaryAccumulator, dupKey, toSummaryV2, type SummaryAccumulator, type SummaryV2Extras } from './summary'
import type { ContextSummaryV1, ContextSummaryV2 } from './types'

/** The slice of web-ifc's IfcAPI the collector needs (keeps it testable with a fake). */
export interface CollectApi {
  GetAllTypesOfModel(modelID: number): { typeID: number; typeName: string }[]
  GetLineIDsWithType(modelID: number, type: number): { size(): number; get(i: number): number }
  GetLine(modelID: number, id: number): unknown
  IsIfcElement(type: number): boolean
}

const LIMITS = { spaces: 400, psetSample: 4000, valueSample: 6000, materials: 80, classifications: 50, profilesPerType: 30 }

const EXTRA_CLASSES = new Set([
  'IFCSPACE', 'IFCZONE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSITE', 'IFCFACILITY', 'IFCFACILITYPART', 'IFCROAD',
  'IFCRAILWAY', 'IFCBRIDGE', 'IFCMARINEFACILITY', 'IFCTUNNEL', 'IFCALIGNMENT', 'IFCANNOTATION', 'IFCDISTRIBUTIONSYSTEM',
  'IFCDISTRIBUTIONPORT',
])

type Wrapped = { value?: unknown } | null | undefined
const str = (v: unknown): string | undefined => {
  const x = (v as Wrapped)?.value ?? v
  return typeof x === 'string' ? x : undefined
}
const num = (v: unknown): number | undefined => {
  const x = (v as Wrapped)?.value ?? v
  return typeof x === 'number' ? x : undefined
}

function safe(fn: () => void): void {
  try { fn() } catch { /* context is best-effort */ }
}

/** STEP header fields from the first 8 KB (FILE_NAME). */
export function parseStepHeader(head: string): ContextSummaryV1['header'] {
  const m = /FILE_NAME\s*\(\s*'([^']*)'\s*,\s*'[^']*'\s*,\s*\(([^)]*)\)\s*,\s*\(([^)]*)\)\s*,\s*'([^']*)'\s*,\s*'([^']*)'/i.exec(head)
  if (!m) return {}
  const first = (list: string) => (/'([^']*)'/.exec(list)?.[1] ?? '').trim() || undefined
  return {
    fileName: m[1] || undefined,
    author: first(m[2]),
    org: first(m[3]),
    preprocessor: m[4] || undefined,
    originatingSystem: m[5] || undefined,
  }
}

export interface CollectInput {
  api: CollectApi
  modelId: number
  buffer: ArrayBuffer
  /** Size of the file when `buffer` is only its header. */
  fileBytes?: number
  schema: string | null
}

export function collectContextSummary({ api, modelId, buffer, fileBytes, schema }: CollectInput): ContextSummaryV2 {
  const acc = createSummaryAccumulator()
  acc.setSchema(schema)
  acc.setFileSize(fileBytes ?? buffer.byteLength)
  const codes = new Map<string, number>()
  const counts = new Map<string, number>()

  safe(() => {
    const head = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 8192)))
    acc.setHeader(parseStepHeader(head))
  })

  safe(() => {
    for (const { typeID, typeName } of api.GetAllTypesOfModel(modelId)) {
      const up = typeName.toUpperCase()
      const n = api.GetLineIDsWithType(modelId, typeID).size()
      codes.set(up, typeID)
      counts.set(up, n)
      let el = false
      try { el = api.IsIfcElement(typeID) } catch { /* unknown type */ }
      if (el || EXTRA_CLASSES.has(up)) acc.addClassCount(up, n)
    }
  })

  const lines = (name: string, max: number, stride = 1): { line: Record<string, unknown>; i: number }[] => {
    const code = codes.get(name)
    if (code === undefined) return []
    const ids = api.GetLineIDsWithType(modelId, code)
    const out: { line: Record<string, unknown>; i: number }[] = []
    for (let i = 0; i < ids.size() && out.length < max; i += stride) {
      try { out.push({ line: api.GetLine(modelId, ids.get(i)) as Record<string, unknown>, i }) } catch { /* skip */ }
    }
    return out
  }
  const strideFor = (name: string, budget: number) => Math.max(1, Math.ceil((counts.get(name) ?? 0) / budget))

  safe(() => {
    const app = lines('IFCAPPLICATION', 1)[0]?.line
    if (app) acc.setHeader({ ...acc.header, app: str(app.ApplicationFullName), appVersion: str(app.Version) })
  })

  acc.setStoreyCount(counts.get('IFCBUILDINGSTOREY') ?? 0)
  acc.setAlignment({
    any: (counts.get('IFCALIGNMENT') ?? 0) > 0,
    horizontal: (counts.get('IFCALIGNMENTHORIZONTAL') ?? 0) > 0,
    vertical: (counts.get('IFCALIGNMENTVERTICAL') ?? 0) > 0,
    cant: (counts.get('IFCALIGNMENTCANT') ?? 0) > 0,
    referents: counts.get('IFCREFERENT') ?? 0,
  })
  acc.setLinearPlacement((counts.get('IFCLINEARPLACEMENT') ?? 0) > 0)

  safe(() => collectSpaces(acc, lines('IFCSPACE', LIMITS.spaces)))

  safe(() => {
    const stride = strideFor('IFCPROPERTYSET', LIMITS.psetSample)
    for (const { line } of lines('IFCPROPERTYSET', LIMITS.psetSample, stride)) acc.addPset(str(line.Name), stride)
  })
  safe(() => {
    const stride = strideFor('IFCELEMENTQUANTITY', LIMITS.psetSample)
    let qto = 0
    for (const { line } of lines('IFCELEMENTQUANTITY', LIMITS.psetSample, stride)) {
      const name = str(line.Name)
      acc.addPset(name, stride)
      if (name && /^qto_/i.test(name)) qto += stride
    }
    acc.setQtoElements(qto)
  })
  const structural: SummaryV2Extras['structuralSignals'] = { loadBearingTrue: 0, loadBearingFalse: 0, analyticalModel: false, rebar: 0, steelProfiles: 0 }
  safe(() => {
    const stride = strideFor('IFCPROPERTYSINGLEVALUE', LIMITS.valueSample)
    for (const { line } of lines('IFCPROPERTYSINGLEVALUE', LIMITS.valueSample, stride)) {
      const name = str(line.Name) ?? ''
      if (/^status$/i.test(name)) acc.addStatus(str(line.NominalValue))
      else if (/^loadbearing$/i.test(name)) {
        const b = bool(line.NominalValue)
        if (b === true) structural.loadBearingTrue += stride
        else if (b === false) structural.loadBearingFalse += stride
      }
    }
  })
  safe(() => {
    for (const { line } of lines('IFCCLASSIFICATION', LIMITS.classifications)) acc.addClassification(str(line.Name), str(line.Edition))
  })
  safe(() => {
    for (const [name] of counts) {
      if (!name.endsWith('PROFILEDEF')) continue
      for (const { line } of lines(name, LIMITS.profilesPerType)) acc.addProfileName(str(line.ProfileName))
    }
  })
  safe(() => {
    for (const { line } of lines('IFCMATERIAL', LIMITS.materials)) acc.addMaterialName(str(line.Name))
  })
  safe(() => {
    const geo: Partial<ContextSummaryV1['geo']> = { hasMapConversion: (counts.get('IFCMAPCONVERSION') ?? 0) > 0 }
    const crs = lines('IFCPROJECTEDCRS', 1)[0]?.line
    if (crs) {
      const crsName = str(crs.Name)
      geo.crsName = crsName
      const epsg = /EPSG\D{0,3}(\d{4,5})/i.exec(crsName ?? '')?.[1]
      if (epsg) geo.epsg = Number(epsg)
    }
    const site = lines('IFCSITE', 1)[0]?.line
    const lat = dms(site?.RefLatitude)
    const lon = dms(site?.RefLongitude)
    if (lat !== undefined && lon !== undefined && (lat !== 0 || lon !== 0)) geo.siteLatLon = [lat, lon]
    acc.setGeo(geo)
  })
  safe(() => {
    for (const { line } of lines('IFCPOSTALADDRESS', 20)) {
      const country = str(line.Country)
      if (country || str(line.Town)) {
        acc.setPostal({ country, town: str(line.Town), region: str(line.Region) })
        if (country) break
      }
    }
  })
  let unitScale = 1
  safe(() => {
    for (const { line } of lines('IFCSIUNIT', 40)) {
      if (str(line.UnitType) === 'LENGTHUNIT') {
        const prefix = str(line.Prefix)
        acc.setLengthUnit({ name: str(line.Name) ?? 'METRE', prefix })
        unitScale = SI_PREFIX[prefix ?? ''] ?? 1
        return
      }
    }
    for (const { line } of lines('IFCCONVERSIONBASEDUNIT', 40)) {
      if (str(line.UnitType) === 'LENGTHUNIT') {
        const name = str(line.Name) ?? 'OTHER'
        acc.setLengthUnit({ name })
        unitScale = /foot|feet/i.test(name) ? 0.3048 : /inch/i.test(name) ? 0.0254 : 1
        return
      }
    }
  })

  const base = acc.finish()
  let extras: SummaryV2Extras = emptyExtras(base)
  safe(() => { extras = collectV2Extras({ api, modelId, codes, counts, lines, unitScale, structural, base }) })
  return toSummaryV2(base, extras)
}

// ─── E-PROJECT P1: federation fingerprint (D-446) ───────────────────────────
// Capped reads only: storeys, a few named groups, grid axes, the site/grid
// placement chain, IfcMapConversion, and the placement origin of at most
// DUP_SAMPLE primary elements (expressID ascending). Never a full-model pass.

const SI_PREFIX: Record<string, number> = { '': 1, MILLI: 0.001, CENTI: 0.01, DECI: 0.1, KILO: 1000 }
const DUP_CLASSES = ['IFCCOLUMN', 'IFCCOLUMNSTANDARDCASE', 'IFCBEAM', 'IFCBEAMSTANDARDCASE', 'IFCSLAB', 'IFCSLABSTANDARDCASE',
  'IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCMEMBER', 'IFCMEMBERSTANDARDCASE', 'IFCDUCTSEGMENT', 'IFCPIPESEGMENT', 'IFCFLOWSEGMENT']
const DUP_SAMPLE = 400
const SYSTEM_CLASSES = ['IFCDISTRIBUTIONSYSTEM', 'IFCDISTRIBUTIONCIRCUIT', 'IFCSYSTEM', 'IFCBUILDINGSYSTEM', 'IFCBUILTSYSTEM']
const GROUP_CLASSES = [...SYSTEM_CLASSES, 'IFCGROUP', 'IFCZONE', 'IFCSTRUCTURALANALYSISMODEL', 'IFCINVENTORY', 'IFCASSET']
const STEEL_PROFILES = ['IFCISHAPEPROFILEDEF', 'IFCASYMMETRICISHAPEPROFILEDEF', 'IFCUSHAPEPROFILEDEF', 'IFCLSHAPEPROFILEDEF',
  'IFCTSHAPEPROFILEDEF', 'IFCCSHAPEPROFILEDEF', 'IFCZSHAPEPROFILEDEF']

/** web-ifc entity reference ({ type: 5, value: id }) → id. */
const ref = (v: unknown): number | undefined => {
  if (typeof v === 'number') return v
  const x = (v as Wrapped)?.value
  return typeof x === 'number' && (v as { type?: unknown }).type === 5 ? x : undefined
}
const bool = (v: unknown): boolean | undefined => {
  const x = (v as Wrapped)?.value ?? v
  if (x === true || x === 'T' || x === '.T.' || x === 'TRUE') return true
  if (x === false || x === 'F' || x === '.F.' || x === 'FALSE') return false
  return undefined
}
const nums = (v: unknown): number[] => {
  const arr = Array.isArray(v) ? v : (v as Wrapped)?.value
  return Array.isArray(arr) ? arr.map((x) => num(x) ?? NaN) : []
}

/** Rigid transform: columns x, y, z of a 3×3 rotation, plus translation t (model units). */
interface Xf { x: number[]; y: number[]; z: number[]; t: number[] }
const IDENT: Xf = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], t: [0, 0, 0] }
const norm = (v: number[]): number[] | undefined => {
  const l = Math.hypot(v[0], v[1], v[2])
  return l > 1e-12 && Number.isFinite(l) ? [v[0] / l, v[1] / l, v[2] / l] : undefined
}
const apply = (m: Xf, p: number[]): number[] => [0, 1, 2].map((i) => m.x[i] * p[0] + m.y[i] * p[1] + m.z[i] * p[2] + m.t[i])
const rot = (m: Xf, d: number[]): number[] => [0, 1, 2].map((i) => m.x[i] * d[0] + m.y[i] * d[1] + m.z[i] * d[2])

type LinesFn = (name: string, max: number, stride?: number) => { line: Record<string, unknown>; i: number }[]
interface V2Input {
  api: CollectApi
  modelId: number
  codes: Map<string, number>
  counts: Map<string, number>
  lines: LinesFn
  unitScale: number
  structural: SummaryV2Extras['structuralSignals']
  base: ContextSummaryV1
}

function emptyExtras(base: ContextSummaryV1): SummaryV2Extras {
  return {
    modelKey: { fileName: base.header.fileName ?? '' },
    groups: { systemNames: [], zoneNames: [], groupCount: 0 },
    storeys: [],
    grids: { axisTags: [], count: 0 },
    placement: {},
    georef: { level: 'none' },
    structuralSignals: { loadBearingTrue: 0, loadBearingFalse: 0, analyticalModel: false, rebar: 0, steelProfiles: 0 },
    dupKeys: [],
  }
}

const baseName = (p: string) => p.replace(/^.*[\\/]/, '')

function collectV2Extras({ api, modelId, codes, counts, lines, unitScale, structural, base }: V2Input): SummaryV2Extras {
  const get = (id: number | undefined): Record<string, unknown> | undefined => {
    if (id === undefined) return undefined
    try { return api.GetLine(modelId, id) as Record<string, unknown> } catch { return undefined }
  }
  const direction = (id: number | undefined): number[] | undefined => {
    const d = nums(get(id)?.DirectionRatios)
    return d.length >= 2 ? norm([d[0], d[1], d[2] ?? 0]) : undefined
  }
  const axis2 = (id: number | undefined): Xf => {
    const a = get(id)
    if (!a) return IDENT
    const loc = nums(get(ref(a.Location))?.Coordinates)
    const t = [loc[0] ?? 0, loc[1] ?? 0, loc[2] ?? 0].map((v) => (Number.isFinite(v) ? v : 0))
    const z = direction(ref(a.Axis)) ?? [0, 0, 1]
    const rx = direction(ref(a.RefDirection)) ?? (Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])
    const dot = rx[0] * z[0] + rx[1] * z[1] + rx[2] * z[2]
    const x = norm([rx[0] - dot * z[0], rx[1] - dot * z[1], rx[2] - dot * z[2]]) ?? [1, 0, 0]
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
    return { x, y, z, t }
  }
  // IfcLocalPlacement chains are shared (storey → building → site), so cache them.
  const cache = new Map<number, Xf | null>()
  const placement = (id: number | undefined, depth = 0): Xf | null => {
    if (id === undefined || depth > 32) return null
    const hit = cache.get(id)
    if (hit !== undefined) return hit
    cache.set(id, null) // cycle guard
    const p = get(id)
    let out: Xf | null = null
    if (p && p.RelativePlacement != null) {
      const local = axis2(ref(p.RelativePlacement))
      const parentId = ref(p.PlacementRelTo)
      const parent = parentId === undefined ? IDENT : placement(parentId, depth + 1)
      if (parent) out = { x: rot(parent, local.x), y: rot(parent, local.y), z: rot(parent, local.z), t: apply(parent, local.t) }
    }
    cache.set(id, out)
    return out
  }
  const originM = (line: Record<string, unknown> | undefined): [number, number, number] | undefined => {
    const xf = placement(ref(line?.ObjectPlacement))
    return xf ? [xf.t[0] * unitScale, xf.t[1] * unitScale, xf.t[2] * unitScale] : undefined
  }

  const x = emptyExtras(base)
  x.groups.groupCount = GROUP_CLASSES.reduce((n, c) => n + (counts.get(c) ?? 0), 0)
  x.grids.count = counts.get('IFCGRID') ?? 0
  x.georef = { level: base.geo.hasMapConversion ? 'LoGeoRef50' : base.geo.siteLatLon ? 'LoGeoRef20' : 'none', ...(base.geo.epsg ? { epsg: base.geo.epsg } : {}) }
  x.structuralSignals = {
    ...structural,
    analyticalModel: (counts.get('IFCSTRUCTURALANALYSISMODEL') ?? 0) > 0,
    rebar: (counts.get('IFCREINFORCINGBAR') ?? 0) + (counts.get('IFCREINFORCINGMESH') ?? 0) + (counts.get('IFCTENDON') ?? 0),
    steelProfiles: STEEL_PROFILES.reduce((n, c) => n + (counts.get(c) ?? 0), 0),
  }

  safe(() => {
    const name = baseName(x.modelKey.fileName)
    if (!name) return
    const c = parseContainerName(name)
    if (!c.iso) return
    const role = name.replace(/\.[^.]+$/, '').split(/[-_]/).filter(Boolean)[5]
    x.modelKey.iso19650 = {
      project: c.project ?? undefined, originator: c.originator ?? undefined, volume: c.zone ?? undefined,
      level: c.level ?? undefined, type: c.type ?? undefined, role, number: c.number ?? undefined,
    }
  })
  safe(() => {
    const p = lines('IFCPROJECT', 1)[0]?.line
    if (p) { x.modelKey.projectName = str(p.Name) ?? str(p.LongName); x.modelKey.projectGuid = str(p.GlobalId) }
    const b = lines('IFCBUILDING', 1)[0]?.line
    if (b) x.modelKey.buildingGuid = str(b.GlobalId)
  })
  safe(() => {
    const site = lines('IFCSITE', 1)[0]?.line
    if (!site) return
    x.modelKey.siteGuid = str(site.GlobalId)
    x.placement.siteOriginM = originM(site)
  })
  safe(() => {
    for (const cls of SYSTEM_CLASSES) {
      for (const { line } of lines(cls, 30)) {
        const name = str(line.Name)
        const pt = str(line.PredefinedType)
        const label = name && pt && pt !== 'NOTDEFINED' && pt !== 'USERDEFINED' ? `${name} [${pt}]` : name ?? pt
        if (label) x.groups.systemNames.push(label)
      }
    }
    for (const { line } of lines('IFCZONE', 30)) { const n = str(line.Name) ?? str(line.LongName); if (n) x.groups.zoneNames.push(n) }
  })
  safe(() => {
    const code = codes.get('IFCBUILDINGSTOREY')
    if (code === undefined) return
    const contained = new Map<number, number>()
    for (const { line } of lines('IFCRELCONTAINEDINSPATIALSTRUCTURE', 4000)) {
      const sid = ref(line.RelatingStructure)
      const rel = line.RelatedElements
      if (sid !== undefined && Array.isArray(rel)) contained.set(sid, (contained.get(sid) ?? 0) + rel.length)
    }
    const ids = api.GetLineIDsWithType(modelId, code)
    for (let i = 0; i < ids.size() && i < 400; i++) {
      const id = ids.get(i)
      const st = get(id)
      if (!st) continue
      const elev = num(st.Elevation)
      x.storeys.push({
        name: str(st.Name) ?? str(st.LongName) ?? '',
        elev: elev !== undefined ? elev * unitScale : (originM(st)?.[2] ?? NaN),
        guid: str(st.GlobalId),
        count: contained.get(id) ?? 0,
      })
    }
  })
  safe(() => {
    for (const { line } of lines('IFCGRIDAXIS', 200)) { const t = str(line.AxisTag); if (t) x.grids.axisTags.push(t) }
    const o = originM(lines('IFCGRID', 1)[0]?.line)
    if (o) x.grids.originM = [o[0], o[1]]
  })
  safe(() => {
    for (const { line } of lines('IFCGEOMETRICREPRESENTATIONCONTEXT', 10)) {
      const tn = direction(ref(line.TrueNorth))
      // Angle from model +Y to true north, positive towards +X.
      if (tn) { x.placement.trueNorthDeg = (Math.atan2(tn[0], tn[1]) * 180) / Math.PI; return }
    }
  })
  safe(() => {
    const mc = lines('IFCMAPCONVERSION', 1)[0]?.line
    if (!mc) return
    const a = num(mc.XAxisAbscissa)
    const o = num(mc.XAxisOrdinate)
    x.georef = {
      ...x.georef,
      eastings: num(mc.Eastings), northings: num(mc.Northings), orthoHeight: num(mc.OrthogonalHeight),
      ...(a !== undefined && o !== undefined ? { rotationDeg: (Math.atan2(o, a) * 180) / Math.PI } : {}),
      scale: num(mc.Scale) ?? 1,
    }
  })
  safe(() => {
    // Per class in expressID order, then interleaved round-robin across classes, so a
    // budget trim (which cuts from the end) keeps every primary class represented.
    const perClass: { id: number; cls: string }[][] = []
    for (const cls of DUP_CLASSES) {
      const code = codes.get(cls)
      if (code === undefined) continue
      const ids = api.GetLineIDsWithType(modelId, code)
      const list: { id: number; cls: string }[] = []
      for (let i = 0; i < ids.size() && i < DUP_SAMPLE; i++) list.push({ id: ids.get(i), cls })
      list.sort((a, b) => a.id - b.id)
      if (list.length) perClass.push(list)
    }
    const picked: { id: number; cls: string }[] = []
    for (let i = 0; picked.length < DUP_SAMPLE && perClass.some((l) => i < l.length); i++) {
      for (const l of perClass) if (i < l.length && picked.length < DUP_SAMPLE) picked.push(l[i])
    }
    const seen = new Set<string>()
    // bboxM: extent of the sampled primary elements' placement origins (metres).
    // Approximate by design (origins, not mesh extents; ≤ DUP_SAMPLE elements),
    // but free: the placements are read for the keys anyway.
    const lo = [Infinity, Infinity, Infinity]
    const hi = [-Infinity, -Infinity, -Infinity]
    for (const { id, cls } of picked) {
      const line = get(id)
      const o = originM(line)
      if (o) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], o[i]); hi[i] = Math.max(hi[i], o[i]) }
      const guid = str(line?.GlobalId)
      if (!guid) continue
      const key = dupKey(cls, guid)
      if (seen.has(key.k)) continue
      seen.add(key.k)
      x.dupKeys.push(key)
    }
    if (Number.isFinite(lo[0])) x.placement.bboxM = [lo[0], lo[1], lo[2], hi[0], hi[1], hi[2]]
  })
  return x
}

function collectSpaces(acc: SummaryAccumulator, rows: { line: Record<string, unknown> }[]): void {
  for (const { line } of rows) {
    if (!acc.wantsSpaceNames) break
    acc.addSpaceName(str(line.LongName))
    acc.addSpaceName(str(line.Name))
  }
}

/** IfcCompoundPlaneAngleMeasure [deg, min, sec, millionths] → decimal degrees. */
export function dms(raw: unknown): number | undefined {
  // web-ifc wraps the list as IfcCompoundPlaneAngleMeasure { type, value: number[] }.
  const v = Array.isArray(raw) ? raw : (raw as Wrapped)?.value
  if (!Array.isArray(v) || v.length < 3) return undefined
  const p = v.map((x) => num(x) ?? 0)
  const sign = p.some((x) => x < 0) ? -1 : 1
  const [d, m, s, u = 0] = p.map(Math.abs)
  return Math.round(sign * (d + m / 60 + (s + u / 1e6) / 3600) * 1e5) / 1e5
}
