import { describe, expect, it } from 'vitest'
import { metresPerUnit } from './ifc-length-unit'

const of = (...l: string[]): number => metresPerUnit(new TextEncoder().encode(['ISO-10303-21;', 'DATA;', ...l, 'ENDSEC;'].join('\n')))
const METRE = '#10=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);', FOOT = ['#11=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);', '#12=IFCMEASUREWITHUNIT(IFCRATIOMEASURE(0.3048),#10);', "#13=IFCCONVERSIONBASEDUNIT(#11,.LENGTHUNIT.,'FOOT',#12);"]

describe('the length unit of a file', () => {
  it('is the one it is written in, not the first one that is there', () => {
    // As Revit writes it: the metre is the base of the foot.
    expect(of(METRE, ...FOOT, '#20=IFCUNITASSIGNMENT((#13,#15));')).toBeCloseTo(0.3048, 9)
    expect(of('#20= IFCUNITASSIGNMENT ((#15,#13));', METRE, ...FOOT)).toBeCloseTo(0.3048, 9)
    // In metres, with the foot written for something else.
    expect(of(...FOOT, METRE, '#20=IFCUNITASSIGNMENT((#10,#15));')).toBe(1)
  })
  it('millimetres, and one with a name nobody knows, by what it says that it measures', () => {
    expect(of('#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);', '#2=IFCUNITASSIGNMENT((#1));')).toBe(0.001)
    expect(of('#10=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);', '#12=IFCMEASUREWITHUNIT(IFCLENGTHMEASURE(835.905),#10);', "#13=IFCCONVERSIONBASEDUNIT(#11,.LENGTHUNIT.,'VARA',#12);", '#20=IFCUNITASSIGNMENT((#13));')).toBeCloseTo(0.835905, 9)
    expect(of("#13=IFCCONVERSIONBASEDUNIT(#11,.LENGTHUNIT.,'INCH',#99);", '#20=IFCUNITASSIGNMENT((#13));')).toBe(0.0254)
  })
  it('without a list of units, the first one; without any, metres', () => {
    expect(of('#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);')).toBe(0.001); expect(of('#1=IFCWALL();')).toBe(1); expect(metresPerUnit(new Uint8Array())).toBe(1)
  })
})
