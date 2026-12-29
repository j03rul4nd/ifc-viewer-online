// Small copies of how real public clients draw their tables: the rows are made
// up, the shape is the one of the published workbooks.
import { describe, expect, it } from 'vitest'
import { classesIn, readBook, readTable } from './read-table'

const short = (t: ReturnType<typeof readTable>): string[] => t.rules.map((r) => `${r.entity}${r.predefinedType ? `.${r.predefinedType}` : ''} ${r.pset ? `${r.pset}.` : ''}${r.property ?? `@${r.attribute}`}`)

describe('one row per property', () => {
  const rows = [
    ['Tekniset määritykset'], [],
    ['Luokka', 'Kommentti', 'Entity', 'PredefinedType', 'Attribute', 'pset', 'property', 'Sallitut arvot'],
    ['Kohde', '', 'IfcBuilding', '', '', 'FI_Kohde', 'TietomallinLaji', 'Yksi arvo koodistosta sisältää välilyönnin.'],
    ['Tila', '', 'IfcSpace', 'GFA', '', 'FI_Tila', 'Tyyppi', 'BRUTTOALA; KERROSALA'],
    ['Tila', '', 'IfcSpace', '', 'LongName', '', ''],
    ['Ovi', '', 'IfcDoor\nIfcWindow', '', '', 'Pset_Common', 'IsExternal', ''],
    ['Huomautus', '', '', '', '', 'kuvaus esittämistavasta', 'Entity', ''],
  ]
  const t = readTable('liite1', rows)
  it('finds element, type, set, property and attribute in any language', () => {
    expect(short(t)).toEqual(['IfcBuilding FI_Kohde.TietomallinLaji', 'IfcSpace.GFA FI_Tila.Tyyppi', 'IfcSpace @LongName', 'IfcDoor Pset_Common.IsExternal', 'IfcWindow Pset_Common.IsExternal'])
  })
  it('takes a list of values, never a sentence for one', () => {
    expect(t.rules[1].values).toEqual(['BRUTTOALA', 'KERROSALA'])
    expect(t.rules[0].values).toBeUndefined()
  })
  it('says the sheet and the row, counted as in Excel', () => expect(t.rules[0].from).toEqual({ sheet: 'liite1', row: 4 }))
})

it('of several columns about properties, the one that names them', () => {
  const t = readTable('m', [
    ['S/N', 'Identified parameters', 'IFC4 Entities', 'IFC Sub Types', 'Property Set', 'Property Name', 'Property Type', 'Property Unit'],
    ['1', 'Amendment status', 'IfcSpace', '*ACCESSIBLEROUTE', 'SGPset_Space', 'AmendmentStatus', 'Label', 'N.A'],
    ['2', 'Barrier free', 'IfcSpace', '*ACCESSIBLEROUTE', 'SGPset_Space', 'BarrierFree', 'Boolean', 'N.A'],
    ['3', 'Width', 'IfcDoor', '', 'SGPset_Door', 'ClearWidth', 'Length', 'mm'],
  ])
  expect(short(t)).toEqual(['IfcSpace.ACCESSIBLEROUTE SGPset_Space.AmendmentStatus', 'IfcSpace.ACCESSIBLEROUTE SGPset_Space.BarrierFree', 'IfcDoor SGPset_Door.ClearWidth'])
})

describe('one sheet per object with a column per phase', () => {
  const sheet = (cls: string, set: string): string[][] => [
    ['Objeto', '', 'Tubería'], ['Entidad', '', cls],
    ['', '', '', 'Anteproyecto', 'Proyecto básico', 'Fin de obra'],
    ['Usos BIM', '', '', 'Visualización', 'Visualización', 'Visualización'],
    ['', 'IFC class', '', cls, cls, cls],
    ['', 'Atributos'], ['', 'Name', '', 'X', 'X', 'X'], ['', 'Description', '', 'X', '', 'X'],
    ['', 'Conjuntos de Propiedades'], ['', 'Propiedad', 'Property set'],
    ['', 'NominalDiameter', set, '', 'X', 'X'], ['', 'PressureRating', set, '', '', ''],
    ['Documentos'], ['', 'Tipo de Documento', 'Tabla'],
  ]
  const t = readBook([{ name: 'Tubos', rows: sheet('IfcPipeSegment', 'Pset_PipeSegmentTypeCommon') }, { name: 'Bombas', rows: sheet('IfcPump', 'Pset_PumpTypeCommon') }])
  it('takes the element from the sheet, and attributes under their title', () => {
    expect(short(t)).toEqual(['IfcPipeSegment @Name', 'IfcPipeSegment @Description', 'IfcPipeSegment Pset_PipeSegmentTypeCommon.NominalDiameter', 'IfcPipeSegment Pset_PipeSegmentTypeCommon.PressureRating', 'IfcPump @Name', 'IfcPump @Description', 'IfcPump Pset_PumpTypeCommon.NominalDiameter', 'IfcPump Pset_PumpTypeCommon.PressureRating'])
  })
  it('keeps in which phase each one is asked for, and what is listed without asking for it', () => {
    expect(t.marks.slice(0, 3).map((m) => m.label)).toEqual(['Anteproyecto', 'Proyecto básico', 'Fin de obra'])
    expect(t.rules.slice(0, 4).map((r) => r.marks)).toEqual([[3, 4, 5], [3, 5], [4, 5], []])
  })
})

it('a column that joins set and property, with the element in plain words', () => {
  const row = (el: string, ref: string, ...m: string[]): string[] => [el, 'text', ref, 'note', ...m]
  const t = readTable('ARK', [
    ['Architectural'], ['', 'Name', 'IFC 4 Add2', '', 'B3.1', 'B3.2'],
    row('Building Element Proxy', 'Pset_Common.Reference', '✓', '-'), row('Site', 'IfcSpatialElement.LongName', '✓', '✓'), row('Site', 'Pset_LandRegistration', '-', '-'),
    row('Site', 'Pset_LandRegistration.LandID', '-', '✓'), row('Door', 'Pset_DoorCommon.FireRating', '-', '✓'), row('Door', 'Pset_DoorCommon.IsExternal', '✓', '✓'),
  ])
  expect(short(t)).toEqual(['IfcBuildingElementProxy Pset_Common.Reference', 'IfcSite @LongName', 'IfcSite Pset_LandRegistration.LandID', 'IfcDoor Pset_DoorCommon.FireRating', 'IfcDoor Pset_DoorCommon.IsExternal'])
  expect(t.marks.map((m) => m.label)).toEqual(['B3.1', 'B3.2'])
})

it('sets that no element is said for are handed over apart, not given to anybody', () => {
  const t = readTable('PSets', [
    ['', 'Nombre del Grupo', 'Nombre del Parámetro', 'Tipo', 'Property IFC Type'],
    ['', 'ETS_GEN* Todos los modelos', 'ETS_GEN_01_Titular', 'Texto', 'IfcText'], ['', '', 'ETS_GEN_02_Gestor', 'Texto', 'IfcText'], ['', 'ETS_CLA', 'ETS_CLA_01_Cod', 'Texto', 'IfcLabel'],
  ])
  expect(t.rules).toEqual([])
  expect(t.noElement.map((x) => x.text)).toEqual(['ETS_GEN.ETS_GEN_01_Titular', 'ETS_GEN.ETS_GEN_02_Gestor', 'ETS_CLA.ETS_CLA_01_Cod'])
})

it('a second table far to the right is not about the elements of the first', () => {
  const gap = Array<string>(40).fill('')
  const t = readTable('objects', [['IFC Entity', ...gap, 'Property Set', 'Property'], ['Actuator', ...gap, 'Extra_Pset_Building', 'Height'], ['Air Terminal', ...gap, 'Extra_Pset_Building', 'Storeys'],
    ...['Boiler', 'Chiller', 'Coil', 'Pump'].map((x) => [x])])
  expect(t.rules).toEqual([])
  expect(t.noElement).toHaveLength(2)
})

it('a class is something a model has: neither a value type nor a relation, nor text that mentions one', () => {
  expect(classesIn('IfcWall; IfcSlab')).toEqual([{ entity: 'IfcWall' }, { entity: 'IfcSlab' }])
  expect(classesIn('IFCWALL.PARTITIONING')).toEqual([{ entity: 'IfcWall', predefinedType: 'PARTITIONING' }])
  for (const x of ['IfcBoolean', 'IfcRelAggregates', 'IfcNothing', 'the IfcWall of the model', '']) expect(classesIn(x)).toEqual([])
})
it('a sheet about something else gives nothing', () => {
  expect(readTable('x', [['Code', 'Name'], ['1', 'Plans'], ['2', 'IfcDoor']])).toEqual({ rules: [], marks: [], noElement: [] })
})
