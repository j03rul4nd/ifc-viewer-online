// E-CONTEXT (D-445). Contract between the validator worker (ContextSummaryV1)
// and the main-thread detector (ModelContext). Keep both small and versioned.

export interface ContextSummaryV1 {
  v: 1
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
