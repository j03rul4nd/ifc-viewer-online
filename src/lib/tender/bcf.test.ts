import { describe, expect, it } from 'vitest'
import { exportBcfZip } from '../bcf'
import { registerBcfTopics } from './bcf'
import { applyEvidence } from './evidence'
import { newRegister, sanitizeRegister } from './register'
import type { IdsResult } from '../ids/ids-types'

const S = { author: 'Delivery control', clause: 'Clause', page: 'p.', failedOn: 'Failed on' }
const G1 = '2O2Fr$t4X7Zf8NOew3FLOH', G2 = '1hOSvn6df7F8_7GcBWlRqU'

function reg() {
  const r = newRegister('EIR')
  r.sources.push({ id: 'd1', name: 'EIR.pdf' })
  r.records.push(
    { id: 'R-001', ref: '4.3.2', text: 'Doors carry FireRating', category: 'model_data', owner: 'MEP Ltd', due: '2027-03-01',
      method: { kind: 'ids', rule: { id: 'R-001', type: 'requiredProperty', entity: 'IfcDoor', property: 'FireRating', severity: 'error' } },
      status: 'open', evidence: [], origin: 'manual', source: { doc: 'd1', page: 12 } },
    { id: 'R-002', text: 'BEP signed', category: 'document', method: { kind: 'manual' }, status: 'met', origin: 'manual',
      evidence: [{ at: '2026-12-10T00:00:00Z', kind: 'signoff', passed: true, by: 'Ana' }] },
  )
  return r
}

const ids = {
  specs: [{ name: '[R-001] Doors carry FireRating', status: 'fail', applicableCount: 3, passedCount: 1, failedCount: 2, unsupported: [],
    failures: [{ expressId: 1, ifcClass: 'IfcDoor', name: 'D1', globalId: G1, reasons: [] }, { expressId: 2, ifcClass: 'IfcDoor', name: 'D2', globalId: G2, reasons: [] }] }],
} as unknown as IdsResult

describe('BCF for unmet requirements', () => {
  it('one topic per not-met requirement, selecting the failing elements', async () => {
    const after = applyEvidence(reg(), { at: '2026-12-10T10:00:00Z', fileName: 'ARC.ifc', fileSha256: 'a'.repeat(64), ids }, new Map([['R-001', 'ids' as const]]))
    // The GUIDs survive a save / reload.
    const reloaded = sanitizeRegister(JSON.parse(JSON.stringify(after)))!.register
    const topics = registerBcfTopics(reloaded, S, new Date('2026-12-10'))
    expect(topics).toHaveLength(1)
    expect(topics[0]).toMatchObject({ title: '[R-001] Doors carry FireRating', assignedTo: 'MEP Ltd', dueDate: '2027-03-01', labels: ['Requirement', 'R-001', '4.3.2'] })
    expect(topics[0].description).toContain('Clause 4.3.2 · EIR.pdf, p. 12')
    expect(topics[0].description).toContain('Failed on: ARC.ifc (1/3)')
    expect(topics[0].viewpoints[0].componentGuids).toEqual([G1, G2])
    const { unzipSync, strFromU8 } = await import('fflate')
    const files = unzipSync(exportBcfZip(topics))
    const vp = Object.entries(files).find(([n]) => n.endsWith('.bcfv'))
    expect(vp && strFromU8(vp[1])).toContain(`<Component IfcGuid="${G2}" />`)
  })

  it('nothing when everything is met or open', () => {
    expect(registerBcfTopics(reg(), S)).toEqual([])
  })
})
