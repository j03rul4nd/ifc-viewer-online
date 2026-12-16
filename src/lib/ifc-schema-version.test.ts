import { describe, it, expect } from 'vitest'
import { normalizeIfcSchema, isIfc4x3 } from './ifc-schema-version'

describe('normalizeIfcSchema', () => {
  it.each([
    ['IFC4X3_ADD2', 'IFC4X3'],
    ['ifc4x3_add2', 'IFC4X3'],
    ['IFC4X3_TC1', 'IFC4X3'],
    ['IFC4_ADD2_TC1', 'IFC4'],
    ['IFC2X3_TC1', 'IFC2X3'],
    [' IFC4 ', 'IFC4'],
    ['IFC4X3', 'IFC4X3'],
  ])('%s → %s', (raw, want) => expect(normalizeIfcSchema(raw)).toBe(want))
})

describe('isIfc4x3', () => {
  it('recognises IFC 4.3 Add 2 (issue #697)', () => expect(isIfc4x3('IFC4X3_ADD2')).toBe(true))
  it('rejects IFC4 and IFC2X3', () => {
    expect(isIfc4x3('IFC4')).toBe(false)
    expect(isIfc4x3('IFC2X3')).toBe(false)
    expect(isIfc4x3(null)).toBe(false)
  })
})
