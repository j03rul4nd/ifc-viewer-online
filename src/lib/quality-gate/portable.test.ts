import { describe, expect, it } from 'vitest'
import { defaultPolicy } from './gate'
import { parsePolicyJson, policyToJson, sanitizeGateChecks } from './portable'
import { attachGate, hasStoredPolicy, loadPolicy, savePolicy, seedPolicy, type KvStore } from './policy-store'
import { sanitizeRequirements, REQUIREMENTS_LINK_VERSION, type RequirementsPayload } from '../requirements/requirements-link'
import { packageId } from '../delivery/package'

function mem(): KvStore {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

describe('portable gate policy', () => {
  it('round-trips through the policy file', () => {
    const p = { ...defaultPolicy('x'), name: 'House standard' }
    expect(parsePolicyJson(policyToJson(p))).toEqual({ nm: 'House standard', c: p.checks })
    expect(parsePolicyJson('{"format":"other"}')).toBeNull()
    expect(parsePolicyJson('not json')).toBeNull()
  })

  it('drops unknown kinds, bad severities and duplicate ids; clamps numbers', () => {
    const c = sanitizeGateChecks([
      { id: 'a', kind: 'min_score', min: 140, severity: 'blocking' },
      { id: 'a', kind: 'naming', severity: 'blocking' },
      { id: 'b', kind: 'evil', severity: 'blocking' },
      { id: 'c', kind: 'ids_pass', severity: 'fatal' },
      { id: 'd', kind: 'rule_max', ruleId: 'x; drop', max: 1, severity: 'review' },
      { id: 'e', kind: 'clash_max', max: 2.6, severity: 'observation' },
    ])
    expect(c).toEqual([
      { id: 'a', kind: 'min_score', min: 100, severity: 'blocking' },
      { id: 'e', kind: 'clash_max', max: 3, severity: 'observation' },
    ])
  })

  it('travels in the package without changing its id, and seeds the receiver once', async () => {
    const base: RequirementsPayload = { v: REQUIREMENTS_LINK_VERSION, t: 'Stage 2', s: 80 }
    const sender = mem()
    const id = await packageId(base)
    savePolicy(id, { ...loadPolicy(id, sender), name: 'House', checks: [{ id: 'clashes', kind: 'clash_max', max: 0, severity: 'blocking' }] }, sender)
    const withGate = attachGate(base, id, sender)
    const received = sanitizeRequirements(JSON.parse(JSON.stringify(withGate)))!
    expect(received.g?.c[0].kind).toBe('clash_max')
    expect(await packageId(received)).toBe(id)

    const receiver = mem()
    expect(seedPolicy(id, received.g!, receiver)).toBe(true)
    expect(loadPolicy(id, receiver).name).toBe('House')
    expect(seedPolicy(id, { c: defaultPolicy().checks }, receiver)).toBe(false)
    expect(hasStoredPolicy('other', receiver)).toBe(false)
    expect(attachGate(base, 'other', receiver)).toBe(base)
  })
})
