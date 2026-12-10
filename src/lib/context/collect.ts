// Worker-side collector for ContextSummaryV1 (E-CONTEXT C-1, D-445).
// Reads only counts, the STEP header and small capped samples of a few entity
// kinds — no geometry, no full-model pass. Every step is guarded: a failure
// leaves that field at its default and never breaks validation.

import { createSummaryAccumulator, type SummaryAccumulator } from './summary'
import type { ContextSummaryV1 } from './types'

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
  schema: string | null
}

export function collectContextSummary({ api, modelId, buffer, schema }: CollectInput): ContextSummaryV1 {
  const acc = createSummaryAccumulator()
  acc.setSchema(schema)
  acc.setFileSize(buffer.byteLength)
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
  safe(() => {
    const stride = strideFor('IFCPROPERTYSINGLEVALUE', LIMITS.valueSample)
    for (const { line } of lines('IFCPROPERTYSINGLEVALUE', LIMITS.valueSample, stride)) {
      if (/^status$/i.test(str(line.Name) ?? '')) acc.addStatus(str(line.NominalValue))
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
  safe(() => {
    for (const { line } of lines('IFCSIUNIT', 40)) {
      if (str(line.UnitType) === 'LENGTHUNIT') { acc.setLengthUnit({ name: str(line.Name) ?? 'METRE', prefix: str(line.Prefix) }); return }
    }
    for (const { line } of lines('IFCCONVERSIONBASEDUNIT', 40)) {
      if (str(line.UnitType) === 'LENGTHUNIT') { acc.setLengthUnit({ name: str(line.Name) ?? 'OTHER' }); return }
    }
  })

  return acc.finish()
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
