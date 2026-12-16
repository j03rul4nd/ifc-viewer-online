import { describe, it, expect } from 'vitest'
import { decodeStepString, headerTextFromBuffer, headerToOriginInput, parseIfcHeader } from './ifc-header'
import { detectAuthoringTool } from './origin'

const REVIT = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]','ExchangeRequirement [Architecture]'),'2;1');
FILE_NAME('Proyecto Garc\\X2\\00ED\\X0\\a.ifc','2024-03-01T10:00:00',('Jo\\X\\EBl','It''s me'),('ACME, S.L.'),'The EXPRESS Data Manager Version 5.02.0100.07 : 28 Aug 2013','21.1.0.0 - Exporter 21.1.0.0 - Alternate UI 21.1.0.0','');
FILE_SCHEMA(('IFC2X3'));
ENDSEC;
DATA;
#1= IFCORGANIZATION($,'Autodesk Revit 2021 (ENU)',$,$,$);
#5= IFCAPPLICATION(#1,'2021','Autodesk Revit 2021 (ENU)','Revit');
#6= IFCAPPLICATION(#1,'9','Other','X');
ENDSEC;
END-ISO-10303-21;`

describe('parseIfcHeader', () => {
  const h = parseIfcHeader(REVIT)
  it('reads FILE_DESCRIPTION and FILE_SCHEMA', () => {
    expect(h.viewDefinition[0]).toBe('ViewDefinition [CoordinationView_V2.0]')
    expect(h.schema).toEqual(['IFC2X3'])
  })
  it('reads FILE_NAME fields with escapes decoded', () => {
    expect(h.fileName).toBe('Proyecto García.ifc')
    expect(h.author).toEqual(['Joël', "It's me"])
    expect(h.organization).toEqual(['ACME, S.L.'])
    expect(h.preprocessorVersion).toMatch(/EXPRESS Data Manager/)
    expect(h.originatingSystem).toBe('21.1.0.0 - Exporter 21.1.0.0 - Alternate UI 21.1.0.0')
    expect(h.authorization).toBeUndefined()
  })
  it('reads the first IFCAPPLICATION', () => {
    expect(h.application).toEqual({ version: '2021', fullName: 'Autodesk Revit 2021 (ENU)', identifier: 'Revit' })
  })
  it('feeds detectAuthoringTool', () => {
    const o = detectAuthoringTool(headerToOriginInput(h))
    expect(o).toMatchObject({ tool: 'revit', version: '2021', exporterVersion: '21.1.0.0', schema: 'IFC2X3' })
  })
  it('tolerates empty or garbage input', () => {
    const e = parseIfcHeader('not a step file')
    expect(e).toMatchObject({ author: [], schema: [], viewDefinition: [] })
    expect(e.application).toBeUndefined()
  })
  it('decodes \\X4\\ and \\S\\', () => {
    expect(decodeStepString('\\X4\\0001F600\\X0\\')).toBe('😀')
    expect(decodeStepString('\\S\\i')).toBe('é')
  })
  it('reads only the first 64 KB of a buffer', () => {
    const big = new Uint8Array(200 * 1024).fill(65)
    expect(headerTextFromBuffer(big.buffer).length).toBe(64 * 1024)
    expect(parseIfcHeader(headerTextFromBuffer(new TextEncoder().encode(REVIT).buffer)).schema).toEqual(['IFC2X3'])
  })
})
