// Storey names for the IDS report, read from a real sample with the Node build of web-ifc.
import { describe, it, expect } from 'vitest'
import { IfcAPI, IFCDOOR, IFCFURNISHINGELEMENT, IFCBUILDINGSTOREY, IFCOPENINGELEMENT } from 'web-ifc'
import { resolveStoreyNames } from './ids-gather'
import sample from '../../../public/Ifc2x3_Duplex_Architecture.ifc?raw'

describe('resolveStoreyNames', () => {
  it('finds the storey of contained, nested and opening elements, and nothing for unknown ids', async () => {
    const api = new IfcAPI()
    await api.Init()
    const id = api.OpenModel(new TextEncoder().encode(sample))
    const ids = (type: number): number[] => { const v = api.GetLineIDsWithType(id, type); return Array.from({ length: v.size() }, (_, i) => v.get(i)) }
    const doors = ids(IFCDOOR), openings = ids(IFCOPENINGELEMENT), storeys = ids(IFCBUILDINGSTOREY)
    const names = await resolveStoreyNames(api, id, [...doors, ...openings, ...ids(IFCFURNISHINGELEMENT), ...storeys, -1, 999_999_999])
    expect(doors.length).toBeGreaterThan(0)
    for (const d of doors) expect(['Level 1', 'Level 2', 'Roof', 'T/FDN']).toContain(names.get(d))
    for (const o of openings) expect(names.get(o)).toBeTruthy()
    for (const s of [...storeys, -1, 999_999_999]) expect(names.has(s)).toBe(false)
    api.CloseModel(id)
  }, 60_000)
})
