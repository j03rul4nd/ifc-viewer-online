// What the properties panel is told about each kind of property, through the
// real converter: the edit is written with this type.
import { expect, it } from 'vitest'
import * as F from '@thatopen/fragments'
import path from 'path'
import { ITEM_DATA_CONFIG, parseItemData } from '../src/lib/ifc-item-data'
import { addImporterClasses } from '../src/lib/ifc-importer-classes'

const f=`ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('x'),'2;1');
FILE_NAME('a','2022-10-07T13:48:42',(),(),'b','c','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
#1=IFCPROJECT('0aaaaaaaaaaaaaaaaaaaaa',$,'P',$,$,$,$,$,#2);
#2=IFCUNITASSIGNMENT((#3));
#3=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W',$,$,$,$,$,$);
#11=IFCRELDEFINESBYPROPERTIES('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#12);
#12=IFCPROPERTYSET('3aaaaaaaaaaaaaaaaaaaaa',$,'PS',$,(#20,#21,#22,#23,#24,#25,#26,#27,#28,#29));
#20=IFCPROPERTYSINGLEVALUE('bool',$,IFCBOOLEAN(.T.),$);
#21=IFCPROPERTYSINGLEVALUE('logicalU',$,IFCLOGICAL(.U.),$);
#22=IFCPROPERTYSINGLEVALUE('int',$,IFCINTEGER(5),$);
#23=IFCPROPERTYSINGLEVALUE('real',$,IFCREAL(0.5),$);
#24=IFCPROPERTYSINGLEVALUE('null',$,$,$);
#25=IFCPROPERTYENUMERATEDVALUE('enum1',$,(IFCLABEL('NEW')),#30);
#26=IFCPROPERTYLISTVALUE('list2',$,(IFCINTEGER(1),IFCINTEGER(2)),$);
#27=IFCPROPERTYBOUNDEDVALUE('b',$,IFCREAL(1.),$,$,$);
#28=IFCPROPERTYSINGLEVALUE('logicalT',$,IFCLOGICAL(.T.),$);
#29=IFCPROPERTYSINGLEVALUE('boolF',$,IFCBOOLEAN(.F.),$);
#30=IFCPROPERTYENUMERATION('E',(IFCLABEL('NEW'),IFCLABEL('OLD')),$);
ENDSEC;
END-ISO-10303-21;
`
it('says the type of each property, and which ones the panel cannot edit', async () => {
  const importer = new F.IfcImporter()
  importer.wasm = { path: path.join(process.cwd(), 'node_modules/web-ifc') + path.sep, absolute: true }
  addImporterClasses(importer)
  const log = console.log
  console.log = () => { /* the importer narrates every class */ }
  try {
    const model = new F.SingleThreadedFragmentsModel('x', await importer.process({ bytes: new TextEncoder().encode(f) }))
    const [raw] = model.getItemsData([10], ITEM_DATA_CONFIG)
    const props = parseItemData(raw as Record<string, unknown>, {}).propertySets[0].properties
    const of = (name: string) => { const p = props.find((x) => x.name === name)!; return [p.value, p.type, p.readOnly] }
    expect(of('bool')).toEqual([true, 'IFCBOOLEAN', undefined])
    expect(of('boolF')).toEqual([false, 'IFCBOOLEAN', undefined])
    expect(of('logicalT')).toEqual([true, 'IFCLOGICAL', undefined])
    expect(of('logicalU')).toEqual([null, 'IFCLOGICAL', undefined])
    expect(of('int')).toEqual([5, 'IFCINTEGER', undefined])
    expect(of('real')).toEqual([0.5, 'IFCREAL', undefined])
    expect(of('null')).toEqual([null, undefined, undefined])
    for (const name of ['enum1', 'list2', 'b']) expect(props.find((x) => x.name === name)?.readOnly, name).toBe(true)
  } finally { console.log = log }
}, 60_000)
