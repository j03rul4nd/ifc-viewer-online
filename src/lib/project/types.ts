// E-PROJECT P3 (D-446): the federated ProjectContext, derived purely from per-model
// ContextSummaryV2 + knowledge packs. Types only; no IO.

import type { PackHeader, SignaturesPack } from '../../knowledge/types'
import type { Confidence, ContextSummaryV2, ProjectTypeId } from '../context/types'

export type Conf = Confidence

export type ProjectDiscipline =
  | 'architecture' | 'structure' | 'mep-hvac' | 'mep-plumbing' | 'mep-electrical' | 'mep'
  | 'fire' | 'site-landscape' | 'civil-infra' | 'interior' | 'coordination' | 'mixed'

/**
 * One piece of evidence. `level: 'info'` marks evidence whose knowledge source is not
 * verified: it is shown, but it can never by itself lift a confidence to `high`.
 */
/** `code` + `params` render through the `project` i18n namespace (`ev.<code>`); `detail` is the English fallback. */
export type EvParams = Record<string, string | number>
export interface Ev { signal: string; weight: number; detail: string; code?: string; params?: EvParams; source?: string; level?: 'evidence' | 'info' }

export type ModelRoleKind = 'authoring' | 'reference' | 'coordination' | 'survey' | 'as-built'

export interface ModelRole {
  modelId: string
  fileName: string
  discipline: ProjectDiscipline
  role: ModelRoleKind
  function?: string
  confidence: Conf
  evidence: Ev[]
  /** Normalised discipline scores (top = 1), for drill-down. */
  scores: Partial<Record<ProjectDiscipline, number>>
  overridden?: boolean
  scope: { storeys?: [string, string]; zone?: string; volume?: string }
}

export type MissionId = 'new-build' | 'renovation' | 'extension' | 'infrastructure-upgrade' | 'as-built-handover' | 'fit-out'

export interface ModelRelations {
  reference: string
  sameProject: { ok: boolean; evidence: Ev[] }
  storeys: {
    canonical: { name: string; elev: number }[]
    byModel: Record<string, { matched: number; offsets: { name: string; deltaM: number }[] }>
  }
  grids: { sharedTags: string[]; byModel: Record<string, { jaccard: number; originDeltaM?: number }> }
  georef: {
    reference: string
    byModel: Record<string, { epsgMatch: boolean | null; dE?: number; dN?: number; dH?: number; dRotDeg?: number }>
  }
  /**
   * bboxM is the extent of the SAMPLED placement origins (not geometry), so overlap is
   * approximate: a thin MEP riser can show a tiny box. Treat as a coarse signal only.
   */
  placement: { approximate: true; overlap: Record<string, number>; farApart: string[] }
}

export interface ProjectContext {
  v: 1
  projectKey: string
  function: { id: ProjectTypeId; confidence: Conf; evidence: Ev[] }[]
  mission: { id: MissionId; evidence: Ev[] } | null
  models: ModelRole[]
  relations: ModelRelations
  expected: { discipline: string; required: boolean; source: string; verified: boolean }[]
  overridden: Partial<Record<'function' | 'mission', true>>
}

export interface ProjectModelInput { modelId: string; summary: ContextSummaryV2 }

// ── Packs (src/knowledge/disciplines.json, project-expectations.json) ────────

export interface DisciplineDef {
  id: ProjectDiscipline
  roleCodes: string[]
  ownedClasses: string[]
  entityMix: { classes: string[]; minShare: number }
  systemTypes: string[]
  psets: string[]
  verified: boolean
  sources: string[]
}

export interface DisciplinesPack extends Omit<PackHeader, 'kind'> {
  kind: 'disciplines'
  mixedMargin: number
  weights: { fileRole: number; systems: number; entityMix: number; psets: number; modelDetect: number }
  roleCodes: Record<string, { discipline: ProjectDiscipline; verified: boolean; sources: string[] }>
  disciplines: DisciplineDef[]
}

export interface ExpectationEntry { discipline: string; required: boolean; severity: string; verified: boolean; sources: string[] }

export interface ProjectExpectationsPack extends Omit<PackHeader, 'kind'> {
  kind: 'project-expectations'
  projectTypes: Record<string, ExpectationEntry[]>
}

export interface ProjectPacks {
  disciplines: DisciplinesPack
  expectations: ProjectExpectationsPack
  signatures: SignaturesPack
}
