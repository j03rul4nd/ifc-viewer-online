// ─── compare/ids-versions.ts ──────────────────────────────────────────────────
// Run one IDS against both versions of a set and say what moved. The existing
// ids-diff.ts keys failures by express id, which is right for two runs of the
// SAME loaded file and wrong across versions (every export renumbers). Here the
// key is spec name + GlobalId, and the checks run on the snapshots themselves —
// no second parse of any file, and a saved baseline can be re-checked against
// an IDS it never saw.
//
// An element is only called fixed when the other version lists every failure of
// that spec and the element is not there; new, the other way round. Where a list
// is partial the spec is marked and its counts, which are always whole, speak.

import { checkSpec, summarizeResults } from '../ids/ids-engine'
import { isFullList, listedCount, listedFailures, MAX_LISTED_FAILURES } from '../ids/ids-failures'
import type { IdsDocument, IdsResult } from '../ids/ids-types'
import type { ModelSnapshot, SetDiff } from './types'

export interface IdsSetRun {
  /** Per file: the IDS result of that snapshot. */
  byFile: Record<string, IdsResult>
  /** Element-weighted score across the set (0–100). */
  score: number
  checks: number
  passed: number
}

export function runIdsOnSet(doc: IdsDocument, snaps: readonly ModelSnapshot[]): IdsSetRun {
  const byFile: Record<string, IdsResult> = {}
  let checks = 0, passed = 0
  for (const s of snaps) {
    const modelSchema = s.schema ?? undefined
    let moreLimit = MAX_LISTED_FAILURES
    const r = summarizeResults(doc.title, doc.specifications.map((d) => {
      const spec = checkSpec(d, s.elements, { modelSchema, moreLimit })
      moreLimit -= listedCount(spec) - spec.failures.length
      return spec
    }), modelSchema)
    byFile[s.fileName] = r
    for (const spec of r.specs) { checks += spec.applicableCount; passed += spec.passedCount }
  }
  return { byFile, score: checks ? Math.round((passed / checks) * 1000) / 10 : 100, checks, passed }
}

export interface IdsFailureDelta {
  spec: string
  globalId: string
  ifcClass: string
  name: string
  file: string
  /** Human-readable reasons from the side where it fails (head for introduced, base for resolved). */
  reasons: string[]
  /** The element also changed between versions — the likely cause. */
  elementChanged: boolean
}

export interface IdsSpecDelta {
  spec: string
  baseFailed: number
  headFailed: number
  baseApplicable: number
  headApplicable: number
  /** The failing elements of one version are not all known: fixed or new ones may be missing from the lists. */
  partial: boolean
}

export interface IdsVersionDiff {
  baseScore: number
  headScore: number
  resolved: IdsFailureDelta[]
  introduced: IdsFailureDelta[]
  /** Specs whose lists are partial. When there are any, the three numbers here are minimums. */
  partialSpecs: string[]
  persistent: number
  bySpec: IdsSpecDelta[]
}

type FailRec = Omit<IdsFailureDelta, 'elementChanged'>

interface Failures { byKey: Map<string, FailRec>; /** Specs where some failure is not listed or cannot be followed. */ partial: Set<string> }

function failures(run: IdsSetRun): Failures {
  const out = new Map<string, FailRec>(), partial = new Set<string>()
  for (const [file, r] of Object.entries(run.byFile)) {
    for (const s of r.specs) {
      if (!isFullList(s)) partial.add(s.name)
      for (const f of listedFailures(s)) {
        // An element with no GlobalId cannot be followed across versions (express
        // ids change on every export). -1 is the spec itself: nothing applicable.
        if (!f.globalId && f.expressId >= 0) { partial.add(s.name); continue }
        const gid = f.globalId || '::-1'
        out.set(`${s.name}\u0000${gid}`, {
          spec: s.name, globalId: gid, ifcClass: f.ifcClass, name: f.name, file,
          reasons: f.reasons.map((x) => [x.code, ...Object.values(x.params ?? {})].join(' ')),
        })
      }
    }
  }
  return { byKey: out, partial }
}

function specTotals(run: IdsSetRun): Map<string, { failed: number; applicable: number }> {
  const m = new Map<string, { failed: number; applicable: number }>()
  for (const r of Object.values(run.byFile)) for (const s of r.specs) {
    const t = m.get(s.name) ?? { failed: 0, applicable: 0 }
    t.failed += s.failedCount; t.applicable += s.applicableCount
    m.set(s.name, t)
  }
  return m
}

export function diffIdsAcrossVersions(base: IdsSetRun, head: IdsSetRun, diff?: SetDiff): IdsVersionDiff {
  const changed = new Set(diff?.elements.filter((e) => e.status !== 'unchanged').map((e) => e.globalId) ?? [])
  const b = failures(base), h = failures(head), bf = b.byKey, hf = h.byKey
  const resolved: IdsFailureDelta[] = [], introduced: IdsFailureDelta[] = []
  let persistent = 0
  for (const [k, f] of bf) {
    if (hf.has(k)) persistent++
    else if (!h.partial.has(f.spec)) resolved.push({ ...f, elementChanged: changed.has(f.globalId) })
  }
  for (const [k, f] of hf) if (!bf.has(k) && !b.partial.has(f.spec)) introduced.push({ ...f, elementChanged: changed.has(f.globalId) })

  const bt = specTotals(base), ht = specTotals(head)
  const names = [...new Set([...bt.keys(), ...ht.keys()])].sort()
  const bySpec = names.map((spec) => ({
    spec,
    baseFailed: bt.get(spec)?.failed ?? 0, headFailed: ht.get(spec)?.failed ?? 0,
    baseApplicable: bt.get(spec)?.applicable ?? 0, headApplicable: ht.get(spec)?.applicable ?? 0,
    partial: b.partial.has(spec) || h.partial.has(spec),
  }))

  return { baseScore: base.score, headScore: head.score, resolved, introduced, persistent, bySpec, partialSpecs: bySpec.filter((s) => s.partial).map((s) => s.spec) }
}

/** A count as it can be shown: whole, a minimum, or a dash when nothing is known for certain. */
export const atLeast = (n: number, d: Pick<IdsVersionDiff, 'partialSpecs'>): string =>
  d.partialSpecs.length === 0 ? String(n) : n > 0 ? `≥ ${n}` : '—'
