/**
 * Authoring-tool detection from IFC header fields and OwnerHistory (T-453 F1).
 * Pure: callers pass whatever strings they have; missing fields are fine.
 */
import type { CrossFinding } from '../project/checks'
import type { ProjectContext, ProjectDiscipline } from '../project/types'

export type AuthoringTool =
  | 'revit' | 'tekla' | 'archicad' | 'allplan' | 'vectorworks'
  | 'civil3d' | 'ifcopenshell' | 'other' | 'unknown'

export interface OriginInput {
  /** FILE_NAME.originating_system */
  originatingSystem?: string | null
  /** FILE_NAME.preprocessor_version */
  preprocessorVersion?: string | null
  /** FILE_NAME.author (joined) */
  author?: string | null
  /** FILE_NAME.organization (joined) */
  organization?: string | null
  /** IfcOwnerHistory.OwningApplication.ApplicationFullName */
  applicationName?: string | null
  /** IfcOwnerHistory.OwningApplication.Version */
  applicationVersion?: string | null
  /** FILE_SCHEMA, e.g. IFC2X3 / IFC4 / IFC4X3_ADD2 */
  schema?: string | null
}

export interface AuthoringOrigin {
  tool: AuthoringTool
  /** Version of the authoring application, e.g. "2024" */
  version?: string
  /** Version of the IFC exporter, e.g. "24.2.20" */
  exporterVersion?: string
  /** 0..1 */
  confidence: number
  schema?: string
}

interface Pattern { tool: Exclude<AuthoringTool, 'other' | 'unknown'>; re: RegExp; version?: RegExp }

// Order matters: Civil 3D before Revit (both Autodesk).
const PATTERNS: Pattern[] = [
  { tool: 'civil3d', re: /civil\s*3d|autocad\s+civil/i, version: /(20\d\d)/ },
  { tool: 'revit', re: /revit/i, version: /revit\s*(20\d\d)/i },
  { tool: 'tekla', re: /tekla/i, version: /tekla\s+structures\s*(?:version\s*)?(20\d\d(?:\s*sp\d+)?|\d+(?:\.\d+)*)/i },
  { tool: 'archicad', re: /archicad|graphisoft/i, version: /archicad(?:[-\s]*64)?[-\s]*(\d{2}(?:\.\d+)*)/i },
  { tool: 'allplan', re: /allplan/i, version: /allplan\s*(20\d\d(?:[-.]\d+)*)/i },
  { tool: 'vectorworks', re: /vectorworks/i, version: /vectorworks\s*(20\d\d)/i },
  { tool: 'ifcopenshell', re: /ifcopenshell|blenderbim|bonsai/i, version: /(?:ifcopenshell|blenderbim|bonsai)\D*(\d+\.\d+(?:\.\d+)*)/i },
]

export const REVIT_EXPORTER_SIGNATURE = /exporter\b.*alternate ui/i

const clean = (s?: string | null) => (s ?? '').trim()

/** Tool whose name pattern matches `text` (shared with the legacy adapter). */
export function matchTool(text: string | null | undefined): AuthoringTool | undefined {
  return match(clean(text))?.tool
}

function match(text: string): Pattern | undefined {
  return text ? PATTERNS.find((p) => p.re.test(text)) : undefined
}

function versionFrom(p: Pattern, ...texts: string[]): string | undefined {
  if (!p.version) return undefined
  for (const t of texts) {
    const m = t.match(p.version)
    if (m?.[1]) return m[1].trim()
  }
  return undefined
}

function exporterVersionFrom(...texts: string[]): string | undefined {
  // Revit IFC exporter stamps e.g. "Exporter 24.2.20.0"
  const m = texts.join(' ').match(/exporter\s*(?:version\s*)?(\d+\.\d+(?:\.\d+)*)/i)
  return m?.[1]
}

export function detectAuthoringTool(input: OriginInput): AuthoringOrigin {
  const orig = clean(input.originatingSystem)
  const pre = clean(input.preprocessorVersion)
  const app = clean(input.applicationName)
  const appVer = clean(input.applicationVersion)
  const meta = `${clean(input.author)} ${clean(input.organization)}`.trim()
  const schema = clean(input.schema) || undefined

  const pOrig = match(orig)
  const pApp = match(app)
  const pPre = match(pre)
  let p: Pattern | undefined
  let confidence = 0
  if (pOrig && pApp && pOrig.tool === pApp.tool) { p = pOrig; confidence = 0.95 }
  else if (pOrig) { p = pOrig; confidence = 0.85 }
  else if (pApp) { p = pApp; confidence = 0.8 }
  else if (pPre) { p = pPre; confidence = 0.6 }
  else {
    const pMeta = match(meta)
    if (pMeta) { p = pMeta; confidence = 0.4 }
  }

  // Revit's exporter leaves its own name out of FILE_NAME ("21.1.0.0 - Exporter
  // 21.1.0.0 - Alternate UI 21.1.0.0"); that signature alone still means Revit.
  if (!p && REVIT_EXPORTER_SIGNATURE.test(`${orig} ${pre}`)) {
    p = PATTERNS.find((x) => x.tool === 'revit')
    confidence = 0.6
  }

  if (!p) {
    return orig || app || pre
      ? { tool: 'other', confidence: 0.5, schema }
      : { tool: 'unknown', confidence: 0, schema }
  }

  const version = versionFrom(p, orig, app, pre) ?? (/\d/.test(appVer) ? appVer : undefined)
  const exporterVersion = exporterVersionFrom(orig, pre, app)
  return {
    tool: p.tool,
    confidence,
    schema,
    ...(version ? { version } : {}),
    ...(exporterVersion ? { exporterVersion } : {}),
  }
}

// ── E-PROJECT P8 (D-446): project-level causes ──────────────────────────────
// Pure helpers that read a federated ProjectContext + cross-model findings and say
// whether a per-model issue is better explained by the federation (the reference
// model) than by the model alone. Type-only imports: no packs are bundled here.

/** Optional project input for diagnose(); absent = single model, behaviour unchanged. */
export interface ProjectAdviceInput {
  ctx: ProjectContext
  findings: CrossFinding[]
  /** Model the advice is about (resolveAdviceModelId). */
  modelId: string
  /**
   * Verified knowledge source ids; only these may raise confidence. Optional on purpose:
   * the UI passes the store's findings, whose severity runCrossModelChecks already capped
   * to I via capSeverity(verifiedSources) when no cited source is verified, so W/E alone
   * proves verification and I never lifts confidence above 0.4. WHY_LINES cite only
   * sources marked verified in sources.json (asserted in diagnose-project.test.ts).
   */
  verifiedSources?: ReadonlySet<string>
}

export type ProjectCauseId = 'project-georef-mismatch' | 'project-storey-offset' | 'project-origin-shift' | 'project-discipline-misplaced'

export interface ProjectCause {
  id: ProjectCauseId
  finding: CrossFinding
  /** Validator rules this cause can explain. */
  explains: string[]
  /** Reference model id and file name the model disagrees with. */
  referenceModelId: string
  referenceFileName: string
  discipline: ProjectDiscipline | string
  /** 0..1; above 0.4 only when the finding is backed by a verified source (severity W/E). */
  confidence: number
}

const CAUSE_BY_CHECK: Partial<Record<CrossFinding['id'], { id: ProjectCauseId; explains: string[] }>> = {
  'X-02': { id: 'project-georef-mismatch', explains: ['RULE_COORDINATE_OFFSET'] },
  'X-01': { id: 'project-storey-offset', explains: ['RULE_STOREY_ELEVATION_ORDER', 'RULE_STOREY_ELEVATION_DUPLICATE', 'RULE_STOREY_ELEVATION_MISSING', 'RULE_MISSING_STOREY'] },
  'X-03': { id: 'project-origin-shift', explains: ['RULE_COORDINATE_OFFSET', 'RULE_UNIT_CONSISTENCY'] },
  // X-05 is about the model's own content, not a reference: no validator rule shows it, the finding is the evidence.
  'X-05': { id: 'project-discipline-misplaced', explains: [] },
}

/** Checks whose cause stands on its own (no reference model needed). */
const SELF_CONTAINED: ReadonlySet<CrossFinding['id']> = new Set(['X-05'])

/** Severity is already capped to I without a verified source; double-check when the set is known. */
function findingVerified(f: CrossFinding, verified?: ReadonlySet<string>): boolean {
  if (f.severity === 'I') return false
  return verified ? f.sources.some((s) => verified.has(s)) : true
}

/** Cross-model causes attributed to `modelId`, strongest first. Empty for the reference model. */
export function projectCauses(p: ProjectAdviceInput): ProjectCause[] {
  const ref = p.ctx.relations.reference
  if (p.ctx.models.length < 2) return []
  const own = p.ctx.models.find((m) => m.modelId === p.modelId)
  if (!own) return []
  const hasRef = !!ref && p.modelId !== ref
  const refFile = ref ? (p.ctx.models.find((m) => m.modelId === ref)?.fileName ?? ref) : ''
  const out: ProjectCause[] = []
  for (const f of p.findings) {
    if (f.modelId !== p.modelId) continue
    const map = CAUSE_BY_CHECK[f.id]
    if (!map) continue
    if (!hasRef && !SELF_CONTAINED.has(f.id)) continue
    if (f.messageKey === 'x01.consistentOffset') continue // structural offset by design, not a fault
    out.push({
      id: map.id, finding: f, explains: map.explains,
      referenceModelId: ref ?? '', referenceFileName: refFile, discipline: own.discipline,
      confidence: findingVerified(f, p.verifiedSources) ? (f.severity === 'E' ? 0.85 : 0.7) : 0.4,
    })
  }
  return out.sort((a, b) => b.confidence - a.confidence)
}

/** `key` is an i18n key in the validation namespace (probableCause.why.<discipline>.<rule>). */
export interface DisciplineWhy { ruleId: string; discipline: string; key: string; source: string }

/** ≤ 1 "In this project" line per discipline × rule. Every source cited is verified in sources.json. */
const WHY_LINES: Record<string, Record<string, { source: string }>> = {
  structure: {
    RULE_MISSING_TYPE: { source: 'iso-16739-2024' },
    RULE_MISSING_STOREY: { source: 'ifc43-docs' },
  },
  architecture: {
    RULE_MISSING_TYPE: { source: 'iso-16739-2024' },
  },
  mep: {
    RULE_MISSING_TYPE: { source: 'iso-16739-2024' },
  },
}

/** Discipline-aware line for the first matching rule; undefined without a federation or a match. */
export function disciplineWhy(p: ProjectAdviceInput, ruleIds: string[]): DisciplineWhy | undefined {
  if (p.ctx.models.length < 2) return undefined
  const own = p.ctx.models.find((m) => m.modelId === p.modelId)
  if (!own) return undefined
  const group = own.discipline.startsWith('mep') ? 'mep' : own.discipline
  const table = WHY_LINES[group]
  if (!table) return undefined
  for (const r of ruleIds) {
    const w = table[r]
    if (w && (!p.verifiedSources || p.verifiedSources.has(w.source))) return { ruleId: r, discipline: own.discipline, key: `probableCause.why.${group}.${r}`, source: w.source }
  }
  return undefined
}
