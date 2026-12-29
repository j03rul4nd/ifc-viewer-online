import * as WebIFC from 'web-ifc'
import { describe, expect, it } from 'vitest'
import { IFC_CLASS_NAMES, ifcClassNameFromUpper } from './ifc-class-names'

describe('the written list of class names', () => {
  it('is the one of web-ifc, none more and none less', () => {
    const lib = WebIFC as unknown as Record<string, unknown>, all = new Set<string>()
    for (const schema of ['IFC2X3', 'IFC4', 'IFC4X3']) for (const n of Object.keys(lib[schema] as object)) if (n.startsWith('Ifc') && typeof lib[n.toUpperCase()] === 'number') all.add(n)
    expect(all.size).toBeGreaterThan(1000)
    expect(IFC_CLASS_NAMES.trim().split(/\s+/).map((n) => `Ifc${n}`).sort()).toEqual([...all].sort())
  })
  it('gives the name back however it is written', () => {
    expect(ifcClassNameFromUpper('IFCAIRTERMINAL')).toBe('IfcAirTerminal')
    expect(ifcClassNameFromUpper('IfcWallStandardCase')).toBe('IfcWallStandardCase')
    expect(ifcClassNameFromUpper('IFCNOTHING')).toBeUndefined()
  })
})
