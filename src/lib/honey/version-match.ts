// ─── "Is this another version?" (docs-planning/50-honey-funnel.md §15, Momento 2) ──
// Pure heuristic: does a newly opened IFC look like another revision of a model
// already in the scene? Evidence, strongest first:
//   1. GUID overlap ≥ 30 % of a sample of the newer file's GlobalIds.
//   2. Same project name (IfcProject.Name), or the same filename stem once
//      version tokens (v2, rev B, _R03, dates, "final"…) are stripped.
// Discipline files of one federation share a project name but almost no GUIDs
// and different stems; when a real GUID sample says "unrelated", a bare
// project-name match is not enough.

import type { OfferSurface } from './offer-gate'

export interface VersionCandidate {
  id: string
  fileName: string
  projectName?: string | null
  /** A sample of the file's GlobalIds (any order, duplicates ignored). */
  guids?: readonly string[]
}

export type VersionMatchReason = 'guids' | 'projectName' | 'fileName'

export interface VersionMatch {
  baseId: string
  headId: string
  reason: VersionMatchReason
  /** What to call the project in the banner. */
  project: string
  overlap: number | null
}

export const GUID_OVERLAP_MIN = 0.3
/** Below this many sampled GUIDs on both sides an overlap figure is noise. */
export const GUID_SAMPLE_MIN = 20
/** A measured overlap below this vetoes a name-only match (federation, not versions). */
export const GUID_UNRELATED_MAX = 0.05

const VERSION_TOKENS: RegExp[] = [
  /\b\d{4}[-_.]?\d{2}[-_.]?\d{2}\b/g,            // 2026-12-07, 20261207
  /\b\d{2}[-_.]\d{2}[-_.]\d{2,4}\b/g,            // 07-12-2026, 07.12.26
  /\b(?:rev(?:ision)?|ver(?:sion)?)\s*[-_.]?\s*[a-z]?\d*[a-z]?\b/gi, // rev B, revision 3, version2
  /\bv\s*\d+(?:\.\d+)*[a-z]?\b/gi,               // v2, v1.3
  /\br\d+[a-z]?\b/gi,                            // R03
  /\b(?:final|draft|old|new|latest|copy|copia|borrador|definitivo|updated)\b/gi,
  /\(\d+\)/g,                                    // "model (2)"
]

/** Filename without extension and version tokens, lower-case, separators collapsed. */
export function versionStem(fileName: string): string {
  let s = fileName.replace(/^.*[\\/]/, '').replace(/\.(ifc|ifczip|ifcxml|frag)$/i, '')
  s = s.replace(/[_.]+/g, ' ')
  for (const re of VERSION_TOKENS) s = s.replace(re, ' ')
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
}

/** Project name normalised for comparison; null for empty or placeholder names. */
export function normalizeProjectName(name: string | null | undefined): string | null {
  if (!name) return null
  const n = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
  if (!n || /^(project|proyecto|projekt|projet|progetto|projecte|projeto|default|undefined|unnamed|untitled|0001|\$)$/.test(n)) return null
  return n
}

/** Share of `head`'s sample present in `base` (0..1), or null when the sample is too small. */
export function guidOverlap(base: readonly string[] | undefined, head: readonly string[] | undefined): number | null {
  if (!base || !head) return null
  const a = new Set(base), b = new Set(head)
  if (a.size < GUID_SAMPLE_MIN || b.size < GUID_SAMPLE_MIN) return null
  let hit = 0
  for (const g of b) if (a.has(g)) hit++
  return hit / b.size
}

/** Too few to give a share, and still enough to see that they have (nearly) nothing in common. */
function apart(base: readonly string[] | undefined, head: readonly string[] | undefined): boolean {
  if (!base || !head || guidOverlap(base, head) !== null) return false
  const a = new Set(base), b = new Set(head)
  return a.size >= 4 && b.size >= 4 && [...b].filter((g) => a.has(g)).length / Math.min(a.size, b.size) < GUID_OVERLAP_MIN
}

/** Match one candidate pair; `base` is the model already loaded, `head` the new one. */
export function matchPair(base: VersionCandidate, head: VersionCandidate): VersionMatch | null {
  if (base.id === head.id) return null
  const overlap = guidOverlap(base.guids, head.guids)
  const project = bannerProjectName(base, head)
  const out = (reason: VersionMatchReason): VersionMatch => ({ baseId: base.id, headId: head.id, reason, project, overlap })
  if (overlap !== null && overlap >= GUID_OVERLAP_MIN) return out('guids')
  const vetoed = overlap !== null && overlap < GUID_UNRELATED_MAX
  const sa = versionStem(base.fileName), sb = versionStem(head.fileName)
  const sameStem = sa.length >= 3 && sa === sb
  if (sameStem && fileNamesDiffer(base.fileName, head.fileName)) return out('fileName')
  const pa = normalizeProjectName(base.projectName), pb = normalizeProjectName(head.projectName)
  // The files of one small building share the name of the project and nothing else:
  // with few GlobalIds a share is noise, but none in common is not another version.
  if (pa && pa === pb && !vetoed && !apart(base.guids, head.guids)) return out('projectName')
  return null
}

/** The newest model against every earlier one; the best match wins (GUIDs > file name > project). */
export function findVersionMatch(loaded: readonly VersionCandidate[], added: VersionCandidate): VersionMatch | null {
  const rank: Record<VersionMatchReason, number> = { guids: 3, fileName: 2, projectName: 1 }
  let best: VersionMatch | null = null
  for (const m of loaded) {
    const r = matchPair(m, added)
    if (r && (!best || rank[r.reason] > rank[best.reason])) best = r
  }
  return best
}

function fileNamesDiffer(a: string, b: string): boolean {
  return a.trim().toLowerCase() !== b.trim().toLowerCase()
}

/** Filename stem with version tokens stripped, original casing kept ("Duplex_v2.ifc" → "Duplex"). */
export function prettyStem(fileName: string): string {
  let s = fileName.replace(/^.*[\\/]/, '').replace(/\.(ifc|ifczip|ifcxml|frag)$/i, '')
  s = s.replace(/[_.]+/g, ' ')
  for (const re of VERSION_TOKENS) s = s.replace(re, ' ')
  return s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
}

/**
 * What to call the project in the banner: a meaningful IfcProject.Name, else the
 * version-stripped filename stem (loaded model first). Never the new file's raw name.
 */
export function bannerProjectName(base: VersionCandidate, head: VersionCandidate): string {
  for (const c of [base, head]) if (normalizeProjectName(c.projectName)) return c.projectName!.trim()
  return prettyStem(base.fileName) || prettyStem(head.fileName) || base.fileName.replace(/^.*[\\/]/, '')
}

interface GuidNode { globalId?: string; children?: ReadonlyArray<unknown>; containedElements?: ReadonlyArray<{ globalId?: string }> }
/**
 * GlobalIds of the elements in a spatial tree, depth-first, capped. The project, the
 * building and its storeys are the same in every discipline of one building, so they
 * say nothing: they only go when the tree has no elements.
 */
export function sampleGuids(nodes: ReadonlyArray<GuidNode> | null | undefined, cap = 500): string[] {
  const places: string[] = [], elements: string[] = []
  const walk = (list: ReadonlyArray<GuidNode>): void => {
    for (const n of list) {
      if (elements.length >= cap) return
      if (n.globalId && places.length < cap) places.push(n.globalId)
      for (const e of n.containedElements ?? []) { if (elements.length >= cap) return; if (e.globalId) elements.push(e.globalId) }
      if (n.children?.length) walk(n.children as ReadonlyArray<GuidNode>)
    }
  }
  if (nodes) walk(nodes)
  return elements.length ? elements : places
}

// Surface for offers rendered deep in the compare workspace, set by App with
// the same inputs as the other honey offers (checked with canShowOffer).
let surface: OfferSurface | null = null
export function setVersionOfferSurface(s: OfferSurface | null): void { surface = s }
export function versionOfferSurface(): OfferSurface | null { return surface }
