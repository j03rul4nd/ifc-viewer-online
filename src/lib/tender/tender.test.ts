import { describe, expect, it } from 'vitest'
import type { IdsElement } from '../ids/ids-types'
import { parseIds } from '../ids/ids-parser'
import { runIdsChecks } from '../ids/ids-engine'
import { evaluateGate, GATE_POLICY_KIND, type GatePolicy } from '../quality-gate/gate'
import { sanitizeRequirements } from '../requirements/requirements-link'
import type { NamingRule } from '../requirements/iso-naming'
import type { SubmissionReport } from '../delivery/submission'
import {
  applyEvidence, compileRegister, deriveStatus, newRegister, nextRecordId, parseRegisterJson, recordIdFromSpecName,
  registerToJson, registerTotals, setOverride, signOff,
  type RequirementRecord, type RequirementRegister,
} from './index'

const T0 = '2026-12-10T10:00:00.000Z', T1 = '2026-12-11T10:00:00.000Z', T2 = '2026-12-12T10:00:00.000Z'
const SHA = (c: string) => c.repeat(64)

function rec(id: string, method: RequirementRecord['method'], extra: Partial<RequirementRecord> = {}): RequirementRecord {
  return { id, text: `Requirement ${id}`, category: 'model_data', method, status: 'open', evidence: [], origin: 'manual', ...extra }
}

function door(id: number, fire?: string): IdsElement {
  return {
    expressId: id, ifcClass: 'IFCDOOR', name: `Door ${id}`, globalId: `G${id}`, attributes: { Name: `Door ${id}` },
    psets: fire === undefined ? {} : { Pset_DoorCommon: { FireRating: fire } },
  } as IdsElement
}

const NAMING: NamingRule = { f: [], sep: '-' } as unknown as NamingRule

function register(): RequirementRegister {
  const reg = newRegister('Hospital Norte EIR rev C', new Date(T0))
  reg.sources.push({ id: 'eir', name: 'EIR_revC.pdf' })
  reg.records.push(
    rec('R-001', { kind: 'ids', rule: { id: 'x', type: 'requiredProperty', entity: 'IfcDoor', pset: 'Pset_DoorCommon', property: 'FireRating', severity: 'error' } },
      { ref: '4.3.2', source: { doc: 'eir', page: 12, quote: 'All doors shall carry a fire rating.' } }),
    rec('R-002', { kind: 'naming' }, { category: 'naming' }),
    rec('R-003', { kind: 'gate', check: { id: 'ignored', kind: 'min_score', min: 75, severity: 'blocking' } }, { category: 'quality' }),
    rec('R-004', { kind: 'gate', check: { id: 'x', kind: 'clash_max', max: 0, severity: 'observation' } }, { category: 'coordination' }),
    rec('R-005', { kind: 'manual' }, { category: 'delivery', text: 'Model handed over with a BEP' }),
    rec('R-006', { kind: 'ids', rule: { id: 'y', type: 'entityExists', entity: 'IfcSpace', severity: 'error' } }, { origin: 'proposed' }),
  )
  return reg
}

describe('tender register (TC-1)', () => {
  it('numbers records and round-trips the file', () => {
    const reg = register()
    expect(nextRecordId(reg)).toBe('R-007')
    const back = parseRegisterJson(registerToJson(reg))!
    expect(back.dropped).toEqual([])
    expect(back.register.records.map((r) => r.id)).toEqual(reg.records.map((r) => r.id))
    expect(back.register.records[0].source).toEqual({ doc: 'eir', page: 12, quote: 'All doors shall carry a fire rating.' })
  })

  it('drops bad records from an untrusted file and says why', () => {
    const raw = JSON.parse(registerToJson(register()))
    raw.records.push(
      { id: 'R-001', text: 'dup', method: { kind: 'manual' } },
      { id: 'bad id!', text: 'x', method: { kind: 'manual' } },
      { id: 'R-100', text: 'x', method: { kind: 'shell', cmd: 'rm' } },
      { id: 'R-101', text: '', method: { kind: 'manual' } },
      { id: 'R-102', text: 'x', method: { kind: 'manual' }, status: 'met', override: { status: 'met', reason: 'trust me', at: T0 } },
    )
    const out = parseRegisterJson(JSON.stringify(raw))!
    expect(out.dropped.map((d) => d.reason)).toEqual(['id', 'id', 'method', 'text'])
    // A stored "met" is never trusted: status is derived, and only waive / n.a. overrides survive.
    const r102 = out.register.records.find((r) => r.id === 'R-102')!
    expect(r102.override).toBeUndefined()
    expect(r102.status).toBe('open')
    expect(parseRegisterJson('{"format":"other"}')).toBeNull()
  })
})

describe('status rules', () => {
  it('only waive or not applicable, always with a reason', () => {
    const r = rec('R-1', { kind: 'naming' })
    expect(setOverride(r, { status: 'met' as never, reason: 'x' })).toBe('not_allowed')
    expect(setOverride(r, { status: 'waived', reason: '  ' })).toBe('reason_required')
    const w = setOverride(r, { status: 'waived', reason: 'Client agreed in meeting 12', at: T0 }) as RequirementRecord
    expect(w.status).toBe('waived')
    expect((setOverride(w, null) as RequirementRecord).status).toBe('open')
  })

  it('sign-off only for manual / document records', () => {
    expect(signOff(rec('R-1', { kind: 'naming' }), { passed: true, by: 'Ana' })).toBe('not_allowed')
    const s = signOff(rec('R-2', { kind: 'document' }), { passed: true, by: 'Ana', at: T0 }) as RequirementRecord
    expect(s.status).toBe('met')
    const s2 = signOff(s, { passed: false, by: 'Luis', at: T1 }) as RequirementRecord
    expect(s2.status).toBe('not_met')
  })

  it('a newer revision of a model supersedes the older evidence; any model failing is not met', () => {
    const r = rec('R-1', { kind: 'naming' }, {
      evidence: [
        { at: T0, kind: 'naming', modelKey: 'A', fileSha256: SHA('a'), passed: false },
        { at: T1, kind: 'naming', modelKey: 'A', fileSha256: SHA('b'), passed: true },
        { at: T1, kind: 'naming', modelKey: 'S', fileSha256: SHA('c'), passed: true },
      ],
    })
    expect(deriveStatus(r)).toBe('met')
    r.evidence.push({ at: T2, kind: 'naming', modelKey: 'S', fileSha256: SHA('d'), passed: false })
    expect(deriveStatus(r)).toBe('not_met')
    r.evidence.push({ at: T2, kind: 'naming', modelKey: 'M', fileSha256: SHA('e'), passed: null })
    r.evidence.splice(3, 1)
    expect(deriveStatus(r)).toBe('in_progress')
  })
})

describe('compile → check → evidence, with the real engines', () => {
  it('compiles verifiable records into one package the link accepts', () => {
    const { payload, compiled, skipped } = compileRegister(register(), { naming: NAMING, issuer: 'Constructora' })
    expect([...compiled]).toEqual([['R-001', 'ids'], ['R-002', 'naming'], ['R-003', 'gate'], ['R-004', 'gate']])
    expect(skipped).toEqual([{ id: 'R-005', reason: 'not_compiled' }, { id: 'R-006', reason: 'proposed' }])
    expect(payload!.s).toBe(75)
    expect(payload!.g!.c.map((c) => c.id)).toEqual(['R-003', 'R-004'])
    expect(sanitizeRequirements(JSON.parse(JSON.stringify(payload)))).not.toBeNull()
    const doc = parseIds(payload!.x!)
    expect(doc.specifications.map((s) => recordIdFromSpecName(s.name))).toEqual(['R-001'])
  })

  it('skips naming without a rule and waived records', () => {
    const reg = register()
    reg.records[0] = setOverride(reg.records[0], { status: 'not_applicable', reason: 'No doors in this package', at: T0 }) as RequirementRecord
    const { compiled, skipped } = compileRegister(reg)
    expect(compiled.has('R-001')).toBe(false)
    expect(skipped).toContainEqual({ id: 'R-001', reason: 'overridden' })
    expect(skipped).toContainEqual({ id: 'R-002', reason: 'no_naming_rule' })
  })

  it('a gate-only package still opens on the supplier side', () => {
    const reg = newRegister('Clashes only')
    reg.records.push(rec('R-001', { kind: 'gate', check: { id: 'c', kind: 'clash_max', max: 0, severity: 'blocking' } }))
    const { payload } = compileRegister(reg)
    expect(sanitizeRequirements(JSON.parse(JSON.stringify(payload)))?.g?.c[0].id).toBe('R-001')
  })

  it('maps results back to records by id and moves statuses from open', async () => {
    let reg = register()
    const { payload, compiled } = compileRegister(reg, { naming: NAMING })
    const ids = runIdsChecks(parseIds(payload!.x!), [door(1, 'EI60'), door(2)])
    const report = { file: { name: 'BCN-A.ifc', sha256: SHA('a') }, naming: { state: 'pass', stem: 'BCN-A', status: null, revision: null, issues: [] }, score: { state: 'pass', value: 90, min: 75 }, fixes: [] } as unknown as SubmissionReport
    const policy: GatePolicy = { kind: GATE_POLICY_KIND, id: 'p', version: 1, name: payload!.g!.nm!, checks: payload!.g!.c }
    const gate = await evaluateGate(policy, { report, clashes: { open: 2 } }, [], T1)

    reg = applyEvidence(reg, { at: T1, fileName: 'BCN-A.ifc', fileSha256: SHA('a'), modelKey: 'BCN-A', report, ids, gate }, compiled)
    const by = new Map(reg.records.map((r) => [r.id, r]))
    expect(by.get('R-001')).toMatchObject({ status: 'not_met', evidence: [{ passed: false, detail: '1/2', fileSha256: SHA('a') }] })
    expect(by.get('R-002')!.status).toBe('met')
    expect(by.get('R-003')!.status).toBe('met')
    expect(by.get('R-004')).toMatchObject({ status: 'not_met', evidence: [{ gateFingerprint: gate.fingerprint }] })
    expect(by.get('R-005')!.status).toBe('open')
    expect(by.get('R-006')!.evidence).toEqual([])

    // Same bytes checked again replace their entry; the fixed revision supersedes it.
    reg = applyEvidence(reg, { at: T1, fileName: 'BCN-A.ifc', fileSha256: SHA('a'), modelKey: 'BCN-A', report, ids, gate }, compiled)
    expect(reg.records[0].evidence).toHaveLength(1)
    const fixed = runIdsChecks(parseIds(payload!.x!), [door(1, 'EI60'), door(2, 'EI30')])
    reg = applyEvidence(reg, { at: T2, fileName: 'BCN-A-P02.ifc', fileSha256: SHA('b'), modelKey: 'BCN-A', report, ids: fixed, gate }, compiled)
    expect(reg.records[0]).toMatchObject({ status: 'met' })
    expect(reg.records[0].evidence).toHaveLength(2)

    const totals = registerTotals(reg)
    expect(totals).toMatchObject({ total: 5, proposed: 1 })
    expect(totals.byStatus).toMatchObject({ met: 3, not_met: 1, open: 1 })
  })
})
