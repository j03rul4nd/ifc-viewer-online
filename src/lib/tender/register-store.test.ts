import { describe, expect, it } from 'vitest'
import type { KvStore } from '../quality-gate/policy-store'
import { newRegister } from './register'
import { clearRegister, loadRegister, saveRegister } from './register-store'

function mem(): KvStore {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

describe('register store (TC-2)', () => {
  it('keeps a record still being written and recomputes statuses on save', () => {
    const kv = mem()
    const reg = newRegister('EIR')
    reg.records.push({ id: 'R-001', text: '', category: 'other', method: { kind: 'manual' }, status: 'met', evidence: [], origin: 'manual' })
    const stored = saveRegister(reg, kv, new Date('2026-12-10T00:00:00Z'))
    expect(stored.records[0].status).toBe('open')
    expect(loadRegister(kv)?.records.map((r) => r.id)).toEqual(['R-001'])
    clearRegister(kv)
    expect(loadRegister(kv)).toBeNull()
  })

  it('ignores a corrupt stored value', () => {
    const kv = mem()
    kv.setItem('ifc-tender-register', '{not json')
    expect(loadRegister(kv)).toBeNull()
  })
})

import { loadCompiled, saveCompiled } from './register-store'
import { measuredBy } from './evidence'

describe('evidence loop (TC-3)', () => {
  it('remembers what went into the package and only feeds records a check measured', () => {
    const kv = mem()
    saveCompiled(new Map([['R-001', 'ids'], ['R-002', 'gate'], ['R-003', 'naming']]), kv)
    const compiled = loadCompiled(kv)
    expect([...compiled.keys()]).toEqual(['R-001', 'R-002', 'R-003'])
    const base = { at: '2026-12-10T00:00:00Z', fileName: 'a.ifc', fileSha256: 'x' }
    // A file checked against another package: nothing of ours ran.
    expect(measuredBy({ ...base, ids: { specs: [{ name: 'Doors' }] } as never, gate: { checks: [{ id: 'min-score' }] } as never }, compiled).size).toBe(0)
    const hit = measuredBy({ ...base, ids: { specs: [{ name: '[R-001] Doors' }] } as never, gate: { checks: [{ id: 'R-002' }] } as never }, compiled)
    expect([...hit.keys()]).toEqual(['R-001', 'R-002'])
  })
})
