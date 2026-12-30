import { describe, expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { mentions, runningText } from './mentions'
import { openAnnex, ownSets } from './open-annex'

// Sentences written by us in the way tenders write them; no published text.
const PAGES = [
  'Índice. 3.4 Origen de coordenadas ........................ 15',
  'Todos los elementos del modelo llevarán su código de clasificación GuBIMClass. Los modelos se entregarán en IFC4 y no superarán los 250 MB. Sistema de coordenadas ETRS89, EPSG:25830.',
  'Cada elemento del modelo incorporará el código de la partida. Se entregará un informe de interferencias en BCF. La resistencia al fuego será un parámetro de los elementos.',
  '01_XYZA_IDENTIFICACION 01_01_XYZA_PROYECTO texto 01_02_XYZA_CLASIFICACI 01_02_XYZA_CLASIFICACION texto',
]
const of = (t: string) => mentions(PAGES).find((m) => m.topic === t)

describe('what a tender asks in its sentences', () => {
  it('finds each thing, with its page and its value', () => {
    expect(mentions(PAGES).map((m) => m.topic).sort()).toEqual(['budget', 'clashes', 'code', 'fire', 'issues', 'own', 'position', 'schema', 'size'])
    expect([of('code')?.value, of('schema')?.value, of('size')?.value, of('position')?.value]).toEqual(['GuBIMClass', 'IFC4', '250', '25830'])
    expect(of('budget')?.quotes[0]).toMatchObject({ page: 3 })
  })
  it('does not take the index for a request, and quotes the text as it is written', () => {
    expect(of('position')?.quotes.every((q) => q.page === 2)).toBe(true)
    const q = of('fire')!.quotes[0]; expect(q.before + q.hit + q.after).toContain('La resistencia al fuego será un parámetro')
  })
  it('understands other languages', () => {
    const topics = (s: string): string[] => mentions([s]).map((m) => m.topic)
    expect(topics('Every object in the model has a Uniclass code and follows the file naming convention.')).toEqual(['code', 'files'])
    expect(topics('Elk object krijgt de eigenschap brandwerendheid. Het model is vrij van clashes.')).toEqual(['fire', 'clashes'])
    expect(topics('Alle Bauteile: Eigenschaft Feuerwiderstand. Die Kollisionen werden als BCF übergeben.')).toEqual(['fire', 'clashes', 'issues'])
    expect(topics('Il codice di classificazione di ogni oggetto del modello.')).toEqual(['code'])
  })
  it('says nothing of a text that asks for nothing', () => {
    expect(mentions(['El plazo de ejecución será de seis meses. La oferta se presentará en sobre cerrado, sin material publicitario.'])).toEqual([])
  })
  it('joins words cut at the end of a line', () => { expect(runningText(['la clasifi-', 'cación  del modelo'])).toBe('la clasificación del modelo') })
  it('finds the sets of the client with their properties', () => {
    const rows = (...c: string[]): string[][] => c.map((x) => ['', ...x.split('|')])
    expect(ownSets([{ name: '9', rows: rows('01_UV_IDENT', '01_01_PROYECTO|Ifctext', '01_02_FASE|Ifctext', '|del modelo', '02_UV_MEDICIONES', '02_02_SUBCAPITULO_1|Ifctext', '02_05_UNIDAD OBRA|Ifctext', '02_0N_UV_XXXXXXX|texto', '04_UV_MANT', '04_01_CAMPO 01|Ifctext') }])).toEqual([
      { name: '01_UV_IDENT', properties: ['01_01_PROYECTO', '01_02_FASE'], page: 9 }, { name: '02_UV_MEDICIONES', properties: ['02_02_SUBCAPITULO_1', '02_05_UNIDAD OBRA'], page: 9 }])
    expect(ownSets([{ name: '1', rows: rows('07_AOPJA_EXPLOT_Y_MANTEN', '07_02_DenominaciónActivo_COD_GMAO|texto', '04_03_JAND_ EJECUTADO') }])[0].properties).toEqual(['07_02_DenominaciónActivo_COD_GMAO'])
    expect(ownSets([{ name: '1', rows: rows('El Pset IFC_OBRA lleva OBR_Certificado, OBR_Ficha_1 y MED_CodigoPartida.') }])[0].properties).toEqual(['OBR_Certificado', 'MED_CodigoPartida'])
  })
  it('reads a Word document, tables too, without what was deleted', async () => {
    const cell = (t: string): string => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`
    const xml = `<w:document><w:p><w:r><w:t>Los modelos no superar</w:t></w:r><w:r><w:t>án los 200 MB.</w:t></w:r></w:p><w:p><w:del w:id="1"><w:r><w:t>EPSG 25830</w:t></w:r></w:del></w:p><w:tbl><w:tr>${['IFC entity', 'Pset', 'Property'].map(cell).join('')}</w:tr><w:tr>${['IfcDoor', 'Pset_DoorCommon', 'FireExit'].map(cell).join('')}</w:tr></w:tbl></w:document>`
    const a = await openAnnex(new File([new Uint8Array(zipSync({ 'word/document.xml': strToU8(xml) }))], 'Pliego.docx'))
    expect(a.found.map((f) => f.spec.name)).toEqual(['IfcDoor · Pset_DoorCommon.FireExit'])
    expect(a.said.find((m) => m.topic === 'size')?.value).toBe('200'); expect(a.said.some((m) => m.topic === 'position')).toBe(false)
  })
})

describe('what it demands and what it only speaks of', () => {
  const level = (s: string, topic: string): string | undefined => mentions([s]).find((m) => m.topic === topic)?.level
  it('a thing of the building is not a request for its data', () => {
    expect(level('Tragende Objekte wie Wände und Stützen werden im Modell von Oberkante bis Unterkante modelliert.', 'bearing')).toBe('named')
    expect(level('Los muros portantes se modelarán como elementos independientes y deberán llegar al forjado.', 'bearing')).toBe('named')
    expect(level('Für tragende Bauteile muss das Merkmal ausgefüllt werden.', 'bearing')).toBe('asked')
    expect(level('Cada elemento portante deberá llevar el parámetro correspondiente.', 'bearing')).toBe('asked')
  })
  it('the name in the file is enough, in a table without a verb', () => { expect(level('Pset_WallCommon LoadBearing True/False', 'bearing')).toBe('asked') })
  it('a no is a no, and only for its sentence', () => {
    expect(level('No será necesario indicar la resistencia al fuego de los elementos.', 'fire')).toBe('no')
    expect(level('Der Feuerwiderstand der Bauteile ist nicht erforderlich.', 'fire')).toBe('no')
    expect(level('No se exige formato nativo. Cada elemento deberá indicar en una propiedad su resistencia al fuego.', 'fire')).toBe('asked')
  })
  it('the sentence that demands goes first, even if it comes later', () => {
    const [m] = mentions(['La resistencia al fuego de cada elemento.', 'Resistencia al fuego del elemento.', 'La resistencia al fuego de los elementos se indicará en una propiedad.']).filter((x) => x.topic === 'fire')
    expect(m.level).toBe('asked'); expect(m.quotes[0].page).toBe(3)
  })
  it('an index is not a request', () => { expect(mentions(['6.4. Modellinhalte und Anforderungen 29 6.5. Objekte 30 6.6. Georeferenzierung 30 7. Technologien 32 7.1. Software 32 '])).toEqual([]) })
})
