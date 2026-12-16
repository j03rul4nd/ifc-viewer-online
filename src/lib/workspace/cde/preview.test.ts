import { describe, it, expect } from 'vitest'
import { csvRows, ifcFacts, openWith } from './preview'

describe('cde preview parsers', () => {
  it('reads CSV with quotes, CRLF and ; separators', () => {
    expect(csvRows('a,b\r\n"x, y","say ""hi"""\n3,4', 2)).toEqual([['a', 'b'], ['x, y', 'say "hi"']])
    expect(csvRows('a;b;c\n1;2;3')).toEqual([['a', 'b', 'c'], ['1', '2', '3']])
    expect(csvRows('a\tb\n1\t2')[1]).toEqual(['1', '2'])
  })

  it('reads IFC facts from the header and entities', () => {
    const ifc = [
      "ISO-10303-21;", "HEADER;",
      "FILE_NAME('m.ifc','2026-01-01',(''),(''),'Revit 2025','Exporter','');",
      "FILE_SCHEMA(('IFC4'));", "ENDSEC;", "DATA;",
      "#1=IFCPROJECT('0abc',#2,'Hospital d''Alzira',$,$,$,$,$,$);",
      "#10=IFCWALL('a',#2,$,$,$,$,$,$,$);", "#11=IFCWALLSTANDARDCASE('b',#2,$,$,$,$,$,$,$);",
      "#12=IFCDOOR('c',#2,$,$,$,$,$,$,$,$,$,$,$);", "#13=IFCCARTESIANPOINT((0.,0.,0.));",
      "ENDSEC;",
    ].join('\n')
    const f = ifcFacts(ifc)
    expect(f).toMatchObject({ schema: 'IFC4', project: "Hospital d'Alzira", app: 'Revit 2025', entities: 5 })
    expect(f.counts).toEqual([['Walls', 2], ['Doors', 1]])
  })

  it('picks the viewer for each type', () => {
    expect(openWith({ type: 'ifc', name: 'a.ifc' })).toBe('ifc')
    expect(openWith({ type: 'ifc', name: 'a.ifczip' })).toBe('download')
    expect(openWith({ type: 'archive', name: 'a.zip' })).toBe('zip')
    expect(openWith({ type: 'sheet', name: 'a.xlsx' })).toBe('sheet')
    expect(openWith({ type: 'doc', name: 'a.docx' })).toBe('download')
  })
})
