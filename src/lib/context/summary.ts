// Pure ContextSummaryV1 accumulator (E-CONTEXT C-1, D-445).
// The validator worker feeds it O(1) facts; finish() applies the hard caps so the
// message stays within a few KB whatever the model size.

import type { ContextSummaryV1 } from './types'

export const SUMMARY_CAPS = {
  classes: 80,
  psets: 60,
  spaceNames: 60,
  profiles: 30,
  materials: 30,
  classifications: 20,
  statusValues: 12,
  str: 40,
  headerStr: 80,
  /** Hard byte budget for the serialised summary. */
  maxBytes: 5120,
} as const

/** Small fixed lexicon of room-name tokens per language (lowercase, no accents needed). */
const LANG_LEXICON: Record<string, RegExp> = {
  es: /\b(dormitorio|cocina|sal[oó]n|ba[nñ]o|aseo|pasillo|oficina|despacho|almac[eé]n|vest[ií]bulo|aula|habitaci[oó]n|planta)\b/i,
  en: /\b(bedroom|kitchen|living|bathroom|toilet|corridor|office|meeting|storage|lobby|classroom|ward|stair)\b/i,
  nl: /\b(slaapkamer|keuken|woonkamer|badkamer|gang|kantoor|berging|hal|klaslokaal|trap)\b/i,
  de: /\b(schlafzimmer|k[uü]che|wohnzimmer|bad|flur|b[uü]ro|lager|treppenhaus|klassenraum|zimmer)\b/i,
  fr: /\b(chambre|cuisine|s[eé]jour|salle de bain|couloir|bureau|stockage|hall|escalier)\b/i,
  it: /\b(camera|cucina|soggiorno|bagno|corridoio|ufficio|magazzino|scala)\b/i,
  pt: /\b(quarto|cozinha|sala|banheiro|casa de banho|corredor|escrit[oó]rio|armaz[eé]m)\b/i,
}

/** Canonical CamelCase for classes the detector cares about; others fall back to a lowercase form. */
const KNOWN_CLASSES = [
  'IfcWall', 'IfcWallStandardCase', 'IfcSlab', 'IfcBeam', 'IfcColumn', 'IfcMember', 'IfcPlate', 'IfcDoor', 'IfcWindow',
  'IfcStair', 'IfcStairFlight', 'IfcRamp', 'IfcRailing', 'IfcRoof', 'IfcCovering', 'IfcCurtainWall', 'IfcFooting', 'IfcPile',
  'IfcDeepFoundation', 'IfcMechanicalFastener', 'IfcElementAssembly', 'IfcReinforcingBar', 'IfcReinforcingMesh', 'IfcTendon',
  'IfcDiscreteAccessory', 'IfcBuildingElementProxy', 'IfcBuildingElementPart', 'IfcFurnishingElement', 'IfcFurniture',
  'IfcSpace', 'IfcZone', 'IfcBuildingStorey', 'IfcBuilding', 'IfcSite', 'IfcFacility', 'IfcFacilityPart', 'IfcRoad', 'IfcRailway',
  'IfcBridge', 'IfcMarineFacility', 'IfcTunnel', 'IfcAlignment', 'IfcCourse', 'IfcKerb', 'IfcPavement', 'IfcRail', 'IfcTrackElement',
  'IfcSignal', 'IfcBearing', 'IfcEarthworksFill', 'IfcEarthworksCut', 'IfcGeographicElement', 'IfcCivilElement',
  'IfcSurfaceFeature', 'IfcAnnotation', 'IfcSanitaryTerminal', 'IfcTank', 'IfcFlowMovingDevice', 'IfcPump', 'IfcFan',
  'IfcFlowSegment', 'IfcFlowFitting', 'IfcFlowTerminal', 'IfcFlowController', 'IfcDuctSegment', 'IfcDuctFitting',
  'IfcPipeSegment', 'IfcPipeFitting', 'IfcCableCarrierSegment', 'IfcCableSegment', 'IfcAirTerminal', 'IfcValve',
  'IfcDistributionElement', 'IfcDistributionSystem', 'IfcDistributionPort', 'IfcDistributionFlowElement',
  'IfcDistributionControlElement', 'IfcEnergyConversionDevice', 'IfcLightFixture', 'IfcElectricAppliance',
  'IfcOpeningElement', 'IfcVirtualElement', 'IfcTransportElement', 'IfcChimney', 'IfcShadingDevice',
]
const CANON = new Map(KNOWN_CLASSES.map((c) => [c.toUpperCase(), c]))

/** "IFCWALL" → "IfcWall" when known, else "Ifc" + lowercase rest (detector compares case-insensitively). */
export function canonicalClass(name: string): string {
  const up = name.toUpperCase()
  return CANON.get(up) ?? (up.startsWith('IFC') ? 'Ifc' + up.slice(3).toLowerCase() : name)
}

const SPATIAL_ROOTS = new Set(['IfcBuilding', 'IfcRoad', 'IfcRailway', 'IfcBridge', 'IfcFacility', 'IfcMarineFacility', 'IfcTunnel'])
const STATUS_KNOWN = new Set(['NEW', 'EXISTING', 'DEMOLISH', 'TEMPORARY'])

const slice = (s: string | undefined | null, n: number = SUMMARY_CAPS.str): string | undefined => {
  const t = (s ?? '').trim()
  return t ? t.slice(0, n) : undefined
}

function topN(rec: Map<string, number>, n: number, otherKey?: string): Record<string, number> {
  const sorted = [...rec.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const out: Record<string, number> = {}
  let other = 0
  sorted.forEach(([k, v], i) => { if (i < n) out[k] = v; else other += v })
  if (otherKey && other > 0) out[otherKey] = other
  return out
}

class Samples {
  private seen = new Set<string>()
  readonly items: string[] = []
  constructor(private cap: number) {}
  add(raw: string | undefined | null): boolean {
    const s = slice(raw)
    if (!s || this.items.length >= this.cap) return false
    const k = s.toLowerCase()
    if (this.seen.has(k)) return false
    this.seen.add(k); this.items.push(s)
    return true
  }
  get full() { return this.items.length >= this.cap }
}

export interface SummaryAccumulator {
  setSchema(schema: string | null | undefined): void
  setHeader(h: ContextSummaryV1['header']): void
  readonly header: ContextSummaryV1['header']
  addClassCount(ifcClass: string, n: number): void
  setStoreyCount(n: number): void
  setAlignment(a: Partial<ContextSummaryV1['hasAlignment']>): void
  setLinearPlacement(v: boolean): void
  addPset(name: string | undefined | null, n?: number): void
  /** Number of elements carrying a Qto_* set (approximate, may be sampled). */
  setQtoElements(n: number): void
  addSpaceName(name: string | undefined | null): void
  addStatus(value: string | undefined | null): void
  addClassification(name: string | undefined | null, edition?: string | null): void
  addProfileName(name: string | undefined | null): void
  addMaterialName(name: string | undefined | null): void
  setGeo(g: Partial<ContextSummaryV1['geo']>): void
  setPostal(p: ContextSummaryV1['postal']): void
  setLengthUnit(u: ContextSummaryV1['lengthUnit']): void
  setFileSize(bytes: number): void
  /** Wants more space names? (lets the collector stop early) */
  readonly wantsSpaceNames: boolean
  finish(): ContextSummaryV1
}

export function createSummaryAccumulator(): SummaryAccumulator {
  let schema = 'UNKNOWN'
  let header: ContextSummaryV1['header'] = {}
  const classes = new Map<string, number>()
  let storeys = 0
  let alignment: ContextSummaryV1['hasAlignment'] = { any: false, horizontal: false, vertical: false, cant: false, referents: 0 }
  let linear = false
  const psets = new Map<string, number>()
  let qtoElements = 0
  const spaces = new Samples(SUMMARY_CAPS.spaceNames)
  const status = new Map<string, number>()
  const classif = new Map<string, number>()
  const profiles = new Samples(SUMMARY_CAPS.profiles)
  const materials = new Samples(SUMMARY_CAPS.materials)
  let geo: ContextSummaryV1['geo'] = { hasMapConversion: false }
  let postal: ContextSummaryV1['postal'] = {}
  let lengthUnit: ContextSummaryV1['lengthUnit'] = { name: 'METRE' }
  let fileSizeMB: number | undefined
  const lang = new Map<string, number>()

  return {
    setSchema: (s) => { if (s) schema = s.slice(0, 20) },
    setHeader: (h) => {
      header = {}
      for (const [k, v] of Object.entries(h) as [keyof ContextSummaryV1['header'], string | undefined][]) {
        const s = slice(v, SUMMARY_CAPS.headerStr)
        if (s) header[k] = s
      }
    },
    addClassCount: (c, n) => { if (n > 0) { const k = canonicalClass(c); classes.set(k, (classes.get(k) ?? 0) + n) } },
    setStoreyCount: (n) => { storeys = n },
    setAlignment: (a) => {
      alignment = { ...alignment, ...a }
      alignment.any = alignment.any || alignment.horizontal || alignment.vertical || alignment.cant
    },
    setLinearPlacement: (v) => { linear = v },
    addPset: (name, n = 1) => {
      const s = slice(name)
      if (s) psets.set(s, (psets.get(s) ?? 0) + n)
    },
    setQtoElements: (n) => { qtoElements = n },
    addSpaceName: (name) => {
      if (!spaces.add(name)) return
      for (const [l, re] of Object.entries(LANG_LEXICON)) if (re.test(name!)) lang.set(l, (lang.get(l) ?? 0) + 1)
    },
    addStatus: (v) => {
      const s = slice(v)?.toUpperCase()
      if (!s) return
      const k = STATUS_KNOWN.has(s) ? s : 'OTHER'
      status.set(k, (status.get(k) ?? 0) + 1)
    },
    addClassification: (name, edition) => {
      const s = slice(name)
      if (!s) return
      const k = edition ? `${s} ${slice(edition, 12)}` : s
      classif.set(k, (classif.get(k) ?? 0) + 1)
    },
    addProfileName: (n) => { profiles.add(n) },
    addMaterialName: (n) => { materials.add(n) },
    setGeo: (g) => { geo = { ...geo, ...g, ...(g.crsName ? { crsName: slice(g.crsName) } : {}) } },
    setPostal: (p) => { postal = { country: slice(p.country), town: slice(p.town), region: slice(p.region) } },
    setLengthUnit: (u) => { lengthUnit = { name: slice(u.name) ?? 'METRE', ...(u.prefix ? { prefix: slice(u.prefix) } : {}) } },
    setFileSize: (b) => { fileSizeMB = Math.round((b / 1048576) * 10) / 10 },
    get header() { return header },
    get wantsSpaceNames() { return !spaces.full },
    finish() {
      let total = 0
      let proxies = 0
      const roots: string[] = []
      for (const [k, v] of classes) {
        if (SPATIAL_ROOTS.has(k)) roots.push(k)
        if (k === 'IfcOpeningElement' || k === 'IfcAnnotation' || SPATIAL_ROOTS.has(k) || k === 'IfcSite'
          || k === 'IfcBuildingStorey' || k === 'IfcSpace' || k === 'IfcZone' || k === 'IfcFacilityPart'
          || k === 'IfcDistributionSystem' || k === 'IfcDistributionPort' || k === 'IfcAlignment') continue
        total += v
        if (k === 'IfcBuildingElementProxy') proxies += v
      }
      classes.delete('IfcOpeningElement')
      const round3 = (x: number) => Math.round(x * 1000) / 1000
      const out: ContextSummaryV1 = {
        v: 1,
        schema,
        header,
        classCounts: topN(classes, SUMMARY_CAPS.classes, '_other'),
        totalElements: total,
        spatialRoots: roots.sort(),
        storeyCount: storeys,
        hasAlignment: alignment,
        hasLinearPlacement: linear,
        psetNames: topN(psets, SUMMARY_CAPS.psets),
        qtoPresence: total > 0 ? round3(Math.min(1, qtoElements / total)) : 0,
        spaceNameSamples: spaces.items,
        statusValues: topN(status, SUMMARY_CAPS.statusValues),
        classificationSystems: topN(classif, SUMMARY_CAPS.classifications),
        profileNameSamples: profiles.items,
        materialNameSamples: materials.items,
        geo,
        postal: Object.fromEntries(Object.entries(postal).filter(([, v]) => v)) as ContextSummaryV1['postal'],
        lengthUnit,
        nameLangHints: Object.fromEntries(lang),
        proxyShare: total > 0 ? round3(proxies / total) : 0,
        ...(fileSizeMB !== undefined ? { fileSizeMB } : {}),
      }
      return enforceBudget(out)
    },
  }
}

/** Trim the largest sample arrays until the JSON fits SUMMARY_CAPS.maxBytes. */
export function enforceBudget(s: ContextSummaryV1): ContextSummaryV1 {
  const size = () => new TextEncoder().encode(JSON.stringify(s)).length
  const shrinkable: (keyof Pick<ContextSummaryV1, 'spaceNameSamples' | 'materialNameSamples' | 'profileNameSamples'>)[] =
    ['spaceNameSamples', 'materialNameSamples', 'profileNameSamples']
  let guard = 0
  while (size() > SUMMARY_CAPS.maxBytes && guard++ < 200) {
    const arr = shrinkable.map((k) => s[k]).sort((a, b) => b.length - a.length)[0]
    if (arr.length > 5) { arr.length = Math.ceil(arr.length * 0.75); continue }
    const recs = [s.psetNames, s.classCounts].sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0]
    const keys = Object.entries(recs).sort((a, b) => a[1] - b[1]).map(([k]) => k).filter((k) => k !== '_other')
    if (keys.length <= 10) break
    for (const k of keys.slice(0, Math.ceil(keys.length / 4))) delete recs[k]
  }
  return s
}

/** Byte size of a summary as sent over postMessage (JSON-equivalent). */
export const summaryBytes = (s: ContextSummaryV1): number => new TextEncoder().encode(JSON.stringify(s)).length
