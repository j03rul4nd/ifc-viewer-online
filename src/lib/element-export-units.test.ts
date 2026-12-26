import { describe, expect, it } from 'vitest'
import { exportElementToCsv, exportElementToJson } from './diffStore'
import type { IFCItemData } from './ifc-item-data'
import type { SelectedInfo } from '../types'

const selected = { id: 10, type: 'IFCWALL', name: 'W' } as unknown as SelectedInfo
const data = {
  name: 'W', propertySets: [], typeProperties: [], materials: [],
  quantitySets: [{ expressId: 1, name: 'Qto', quantities: [
    { expressId: 2, name: 'Length', value: 5000, quantityType: 'Length', unit: 'mm' },
    { expressId: 3, name: 'NetVolume', value: 2, quantityType: 'Volume' },
  ] }],
} as unknown as IFCItemData

describe('one element exported', () => {
  it('keeps the value of the file and names its unit; empty when none is declared', () => {
    const csv = exportElementToCsv(selected, data).split('\n')
    const cols = csv[0].split(',').length
    expect(cols).toBe(6)
    for (const row of csv) expect(row.split(',')).toHaveLength(cols)
    expect(csv.find((l) => l.includes('Length'))).toMatch(/5000.*mm/)
    const q = JSON.parse(exportElementToJson(selected, data)).quantitySets[0].quantities
    expect(q[0]).toEqual({ name: 'Length', value: 5000, type: 'Length', unit: 'mm' })
    expect(q[1]).not.toHaveProperty('unit')
  })
})
