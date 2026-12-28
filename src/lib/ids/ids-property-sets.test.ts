// A relation may give several property sets at once (IfcPropertySetDefinitionSet),
// spelt in two ways. An IDS check that misses them fails a model that complies.
import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { parseIds } from './ids-parser'
import { gatherIdsElements } from './ids-gather'

const idsFiles = import.meta.glob('./ids-fixtures/property/pass-a_property_set_to_true_will_pass_a_name_check.ids', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const api = new IfcAPI()
beforeAll(async () => { await api.Init() })

const model = (definition: string) => ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
  "#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W',$,$,$,$,$,$);",
  "#30=IFCPROPERTYSINGLEVALUE('Foo',$,IFCLABEL('x'),$);", "#31=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Foo_Bar',$,(#30));",
  "#32=IFCPROPERTYSINGLEVALUE('B',$,IFCLABEL('y'),$);", "#33=IFCPROPERTYSET('2bbbbbbbbbbbbbbbbbbbbb',$,'Other',$,(#32));",
  `#36=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),${definition});`, 'ENDSEC;', 'END-ISO-10303-21;'].join('\n')

describe('property sets the IDS check sees on an element', () => {
  it.each([
    ['one', '#31', ['Foo_Bar']],
    ['a typed set', 'IFCPROPERTYSETDEFINITIONSET((#31,#33))', ['Foo_Bar', 'Other']],
    ['a bare set', '(#31,#33)', ['Foo_Bar', 'Other']],
  ])('%s', async (_, definition, names) => {
    const id = api.OpenModel(new TextEncoder().encode(model(definition)))
    try {
      const doc = parseIds(Object.values(idsFiles)[0])
      const elements = await gatherIdsElements(api, id, doc)
      const wall = JSON.stringify(elements)
      for (const name of ['Foo_Bar', 'Other']) expect(wall.includes(`"${name}"`), name).toBe(names.includes(name))
    } finally { api.CloseModel(id) }
  })
})
