import { describe, it, expect } from 'vitest'
import { ifcClassNameFromUpper } from './ifc-type-names'

describe('ifcClassNameFromUpper', () => {
  it('recovers schema casing, IFC4x3 classes included', () => {
    expect(ifcClassNameFromUpper('IFCDISTRIBUTIONCHAMBERELEMENT')).toBe('IfcDistributionChamberElement')
    expect(ifcClassNameFromUpper('IFCEARTHWORKSFILL')).toBe('IfcEarthworksFill')
    expect(ifcClassNameFromUpper('IFCROADPART')).toBe('IfcRoadPart')
    expect(ifcClassNameFromUpper('IFCNOTATHING')).toBeUndefined()
  })
})
