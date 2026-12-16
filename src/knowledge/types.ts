// Knowledge pack types (E-CONTEXT, D-445). Packs are static JSON under src/knowledge/,
// language-neutral (text only via i18n keys in the `context-why` namespace) and checked
// at build time by scripts/validate-knowledge.mjs.

export type SeverityLetter = 'E' | 'W' | 'I'
export type ProjectGroup = 'R' | 'S' | 'M' | 'I' | 'H'

export interface PackHeader {
  kind: 'index' | 'signatures' | 'catalogue' | 'sources' | 'type' | 'national' | 'tool'
  id: string
  /** CalVer YYYY.M.N */
  packVersion: string
  /** YYYY-MM-DD; > 18 months old fails the build. */
  reviewedAt: string
}

/** Every claim carries its sources and whether at least one of them was fetched and checked. */
export interface Sourced {
  verified: boolean
  sources: string[]
}

export interface KnowledgeSource {
  title: string
  url: string
  publisher: string
  date: string
  dateKind: 'published' | 'checked'
  verified: boolean
  checkedAt: string
  note?: string
}

export interface SourcesPack extends PackHeader { kind: 'sources'; sources: Record<string, KnowledgeSource> }

export interface SignatureClause {
  spaceNameRegex?: string
  minShare?: number
  classPresent?: string
  classCountAbove?: [string, number]
  classGroupShareAbove?: [string, number]
  psetPresent?: string
  profileNameRegex?: string
  materialNameRegex?: string
  nameRegex?: string
  spatialRoot?: string
  alignment?: boolean
  alignmentCant?: boolean
  linearPlacement?: boolean
  storeysBetween?: [number, number]
  statusMix?: string[]
  proxyShareAbove?: number
}

export interface TypeSignature extends Sourced {
  id: string
  group: ProjectGroup
  nameKey: string
  strong: SignatureClause[]
  supporting: SignatureClause[]
  negative: SignatureClause[]
}

export interface SignaturesPack extends PackHeader {
  kind: 'signatures'
  weights: { strong: number; supporting: number; negative: number }
  keepRatioOfMax: number
  classGroups: Record<string, string[]>
  types: TypeSignature[]
}

export type SeverityByGroup = Record<ProjectGroup, SeverityLetter | null>

export interface CatalogueEntry extends Sourced {
  id: string
  titleKey: string
  noteKey?: string
  /** Existing validator ruleIds this K-id maps to; empty ⇒ advisory (never counted in RULE_COUNT). */
  ruleIds: string[]
  advisory: boolean
  /** Effective severity. Unverified entries are info-only. */
  severityByGroup: SeverityByGroup
  /** Research proposal kept for promotion once the source is verified. */
  candidateSeverityByGroup?: SeverityByGroup
  fixerKind?: 'auto' | 'semi' | 'confirm' | 'report'
}

export interface CataloguePack extends PackHeader { kind: 'catalogue'; entries: CatalogueEntry[] }

export interface RuleMultiplier extends Sourced { ruleId: string; factor: number }

export interface TypePack extends PackHeader, Sourced {
  kind: 'type'
  group: ProjectGroup
  nameKey: string
  multipliers: RuleMultiplier[]
  requiredData: (Sourced & { ifc: string })[]
  whyLines: Record<string, string>
}

export interface NationalHook extends Sourced {
  id: string
  adviceKey: string
  kIds: string[]
  effectiveFrom?: string
  phased?: boolean
  scope?: string
  namingProfile?: string
}

export interface NationalPack extends PackHeader, Sourced {
  kind: 'national'
  country: string
  nameKey: string
  langHints: string[]
  classificationSystems: (Sourced & { name: string; codeRegex?: string })[]
  hooks: NationalHook[]
  multipliers: RuleMultiplier[]
}

export interface ToolQuirk extends Sourced {
  id: string
  /** Major-version range, inclusive; empty = any version. */
  range: { min?: number; max?: number }
  kIds: string[]
  adviceKey: string
}

export interface ToolPack extends PackHeader, Sourced {
  kind: 'tool'
  appRegex: string
  nameKey: string
  quirks: ToolQuirk[]
}

export interface IndexPack extends PackHeader {
  kind: 'index'
  packs: { kind: 'type' | 'national' | 'tool'; id: string; file: string; appliesWhen: Record<string, string> }[]
}
