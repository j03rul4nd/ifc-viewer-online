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
