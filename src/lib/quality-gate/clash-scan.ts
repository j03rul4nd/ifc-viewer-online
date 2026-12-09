// ─── Quality Gate: clash evidence for one delivered file (QG-5) ──────────────
// /delivery/ checks files without a 3D scene, so the clash feed of the gate is
// an in-file scan, not a federated coordination run:
//
//   duplicates   two elements of the same class sharing the same space
//                (copied twice, imported twice);
//   hard clashes structure (beams, columns, members…) against services
//                (pipes, ducts, cable carriers…) modelled in the same file.
//
// Cross-discipline coordination between separate models stays in the viewer's
// clash panel. The scan runs only when the package's gate policy has a
// `clash_max` check: it opens a second WASM heap, which a phone pays for.
// Evidence is kept in this browser, keyed by policy id + file sha256, so it
// belongs to these exact bytes and never to the next revision.

import type { EngineClash, EngineInput, EngineTest } from '../clash/engine'
import { NEVER_TESTED, classFamily } from '../clash/model'
import type { KvStore } from './policy-store'

export const CLASH_SCAN_VERSION = 1
const SERVICES = new Set(['Piping', 'Ductwork', 'Electrical'])
/** Overlap below this many metres is a modelling touch, not a clash. */
export const SCAN_TOLERANCE = 0.01
const TOP = 20

export interface ScanElement {
  expressId: number
  globalId: string | null
  ifcClass: string
  name: string | null
  /** World triangles, xyz × 3 per triangle. */
  tris: Float32Array
}

export interface ClashFinding {
  kind: 'duplicate' | 'hard'
  a: { globalId: string | null; ifcClass: string; name: string | null }
  b: { globalId: string | null; ifcClass: string; name: string | null }
  /** Overlap depth in metres (box estimate). */
  depth: number
  point: [number, number, number]
}

export interface ClashEvidence {
  version: number
  sha256: string
  scannedAt: string
  elements: number
  duplicates: number
  hard: number
  /** What the gate reads: duplicates + hard clashes. */
  open: number
  /** The worst findings first, at most 20. */
  top: ClashFinding[]
}

/** Elements the scan tests (spatial, openings, annotations and furniture never). */
export function testable(ifcClass: string): boolean {
  return !NEVER_TESTED.test(ifcClass.toUpperCase())
}

/** Engine input for one file: a duplicate pass over everything, one structure × services test. */
export function scanInput(elements: readonly ScanElement[]): EngineInput {
  let floats = 0
  for (const e of elements) floats += e.tris.length
  const positions = new Float32Array(floats)
  const offsets = new Uint32Array(elements.length + 1)
  const classIds = new Map<string, number>()
  const classIndex = new Int32Array(elements.length)
  const structure: number[] = [], services: number[] = [], all: number[] = []
  let at = 0
  elements.forEach((e, i) => {
    offsets[i] = at
    positions.set(e.tris, at)
    at += e.tris.length
    const cls = e.ifcClass.toUpperCase()
    if (!classIds.has(cls)) classIds.set(cls, classIds.size)
    classIndex[i] = classIds.get(cls)!
    all.push(i)
    const fam = classFamily(cls)
    if (fam === 'Structure') structure.push(i)
    else if (SERVICES.has(fam)) services.push(i)
  })
  offsets[elements.length] = at
  const tests: EngineTest[] = structure.length && services.length
    ? [{ id: 'structure-services', kind: 'hard', tolerance: SCAN_TOLERANCE, a: structure, b: services }]
    : []
  return { positions, offsets, modelIndex: new Uint16Array(elements.length), classIndex, duplicates: all, tests }
}

/** Collapse engine output into evidence: one finding per element pair, deepest first. */
export function summarizeScan(sha256: string, elements: readonly ScanElement[], clashes: readonly EngineClash[], scannedAt = new Date().toISOString()): ClashEvidence {
  const seen = new Set<string>()
  const findings: ClashFinding[] = []
  const ref = (i: number) => ({ globalId: elements[i].globalId, ifcClass: elements[i].ifcClass, name: elements[i].name })
  for (const c of clashes) {
    const key = c.a < c.b ? `${c.a}:${c.b}` : `${c.b}:${c.a}`
    if (seen.has(key)) continue
    seen.add(key)
    findings.push({
      kind: c.test === 'structure-services' ? 'hard' : 'duplicate',
      a: ref(c.a), b: ref(c.b),
      depth: Math.round(c.depth * 1000) / 1000,
      point: c.point.map((v) => Math.round(v * 1000) / 1000) as [number, number, number],
    })
  }
  findings.sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'duplicate' ? -1 : 1) || y.depth - x.depth)
  const duplicates = findings.filter((f) => f.kind === 'duplicate').length
  return {
    version: CLASH_SCAN_VERSION, sha256, scannedAt,
    elements: elements.length, duplicates, hard: findings.length - duplicates, open: findings.length,
    top: findings.slice(0, TOP),
  }
}

// ── evidence store ───────────────────────────────────────────────────────────

const evidenceKey = (policyId: string, sha: string): string => `ifc-gate-clash:${policyId}:${sha}`

function kv(s?: KvStore): KvStore | null {
  if (s) return s
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function loadClashEvidence(policyId: string, sha: string, s?: KvStore): ClashEvidence | null {
  try {
    const raw = kv(s)?.getItem(evidenceKey(policyId, sha))
    if (!raw) return null
    const e = JSON.parse(raw) as ClashEvidence
    return e?.version === CLASH_SCAN_VERSION && e.sha256 === sha && Number.isInteger(e.open) ? e : null
  } catch { return null }
}

export function saveClashEvidence(policyId: string, e: ClashEvidence, s?: KvStore): void {
  try { kv(s)?.setItem(evidenceKey(policyId, e.sha256), JSON.stringify(e)) } catch { /* private mode */ }
}
