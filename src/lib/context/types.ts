// E-CONTEXT (D-445). Contract between the validator worker (ContextSummaryV1)
// and the main-thread detector (ModelContext). Keep both small and versioned.

/**
 * The V1 reader view. `v` admits 2 because a ContextSummaryV2 is a strict
 * superset: everything typed as V1 (results, chips, detector) reads a V2 as is.
 */
export interface ContextSummaryV1 {
  v: 1 | 2
  schema: string
  header: {
    app?: string
    appVersion?: string
    originatingSystem?: string
    preprocessor?: string
    fileName?: string
    author?: string
    org?: string
  }
  /** Element/spatial classes only, top 80; the rest summed in "_other". */
  classCounts: Record<string, number>
  totalElements: number
  spatialRoots: string[]
  storeyCount: number
  hasAlignment: { any: boolean; horizontal: boolean; vertical: boolean; cant: boolean; referents: number }
  hasLinearPlacement: boolean
  /** Top 60 property-set names by count (sampled on huge models). */
  psetNames: Record<string, number>
  /** Share (0..1) of elements that carry any Qto_* set (approximate). */
  qtoPresence: number
  spaceNameSamples: string[]
  statusValues: Record<string, number>
  classificationSystems: Record<string, number>
  profileNameSamples: string[]
  materialNameSamples: string[]
  geo: { hasMapConversion: boolean; crsName?: string; epsg?: number; siteLatLon?: [number, number]; maxAbsCoord?: number }
  postal: { country?: string; town?: string; region?: string }
  lengthUnit: { name: string; prefix?: string }
  nameLangHints: Record<string, number>
  proxyShare: number
  fileSizeMB?: number
}

/**
 * E-PROJECT P1 (D-446). Additive to V1: every V1 field is still there with the
 * same meaning, so V1 readers keep working. Adds a small federation fingerprint
 * (hard-capped; the whole summary stays within SUMMARY_CAPS.maxBytesV2).
 */
export interface ContextSummaryV2 extends Omit<ContextSummaryV1, 'v'> {
  v: 2
  modelKey: {
    fileName: string
    iso19650?: { project?: string; originator?: string; volume?: string; level?: string; type?: string; role?: string; number?: string }
    projectName?: string
    projectGuid?: string
    siteGuid?: string
    buildingGuid?: string
  }
  /** IfcSystem / IfcDistributionSystem (with PredefinedType) / IfcZone names; ≤ 30 each. */
  groups: { systemNames: string[]; zoneNames: string[]; groupCount: number }
  /** ≤ 120, metres, sorted by elevation; count = elements directly contained. */
  storeys: { name: string; elev: number; guid?: string; count: number }[]
  /** ≤ 80 tags. originM = first grid's placement origin (XY, metres). */
  grids: { axisTags: string[]; count: number; originM?: [number, number] }
  /** bboxM = [minX,minY,minZ,maxX,maxY,maxZ] of sampled primary-element placement origins (approximate, not mesh extents). */
  placement: { siteOriginM?: [number, number, number]; bboxM?: [number, number, number, number, number, number]; trueNorthDeg?: number }
  georef: {
    epsg?: number; eastings?: number; northings?: number; orthoHeight?: number; rotationDeg?: number; scale?: number
    level?: 'none' | 'LoGeoRef20' | 'LoGeoRef30' | 'LoGeoRef40' | 'LoGeoRef50'
  }
  structuralSignals: { loadBearingTrue: number; loadBearingFalse: number; analyticalModel: boolean; rebar: number; steelProfiles: number }
  /** ≤ 400: k = 8-char hash of (class family, global placement origin rounded to 0.05 m); c = class. */
  dupKeys: { k: string; c: string }[]
}

export const isContextSummaryV2 = (s: ContextSummaryV1 | ContextSummaryV2 | undefined | null): s is ContextSummaryV2 => s?.v === 2

export type ProjectTypeId = string
export type Confidence = 'high' | 'medium' | 'low'
export type Discipline = 'architecture' | 'structure' | 'mep' | 'infra' | 'site' | 'mixed'
export type Phase = 'design' | 'as-built' | 'renovation' | 'unknown'
export type SizeBucket = 'small' | 'medium' | 'large' | 'huge'

export interface ScoredProjectType {
  id: ProjectTypeId
  score: number
  confidence: Confidence
  evidence: string[]
}

export interface ModelContext {
  v: 1
  projectTypes: ScoredProjectType[]
  discipline: Discipline
  authoringTool: { id: string; version?: string; exporter?: string }
  schema: string
  jurisdiction: { country?: string; confidence: number; evidence: string[] }
  phase: Phase
  size: SizeBucket
  overridden: Partial<Record<'projectTypes' | 'jurisdiction' | 'phase' | 'discipline', true>>
}

/** What the user can correct; stored per project in projectMemoryStore. */
export interface ContextOverride {
  projectType?: ProjectTypeId
  country?: string
  phase?: Phase
  discipline?: Discipline
}
