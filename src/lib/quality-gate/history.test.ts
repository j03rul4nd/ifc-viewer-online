import { describe, it, expect } from 'vitest'
import { compareGate, loadHistory, modelKey, recordGate, MAX_HISTORY } from './history'
import type { GateResult } from './gate'
import type { KvStore } from './policy-store'

function mem(): KvStore { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) } }

function res(sha: string, score: number, ids: number, at = '2026-12-09T10:00:00Z', outcome: GateResult['outcome'] = 'rejected'): GateResult {
  return {
    kind: 'ifc-quality-gate-result', version: 1, outcome,
    policy: { id: 'pkg', version: 1, fingerprint: 'f' }, file: { name: `${sha}.ifc`, sha256: sha }, evaluatedAt: at,
    checks: [
      { id: 'score', kind: 'min_score', severity: 'blocking', outcome: score >= 70 ? 'pass' : 'fail', actual: score, expected: 70 },
      { id: 'ids', kind: 'ids_pass', severity: 'blocking', outcome: ids === 0 ? 'pass' : 'fail', actual: ids, expected: 0 },
    ],
    fingerprint: `fp-${sha}-${at}`,
  }
}

describe('gate history', () => {
  it('model key: naming stem, else file stem without revision', () => {
    expect(modelKey({ file: { name: 'x.ifc', sha256: '', size: 0 }, naming: { state: 'pass', stem: 'BCN-A-0001', status: null, revision: null, issues: [] } })).toBe('BCN-A-0001')
    expect(modelKey({ file: { name: 'Arquitectura_v07.ifc', sha256: '', size: 0 } })).toBe('arquitectura')
    expect(modelKey({ file: { name: 'BCN-IVO-0001.ifc', sha256: '', size: 0 } })).toBe('bcn-ivo-0001')
    expect(modelKey({ file: { name: 'Model-P02.ifc', sha256: '', size: 0 } })).toBe('model')
    expect(modelKey({ file: { name: 'Arquitectura_v06.ifc', sha256: '', size: 0 } })).toBe('arquitectura')
  })

  it('one entry per file hash, newest first, capped', () => {
    const s = mem()
    recordGate('p', 'm', res('a', 60, 1), s)
    recordGate('p', 'm', res('b', 80, 0, '2026-12-10', 'approved'), s)
    recordGate('p', 'm', res('a', 60, 1, '2026-12-11'), s)
    const h = loadHistory('p', 'm', s)
    expect(h.map((e) => e.sha256)).toEqual(['b', 'a'])
    expect(h[1].evaluatedAt).toBe('2026-12-11')
    for (let i = 0; i < 30; i++) recordGate('p', 'm', res(`x${i}`, 50, 0), s)
    expect(loadHistory('p', 'm', s)).toHaveLength(MAX_HISTORY)
  })

  it('processing errors are not recorded', () => {
    const s = mem()
    expect(recordGate('p', 'm', res('a', 0, 0, 'x', 'processing_error'), s)).toEqual([])
  })

  it('compares with the previous different file: fixed, new failures, worse and better', () => {
    const s = mem()
    recordGate('p', 'm', res('old', 60, 0, 't1', 'rejected'), s)
    const h = recordGate('p', 'm', res('new', 85, 3, 't2', 'rejected'), s)
    const c = compareGate(h[0], h)!
    expect(c.previous.sha256).toBe('old')
    expect(c.changes).toEqual([
      { id: 'score', change: 'fixed', from: 60, to: 85 },
      { id: 'ids', change: 'new_fail', from: 0, to: 3 },
    ])
    expect(c.direction).toBe(0)
    const h2 = recordGate('p', 'm', res('newer', 90, 1, 't3', 'rejected'), s)
    expect(compareGate(h2[0], h2)!.changes).toEqual([
      { id: 'score', change: 'better', from: 85, to: 90 },
      { id: 'ids', change: 'better', from: 3, to: 1 },
    ])
    const h3 = recordGate('p', 'm', res('newest', 75, 4, 't4', 'rejected'), s)
    expect(compareGate(h3[0], h3)!.changes.map((x) => x.change)).toEqual(['worse', 'worse'])
  })

  it('opening an older revision compares it with the one before it, not a newer one', () => {
    const s = mem()
    recordGate('p', 'm', res('r1', 60, 0, 't1'), s)
    recordGate('p', 'm', res('r2', 80, 0, 't2', 'approved'), s)
    const h = loadHistory('p', 'm', s)
    const r1 = h.find((e) => e.sha256 === 'r1')!
    expect(compareGate(r1, h)).toBeNull()
    const c = compareGate(h[0], h)!
    expect(c.direction).toBe(1)
    expect(c.outcomeFrom).toBe('rejected')
  })
})
