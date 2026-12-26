// Quantities (IfcElementQuantity) and classes that are neither elements nor places. The reader asked for an attribute that
// does not exist, so every quantity was told to be missing, in every file.
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { buildSnapshot } from '../compare/snapshot'
import { runIdsChecks } from './ids-engine'
import { gatherIdsElements } from './ids-gather'
import type { IdsDocument, IdsSpecification } from './ids-types'

const file = (prefix: string): string => `ISO-10303-21;
HEADER;FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');FILE_NAME('q.ifc','2026-12-26T00:00:00',(''),(''),'','','');FILE_SCHEMA(('IFC4'));ENDSEC;
DATA;
#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'Casa',$,$,$,$,(#6),#2);
#2=IFCUNITASSIGNMENT((#3,#4,#5));
#3=IFCSIUNIT(*,.LENGTHUNIT.,${prefix},.METRE.);
#4=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);
#5=IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.);
#6=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,#7,$);
#7=IFCAXIS2PLACEMENT3D(#8,$,$);
#8=IFCCARTESIANPOINT((0.,0.,0.));
#10=IFCDOOR('1hOSvn6df7F8_7GcBWlRGQ',$,'Puerta',$,$,$,$,$,$,$,$,$,$);
#11=IFCQUANTITYLENGTH('Width',$,$,800.,$);
#12=IFCQUANTITYAREA('Area',$,$,1.68,$);
#13=IFCELEMENTQUANTITY('2hOSvn6df7F8_7GcBWlRGQ',$,'Qto_DoorBaseQuantities',$,$,(#11,#12));
#14=IFCRELDEFINESBYPROPERTIES('3hOSvn6df7F8_7GcBWlRGQ',$,$,$,(#10),#13);
#20=IFCWALL('1hOSvn6df7F8_7GcBWlRGR',$,'Muro',$,$,$,$,$,$);
ENDSEC;
END-ISO-10303-21;`
let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() }, 30_000)

const entity = (name: string) => ({ kind: 'entity' as const, name: { simpleValue: name } })
const ask = (name: string, cls: string, requirements: IdsSpecification['requirements']): IdsSpecification => ({ name, cardinality: 'required', applicability: [entity(cls)], requirements }) as IdsSpecification
const width = (min: string): IdsSpecification => ask('Width', 'IFCDOOR', [{ cardinality: 'required', facet: { kind: 'property', propertySet: { simpleValue: 'Qto_DoorBaseQuantities' }, baseName: { simpleValue: 'Width' }, value: { restriction: { base: 'xs:double', minInclusive: min } } } }] as unknown as IdsSpecification['requirements'])
const run = async (specifications: IdsSpecification[], prefix = '.MILLI.') => {
  const id = api.OpenModel(new TextEncoder().encode(file(prefix))), doc = { title: 't', specifications } as IdsDocument
  try { return runIdsChecks(doc, await gatherIdsElements(api, id, doc)).specs.map((s) => s.status) } finally { api.CloseModel(id) }
}

describe('quantities in an IDS check', () => {
  it('are found, and are compared in metres whatever the unit of the file is', async () => {
    expect(await run([width('0.5')])).toEqual(['pass'])
    // 800 mm are not 0.9 m, and 800 m are.
    expect(await run([width('0.9')])).toEqual(['fail'])
    expect(await run([width('0.9')], '$')).toEqual(['pass'])
  })
  it('are left out of what is kept to compare versions: against an older reading they would all look changed', async () => {
    const id = api.OpenModel(new TextEncoder().encode(file('.MILLI.')))
    const snap = await buildSnapshot(api, id, { id: 'a', fileName: 'a.ifc', sourceBytes: 1, geometry: false }); api.CloseModel(id)
    expect(snap.elements.find((e) => e.ifcClass === 'IFCDOOR')!.psets).toEqual({})
  })
})
describe('a class asked for by its name', () => {
  const named = ask('Project', 'IFCPROJECT', [{ cardinality: 'required', facet: { kind: 'attribute', name: { simpleValue: 'Name' } } }] as unknown as IdsSpecification['requirements'])
  const all = { name: 'All', cardinality: 'optional', applicability: [{ kind: 'entity', name: { restriction: { base: 'xs:string', pattern: 'IFC.*' } } }], requirements: [] } as unknown as IdsSpecification
  it('is read also beside a specification that is about every element', async () => {
    expect(await run([named])).toEqual(['pass'])
    expect((await run([all, named]))[1]).toBe('pass')
  })
})
