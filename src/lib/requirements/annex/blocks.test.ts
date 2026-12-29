import { describe, expect, it } from 'vitest'
import { readBlocks, unreadTables } from './blocks'
import { deadlines } from './deadlines'
import { elsewhere } from './elsewhere'

const page = (name: string, ...rows: string[][]): { name: string; rows: string[][] } => ({ name, rows })

describe('a table written as blocks', () => {
  const pages = [
    page('36', ['Tabla 2. Set de Propiedades'], ['IfcSpace'], ['', 'PropertySet: IFC_SALA'], ['', 'Name', 'Texto', '(pto 7.4)'], ['', 'SALA_Abreviatura', 'Texto'], ['36']),
    page('37', ['Consejería'], ['IfcStair'], ['', 'PropertySet: IFC_DBSUA'], ['', 'DBSUA_ Huella', 'Longitud'], ['', 'DB-SUA_Altura salvada por el'], ['', 'tramo', 'Longitud']),
    page('38', ['Ifc (*)', 'Para todos los elementos'], ['', 'PropertySet: IFC_OBRA (Solo en fase de obra)'], ['', 'OBR_Certificado', 'Si/No'], ['', 'OBR_Ficha_1', 'URL'], ['', 'OBR_Ficha_N…', 'URL'], ['8.3 DOCUMENTACIÓN'], ['', 'OTRA_Cosa', 'Texto']),
  ]
  it('each set of each object, across pages, with the names whole and what it says next to it', () => {
    expect(readBlocks(pages).map((b) => [b.entity, b.set, b.when, b.attributes.join(), b.properties.join(), b.from.sheet])).toEqual([
      ['IfcSpace', 'IFC_SALA', '', 'Name', 'SALA_Abreviatura', '36'],
      ['IfcStair', 'IFC_DBSUA', '', '', 'DBSUA_Huella,DB-SUA_Altura salvada por el tramo', '37'],
      ['', 'IFC_OBRA', 'Solo en fase de obra', '', 'OBR_Certificado', '38'],
    ])
  })
  it('a text that names classes is not a table', () => {
    expect(readBlocks([page('1', ['Los muros serán IfcWall y tendrán Pset_WallCommon'], ['IsExternal', 'Texto'])])).toEqual([])
  })
  it('a table that was not understood is said, and one that was read is not', () => {
    const t = Array.from({ length: 6 }, (_, i) => ['Objeto', `"Fancoil" (IfcFan) ${i}`, 'Dimensiones'])
    expect(unreadTables([page('20', ...t), page('21', ...t), page('22', ['IfcFan'])], new Set(['21']))).toEqual([20])
  })
})

describe('when to deliver', () => {
  const hits = (t: string): string[] => deadlines([t]).map((d) => d.hit)
  it('a time next to a delivery of the model, in several languages', () => {
    expect(hits('El adjudicatario entregará el PEB en un plazo de 30 días desde la firma del contrato.')).toEqual(['30 días'])
    expect(hits('Avances de obra: mensualmente con cada certificación, modelos BIM de seguimiento.')).toEqual(['mensualmente'])
    expect(hits('Der BIM-Abwicklungsplan ist innerhalb von zwei Wochen nach Zuschlag vorzulegen.')).toEqual(['zwei Wochen'])
    expect(hits('The BEP shall be submitted within 30 days following project award.')).toEqual(['30 days'])
    expect(hits('El PEB BIM se entregará a los sesenta (60) días calendario de la firma.')).toEqual(['(60) días calendario'])
    expect(hits('Le modèle BIM est remis sous quinze jours, livrable compris.')).toEqual(['quinze jours'])
  })
  it('not a guarantee, a word that ends like a number, or a time of something else', () => {
    expect([hits('La garantía del modelo BIM entregado es de 24 meses.'), hits('Delivery times of the updated models. Today, most models deliver less.'), hits('La jornada será de 8 horas.')]).toEqual([[], [], []])
  })
})

it('a document that is an annex does not send to itself', () => {
  const p = (n: number, ...l: string[]): string[][] => [...l.map((x) => [x]), [String(n), 'ANEXO VI']]
  expect(elsewhere([[['REQUERIMIENTOS BIM', 'ANEXO VI'], ['Texto']], p(2, 'Los atributos del ANEXO VI y los del Anexo IX, con sus propiedades'), p(3, 'Más')]).map((x) => x.name)).toEqual(['Anexo IX'])
})
it('nor one that says that the annex is of this document', () => {
  expect(elsewhere([[['Los atributos, ver Anexo I de este documento, y los datos del Anexo II']]]).map((x) => x.name)).toEqual(['Anexo II'])
})
