import { describe, expect, it } from 'vitest'
import { runClashTests } from '../clash/engine'
import { evaluateGate, defaultPolicy, type GatePolicy } from './gate'
import { loadClashEvidence, saveClashEvidence, scanInput, summarizeScan, testable, type ScanElement } from './clash-scan'
import type { KvStore } from './policy-store'

/** Axis-aligned box as 12 triangles. */
function box(min: [number, number, number], max: [number, number, number]): Float32Array {
  const [x0, y0, z0] = min, [x1, y1, z1] = max
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
  const f = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]]
  return new Float32Array(f.flatMap((t) => t.flatMap((i) => v[i])))
}
const el = (id: number, ifcClass: string, tris: Float32Array): ScanElement => ({ expressId: id, globalId: `G${id}`, ifcClass, name: null, tris })

function mem(): KvStore {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

describe('clash scan (QG-5)', () => {
  it('skips spatial and furniture classes', () => {
    expect(testable('IfcBeam')).toBe(true)
    expect(testable('IfcSpace')).toBe(false)
    expect(testable('IFCFURNISHINGELEMENT')).toBe(false)
  })

  it('finds a pipe through a beam and a duplicated wall, not a pipe beside the beam', () => {
    const els = [
      el(1, 'IfcBeam', box([0, 0, 0], [4, 0.3, 0.5])),
      el(2, 'IfcPipeSegment', box([2, -1, 0.2], [2.1, 1, 0.3])), // through the beam
      el(3, 'IfcPipeSegment', box([0, 2, 0.2], [4, 2.1, 0.3])), // 1.7 m away
      el(4, 'IfcWall', box([10, 0, 0], [14, 0.2, 3])),
      el(5, 'IfcWall', box([10, 0, 0], [14, 0.2, 3])), // copy
    ]
    const ev = summarizeScan('abc', els, runClashTests(scanInput(els)), '2026-12-09T00:00:00Z')
    expect(ev).toMatchObject({ elements: 5, duplicates: 1, hard: 1, open: 2 })
    expect(ev.top[0].kind).toBe('duplicate')
    expect(ev.top.find((f) => f.kind === 'hard')).toMatchObject({ a: { globalId: 'G1' }, b: { globalId: 'G2' } })
  })

  it('feeds clash_max, and missing evidence is never a pass', async () => {
    const policy: GatePolicy = { ...defaultPolicy('p'), checks: [{ id: 'clashes', kind: 'clash_max', max: 0, severity: 'blocking' }] }
    const missing = await evaluateGate(policy, { report: null, clashes: null }, [], '2026-12-09T00:00:00Z')
    expect(missing.checks[0].outcome).toBe('missing')
    const fail = await evaluateGate(policy, { report: null, clashes: { open: 2 } }, [], '2026-12-09T00:00:00Z')
    expect(fail.checks[0]).toMatchObject({ outcome: 'fail', actual: 2 })
  })

  it('keeps evidence per policy and file sha', () => {
    const kv = mem()
    const ev = summarizeScan('sha1', [], [], '2026-12-09T00:00:00Z')
    saveClashEvidence('pkg', ev, kv)
    expect(loadClashEvidence('pkg', 'sha1', kv)).toEqual(ev)
    expect(loadClashEvidence('pkg', 'sha2', kv)).toBeNull()
    expect(loadClashEvidence('other', 'sha1', kv)).toBeNull()
  })
})
