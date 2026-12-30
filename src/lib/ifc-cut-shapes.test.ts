// Two walls with one shape in the file, and a hole in one of them: each keeps its own.
import { IfcAPI } from 'web-ifc'
import { beforeAll, describe, expect, it } from 'vitest'
import { fingerprintGeometry } from './compare/snapshot'
import { cutElements } from './ifc-cut-shapes'
import { readFile } from './workspace/round-clash/read'

const FILE = (first: 'cut' | 'whole'): string => `ISO-10303-21;
HEADER;FILE_DESCRIPTION((''),'2;1');FILE_NAME('two.ifc','2026-01-01T00:00:00',(''),(''),'','','');FILE_SCHEMA(('IFC4'));ENDSEC;
DATA;
#1=IFCPROJECT('0000000000000000000001',$,'P',$,$,$,$,(#5),#2);
#2=IFCUNITASSIGNMENT((#3));
#3=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#4=IFCCARTESIANPOINT((0.,0.,0.));
#5=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#6,$);
#6=IFCAXIS2PLACEMENT3D(#4,$,$);
#7=IFCLOCALPLACEMENT($,#6);
#8=IFCCARTESIANPOINT((0.,10.,0.));
#9=IFCAXIS2PLACEMENT3D(#8,$,$);
#10=IFCLOCALPLACEMENT($,#9);
#11=IFCCARTESIANPOINT((0.,0.));
#12=IFCAXIS2PLACEMENT2D(#11,$);
#13=IFCRECTANGLEPROFILEDEF(.AREA.,$,#12,4.,0.2);
#14=IFCDIRECTION((0.,0.,1.));
#15=IFCEXTRUDEDAREASOLID(#13,#6,#14,3.);
#16=IFCSHAPEREPRESENTATION(#5,'Body','SweptSolid',(#15));
#17=IFCPRODUCTDEFINITIONSHAPE($,$,(#16));
#18=IFCRECTANGLEPROFILEDEF(.AREA.,$,#12,1.,1.);
#19=IFCEXTRUDEDAREASOLID(#18,#6,#14,2.);
#20=IFCSHAPEREPRESENTATION(#5,'Body','SweptSolid',(#19));
#21=IFCPRODUCTDEFINITIONSHAPE($,$,(#20));
#30=IFCWALL('0000000000000000000030',$,'${first}',$,$,#7,#17,$,$);
#31=IFCWALL('0000000000000000000031',$,'${first === 'cut' ? 'whole' : 'cut'}',$,$,#10,#17,$,$);
#32=IFCOPENINGELEMENT('0000000000000000000032',$,'Hole',$,$,${first === 'cut' ? '#7' : '#10'},#21,$,$);
#33=IFCRELVOIDSELEMENT('0000000000000000000033',$,$,$,${first === 'cut' ? '#30' : '#31'},#32);
ENDSEC;
END-ISO-10303-21;`

const api = new IfcAPI()
beforeAll(async () => { await api.Init() })

describe('walls that share one shape', () => {
  it.each(['cut', 'whole'] as const)('the one with a hole does not give it to the other (first in the file: %s)', (first) => {
    const m = api.OpenModel(new TextEncoder().encode(FILE(first)))
    try {
      const cut = first === 'cut' ? 30 : 31, whole = 61 - cut
      expect([...cutElements(api, m)]).toEqual([cut])
      const v = fingerprintGeometry(api, m, undefined, true)
      expect(v.get(whole)!.v).toBeCloseTo(4 * 0.2 * 3, 3); expect(v.get(cut)!.v).toBeCloseTo(4 * 0.2 * 3 - 1 * 0.2 * 2, 3)
      const f = readFile(api, m, 1), n = f.elements.map((_, i) => f.offsets[i + 1] - f.offsets[i])
      expect(n).toHaveLength(2)
      const at = (id: number): number => n[f.elements.findIndex((e) => e.g === `00000000000000000000${id}`)]
      expect(at(whole)).toBe(12 * 9); expect(at(cut)).toBeGreaterThan(12 * 9)
    } finally { api.CloseModel(m) }
  })
})
