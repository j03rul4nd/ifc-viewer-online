import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { defaultUnresolvedAxes } from './ifc-placement-axes'

const enc = (s: string): Uint8Array => new TextEncoder().encode(s)
const dec = (b: Uint8Array): string => new TextDecoder().decode(b)
const run = (s: string): { out: string; n: number } => {
  const b = enc(s)
  const n = defaultUnresolvedAxes(b)
  return { out: dec(b), n }
}

describe('defaultUnresolvedAxes', () => {
  it('writes $ over an axis or reference direction that no entity defines, same length', () => {
    const s = '#1= IFCCARTESIANPOINT((0.,0.,1.));\n#2= IFCDIRECTION((1.,0.,0.));\n#3= IFCAXIS2PLACEMENT3D(#1,#19,#2);\n#4= IFCAXIS2PLACEMENT3D( #1 , #2 , #2325190 );\n'
    const { out, n } = run(s)
    expect(n).toBe(2)
    expect(out).toBe(s.replace('#19', '$  ').replace('#2325190', '$       '))
  })

  it('leaves a file alone when every direction exists, whatever the order or spacing', () => {
    const s = '#3=IFCAXIS2PLACEMENT3D(#1,#19,#2325190);\n#4=IFCAXIS2PLACEMENT3D(#1,$,$);\n#1=IFCCARTESIANPOINT((0.,0.,0.));\n#19 = IFCDIRECTION((0.,0.,1.));\n#2325190\n=\nIFCDIRECTION((1.,0.,0.));\n'
    expect(run(s)).toEqual({ out: s, n: 0 })
  })

  it('does not touch a missing location, other entities or text that looks like one', () => {
    const s = "#3=IFCAXIS2PLACEMENT3D(#77,$,$);\n#4=IFCLOCALPLACEMENT(#78,#3);\n#5=IFCAXIS2PLACEMENT2D(#77,#79);\n#6=IFCWALL('a',$,'IFCAXIS2PLACEMENT3D(#1,#80,#81)',$,$,$,$,$);\n"
    expect(run(s)).toEqual({ out: s, n: 0 })
  })

  it('survives a file cut in the middle of a placement', () => {
    for (const s of ['#3=IFCAXIS2PLACEMENT3D(', '#3=IFCAXIS2PLACEMENT3D(#1,#', '#3=IFCAXIS2PL', '#', '']) {
      expect(run(s)).toEqual({ out: s, n: 0 })
    }
  })
})

// ── The placements web-ifc gives ──────────────────────────────────────────────
// Written for this test: a site turned 5° at +165.8 m whose Axis is `axis`, and
// three boxes one metre apart. The shape of the defect is that of the hospital
// exports that showed it.

const model = (axis: string): string => {
  const box = (i: number): string => {
    const k = 100 + i * 10
    return [
      `#${k}=IFCCARTESIANPOINT((${i}000.,2000.,0.));`,
      `#${k + 1}=IFCAXIS2PLACEMENT3D(#${k},#22,#12);`,
      `#${k + 2}=IFCLOCALPLACEMENT(#33,#${k + 1});`,
      `#${k + 3}=IFCMAPPEDITEM(#64,#65);`,
      `#${k + 4}=IFCSHAPEREPRESENTATION(#40,'Body','MappedRepresentation',(#${k + 3}));`,
      `#${k + 5}=IFCPRODUCTDEFINITIONSHAPE($,$,(#${k + 4}));`,
      `#${k + 6}=IFCBUILDINGELEMENTPROXY('0000000000000000000${k}',$,'Box ${i}',$,$,#${k + 2},#${k + 5},$,$);`,
    ].join('\n')
  }
  return `ISO-10303-21;
HEADER;
FILE_DESCRIPTION((''),'2;1');
FILE_NAME('axes.ifc','2026-12-23T00:00:00',(''),(''),'','','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
#6=IFCCARTESIANPOINT((0.,0.,0.));
#12=IFCDIRECTION((1.,0.,0.));
#20=IFCDIRECTION((0.,0.,1.));
#22=IFCDIRECTION((0.,0.,-1.));
#32=IFCAXIS2PLACEMENT3D(#6,$,$);
#33=IFCLOCALPLACEMENT(#900,#32);
#40=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#32,$);
#43=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);
#44=IFCUNITASSIGNMENT((#43));
#45=IFCPROJECT('0000000000000000000001',$,'Axes',$,$,$,$,(#40),#44);
#60=IFCRECTANGLEPROFILEDEF(.AREA.,$,$,500.,500.);
#61=IFCEXTRUDEDAREASOLID(#60,#32,#20,500.);
#62=IFCSHAPEREPRESENTATION(#40,'Body','SweptSolid',(#61));
#64=IFCREPRESENTATIONMAP(#32,#62);
#65=IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,#6,1.,$);
${[1, 2, 3].map(box).join('\n')}
#897=IFCCARTESIANPOINT((0.,0.,165800.));
#898=IFCDIRECTION((0.996194698091745,-0.0871557427476695,0.));
#899=IFCAXIS2PLACEMENT3D(#897,${axis},#898);
#900=IFCLOCALPLACEMENT($,#899);
ENDSEC;
END-ISO-10303-21;
`
}

describe('placements read by web-ifc', () => {
  let api: IfcAPI
  beforeAll(async () => { api = new IfcAPI(); await api.Init() })

  const streamed = (bytes: Uint8Array): Record<number, number[]> => {
    const id = api.OpenModel(bytes)
    const out: Record<number, number[]> = {}
    api.StreamAllMeshes(id, (mesh) => {
      out[mesh.expressID] = Array.from(mesh.geometries.get(0).flatTransformation, (v) => Math.round(v * 1e6) / 1e6 + 0)
    })
    api.CloseModel(id)
    return out
  }

  it('puts every streamed element where the file with a written axis has it', () => {
    const bytes = enc(model('#19'))
    expect(defaultUnresolvedAxes(bytes)).toBe(1)
    const got = streamed(bytes)
    expect(Object.keys(got)).toHaveLength(3)
    expect(got).toEqual(streamed(enc(model('#20'))))
    // 165.8 m, less half a box: web-ifc measures from the middle of the shape.
    for (const m of Object.values(got)) expect(m[13]).toBeCloseTo(165.55, 3)
  })
})
