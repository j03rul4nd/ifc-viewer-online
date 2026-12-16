// Pure context detector (E-CONTEXT C-3, D-445): ContextSummaryV1 + signatures pack → ModelContext.
// No I/O, no AI; < 1 ms. Every inference carries evidence strings for the UI.

import type { SignatureClause, SignaturesPack } from '../../knowledge/types'
import { detectAuthoringTool } from '../autofix/origin'
import { guessJurisdiction } from './jurisdiction'
import type {
  Confidence, ContextOverride, ContextSummaryV1, Discipline, ModelContext, Phase, ScoredProjectType, SizeBucket,
} from './types'

const lc = (s: string) => s.toLowerCase()

function classCount(s: ContextSummaryV1, cls: string): number {
  const want = lc(cls)
  let n = 0
  for (const [k, v] of Object.entries(s.classCounts)) if (lc(k) === want) n += v
  return n
}

function groupShare(s: ContextSummaryV1, classes: string[] | undefined): number {
  if (!classes || s.totalElements <= 0) return 0
  return classes.reduce((n, c) => n + classCount(s, c), 0) / s.totalElements
}

const re = (src: string) => { try { return new RegExp(src, 'i') } catch { return null } }

/** Returns an evidence string when the clause matches, else null. */
export function matchClause(c: SignatureClause, s: ContextSummaryV1, pack: Pick<SignaturesPack, 'classGroups'>): string | null {
  if (c.spaceNameRegex) {
    const r = re(c.spaceNameRegex)
    // Pure codes ("1", "0.12", "A-03") carry no meaning; share is over named spaces only.
    const named = s.spaceNameSamples.filter((x) => /\p{L}{2,}/u.test(x))
    const n = named.length
    if (!r || n === 0) return null
    const hits = named.filter((x) => r.test(x)).length
    const share = hits / n
    return hits > 0 && share >= (c.minShare ?? 0) ? `spaces:${hits}/${n}` : null
  }
  if (c.classPresent) return classCount(s, c.classPresent) > 0 ? `class:${c.classPresent}` : null
  if (c.classCountAbove) {
    const [cls, n] = c.classCountAbove
    const have = classCount(s, cls)
    return have > n ? `class:${cls}×${have}` : null
  }
  if (c.classGroupShareAbove) {
    const [g, r] = c.classGroupShareAbove
    const share = groupShare(s, pack.classGroups[g])
    return share > r ? `group:${g}=${Math.round(share * 100)}%` : null
  }
  if (c.psetPresent) {
    const want = lc(c.psetPresent)
    return Object.keys(s.psetNames).some((p) => lc(p) === want) ? `pset:${c.psetPresent}` : null
  }
  if (c.profileNameRegex) {
    const r = re(c.profileNameRegex)
    const hit = r && s.profileNameSamples.find((x) => r.test(x))
    return hit ? `profile:${hit}` : null
  }
  if (c.materialNameRegex) {
    const r = re(c.materialNameRegex)
    const hit = r && s.materialNameSamples.find((x) => r.test(x))
    return hit ? `material:${hit}` : null
  }
  if (c.nameRegex) {
    const r = re(c.nameRegex)
    // V2 summaries also carry the IfcProject name ("Hotel Vela"): explicit use evidence.
    const projectName = (s as { modelKey?: { projectName?: string } }).modelKey?.projectName ?? ''
    const hit = r && [...s.spaceNameSamples, s.header.fileName ?? '', projectName].find((x) => x && r.test(x))
    return hit ? `name:${hit}` : null
  }
  if (c.spatialRoot) return s.spatialRoots.some((x) => lc(x) === lc(c.spatialRoot!)) ? `root:${c.spatialRoot}` : null
  if (c.alignment !== undefined) return s.hasAlignment.any === c.alignment && c.alignment ? 'alignment' : null
  if (c.alignmentCant !== undefined) return s.hasAlignment.cant === c.alignmentCant && c.alignmentCant ? 'alignment:cant' : null
  if (c.linearPlacement !== undefined) return s.hasLinearPlacement === c.linearPlacement && c.linearPlacement ? 'linear-placement' : null
  if (c.storeysBetween) {
    const [a, b] = c.storeysBetween
    return s.storeyCount >= a && s.storeyCount <= b ? `storeys:${s.storeyCount}` : null
  }
  if (c.statusMix) {
    const present = c.statusMix.filter((v) => (s.statusValues[v] ?? 0) > 0)
    return present.length >= 2 ? `status:${present.join('+')}` : null
  }
  if (c.proxyShareAbove !== undefined) return s.proxyShare > c.proxyShareAbove ? `proxies:${Math.round(s.proxyShare * 100)}%` : null
  return null
}

export function scoreProjectTypes(s: ContextSummaryV1, pack: SignaturesPack): ScoredProjectType[] {
  const w = pack.weights
  const scored: ScoredProjectType[] = []
  for (const t of pack.types) {
    const evidence: string[] = []
    let score = 0
    let strong = 0
    for (const c of t.strong) { const e = matchClause(c, s, pack); if (e) { score += w.strong; strong++; evidence.push(e) } }
    if (strong === 0) continue // supporting signals alone never name a project type
    for (const c of t.supporting) { const e = matchClause(c, s, pack); if (e) { score += w.supporting; evidence.push(e) } }
    for (const c of t.negative) { const e = matchClause(c, s, pack); if (e) { score += w.negative; evidence.push(`not:${e}`) } }
    if (score <= 0) continue
    const confidence: Confidence = score >= 6 ? 'high' : score >= 4 ? 'medium' : 'low'
    scored.push({ id: t.id, score, confidence, evidence })
  }
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  const max = scored[0]?.score ?? 0
  return scored.filter((x) => x.score >= max * pack.keepRatioOfMax)
}

const ARCH = ['IfcWall', 'IfcWallStandardCase', 'IfcDoor', 'IfcWindow', 'IfcCovering', 'IfcFurnishingElement', 'IfcFurniture',
  'IfcStair', 'IfcStairFlight', 'IfcRailing', 'IfcRoof', 'IfcCurtainWall', 'IfcSlab']
const STRUCT = ['IfcBeam', 'IfcColumn', 'IfcMember', 'IfcPlate', 'IfcFooting', 'IfcPile', 'IfcMechanicalFastener',
  'IfcReinforcingBar', 'IfcReinforcingMesh', 'IfcTendon', 'IfcElementAssembly']
const SITE = ['IfcGeographicElement', 'IfcEarthworksCut', 'IfcEarthworksFill', 'IfcCivilElement', 'IfcSurfaceFeature']
const INFRA_ROOTS = ['IfcRoad', 'IfcRailway', 'IfcBridge', 'IfcMarineFacility', 'IfcTunnel']
const MEP_EXTRA = ['IfcEnergyConversionDevice', 'IfcLightFixture', 'IfcElectricAppliance', 'IfcFan', 'IfcPump', 'IfcTank',
  'IfcFlowMovingDevice', 'IfcSanitaryTerminal', 'IfcDistributionFlowElement', 'IfcDistributionControlElement']

export function detectDiscipline(s: ContextSummaryV1, pack: Pick<SignaturesPack, 'classGroups'>): Discipline {
  if (s.spatialRoots.some((r) => INFRA_ROOTS.includes(r)) || s.hasAlignment.any) return 'infra'
  const shares: [Discipline, number][] = [
    ['architecture', groupShare(s, ARCH)],
    ['structure', groupShare(s, STRUCT)],
    ['mep', groupShare(s, [...(pack.classGroups.mep ?? []), ...MEP_EXTRA])],
    ['site', groupShare(s, SITE)],
  ]
  shares.sort((a, b) => b[1] - a[1])
  const [[top, a], [, b]] = shares
  if (a === 0) return 'mixed'
  if (a < 0.5 && b > 0.25) return 'mixed'
  return top
}

export function detectPhase(s: ContextSummaryV1): Phase {
  if (s.totalElements === 0) return 'unknown'
  const st = s.statusValues
  const renov = ['EXISTING', 'DEMOLISH', 'NEW', 'TEMPORARY'].filter((k) => (st[k] ?? 0) > 0)
  if ((st.DEMOLISH ?? 0) > 0 || renov.length >= 2) return 'renovation'
  const text = `${s.header.fileName ?? ''} ${s.header.originatingSystem ?? ''}`
  if (/as[-_ ]?built|record[-_ ]model|\bfm\b|handover/i.test(text)) return 'as-built'
  const cobie = Object.entries(s.psetNames).filter(([k]) => /cobie/i.test(k)).reduce((n, [, v]) => n + v, 0)
  if (cobie > 0 && cobie >= s.totalElements * 0.3) return 'as-built'
  return 'design'
}

export function sizeBucket(s: ContextSummaryV1): SizeBucket {
  const order: SizeBucket[] = ['small', 'medium', 'large', 'huge']
  const byCount = s.totalElements < 5_000 ? 0 : s.totalElements < 50_000 ? 1 : s.totalElements < 300_000 ? 2 : 3
  const mb = s.fileSizeMB ?? 0
  const bySize = mb < 30 ? 0 : mb < 150 ? 1 : mb < 500 ? 2 : 3
  return order[Math.max(byCount, bySize)]
}

export function detectTool(s: ContextSummaryV1): ModelContext['authoringTool'] {
  const h = s.header
  const all = `${h.originatingSystem ?? ''} ${h.app ?? ''} ${h.preprocessor ?? ''}`
  if (/advance\s*steel/i.test(all)) return { id: 'advance-steel' }
  if (/openroads|openrail|openbridge/i.test(all)) return { id: 'openroads' }
  const o = detectAuthoringTool({
    originatingSystem: h.originatingSystem, preprocessorVersion: h.preprocessor, author: h.author,
    organization: h.org, applicationName: h.app, applicationVersion: h.appVersion, schema: s.schema,
  })
  const id = o.tool === 'ifcopenshell' ? 'bonsai' : o.tool === 'unknown' || o.tool === 'vectorworks' ? 'other' : o.tool
  return { id, ...(o.version ? { version: o.version } : {}), ...(o.exporterVersion ? { exporter: o.exporterVersion } : {}) }
}

export function detectContext(s: ContextSummaryV1, pack: SignaturesPack): ModelContext {
  return {
    v: 1,
    projectTypes: scoreProjectTypes(s, pack),
    discipline: detectDiscipline(s, pack),
    authoringTool: detectTool(s),
    schema: s.schema,
    jurisdiction: guessJurisdiction(s),
    phase: detectPhase(s),
    size: sizeBucket(s),
    overridden: {},
  }
}

/** User corrections win; the detected alternatives stay listed after the chosen type. */
export function applyContextOverride(ctx: ModelContext, ov: ContextOverride | null | undefined): ModelContext {
  if (!ov) return ctx
  const out: ModelContext = { ...ctx, overridden: { ...ctx.overridden } }
  if (ov.projectType) {
    const rest = ctx.projectTypes.filter((t) => t.id !== ov.projectType)
    const top = ctx.projectTypes[0]?.score ?? 1
    out.projectTypes = [{ id: ov.projectType, score: Math.max(top, 1), confidence: 'high', evidence: ['user'] }, ...rest]
    out.overridden.projectTypes = true
  }
  if (ov.country) { out.jurisdiction = { country: ov.country, confidence: 1, evidence: ['user'] }; out.overridden.jurisdiction = true }
  if (ov.phase) { out.phase = ov.phase; out.overridden.phase = true }
  if (ov.discipline) { out.discipline = ov.discipline; out.overridden.discipline = true }
  return out
}
