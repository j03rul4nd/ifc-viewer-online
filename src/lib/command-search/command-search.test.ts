import { describe, expect, it } from 'vitest'
import type { SpatialNode } from '../../types'
import { COMMANDS, type CommandId } from './commands'
import { buildIndex, editDistance, search, tokens } from './match'
import { readIntents } from './intents'
import { elementsOf, findElements, modelIndex, storeyIn } from './model-index'
import { ELEMENT_KINDS } from './ifc-words'

const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th'] as const
const files = import.meta.glob<{ default: { commands: Record<string, { label: string; desc: string }> } }>('../../locales/*/search.json', { eager: true })
const strings = (lang: string) => files[`../../locales/${lang}/search.json`].default.commands
const indexOf = (lang: string) => buildIndex(COMMANDS.map((c) => ({ item: c.id as CommandId, label: strings(lang)[c.id].label, description: strings(lang)[c.id].desc, keywords: c.words })))
const index = Object.fromEntries(LANGS.map((l) => [l, indexOf(l)]))

describe('finding a tool in plain words', () => {
  // What people type: the problem, the old name, a sentence, a typo.
  const CASES: Array<[string, string, CommandId]> = [
    ['en', 'how do I cut the building to see inside', 'section'],
    ['en', 'where can I see the shadows', 'sun'],
    ['en', 'satelite image', 'basemap'],
    ['en', 'fix duplicate guids', 'fixSafe'],
    ['en', 'what changed between two versions', 'compare'],
    ['en', 'geopackage', 'gisLayers'],
    ['en', 'everything disappeared', 'showAll'],
    ['en', 'put it on my website', 'embed'],
    ['es', 'quiero medir una distancia', 'measure'],
    ['es', 'arreglar los guid repetidos', 'fixSafe'],
    ['es', 'el modelo sale en el mar, coordenadas mal', 'fixGeoref'],
    ['en', 'the model is in the sea', 'fixGeoref'],
    ['es', 'el modelo sale en el mar', 'fixGeoref'],
    ['fr', 'la maquette est dans la mer', 'fixGeoref'],
    ['de', 'das Modell liegt im Meer', 'fixGeoref'],
    ['it', 'il modello è in mare', 'fixGeoref'],
    ['ja', 'モデルが海の中にある', 'fixGeoref'],
    ['zh', '模型在海里', 'fixGeoref'],
    ['es', 'comparar versiones', 'compare'],
    ['es', 'haecr un corte', 'section'],
    ['es', 'subir un geojson con poligonos', 'gisLayers'],
    ['es', 'apkg', 'gisLayers'],
    ['es', 'no se ve nada', 'showAll'],
    ['es', 'descargar informe', 'export'],
    ['es', 'ortofoto', 'basemap'],
    ['ca', 'mesurar', 'measure'],
    ['de', 'wie messe ich einen Abstand', 'measure'],
    ['de', 'Schnitt durch das Modell', 'section'],
    ['fr', 'mesurer une distance', 'measure'],
    ['fr', 'je veux partager un lien', 'shareScene'],
    ['it', 'misurare la distanza', 'measure'],
    ['pt', 'medir distância', 'measure'],
    ['ja', '距離を計測したい', 'measure'],
    ['zh', '测量距离', 'measure'],
    ['th', 'วัดระยะ', 'measure'],
  ]
  it.each(CASES)('%s: %s → %s', (lang, query, want) => {
    expect(search(index[lang], query).slice(0, 2).map((h) => h.item)).toContain(want)
  })

  it('finds every command by its own label, first, in every language', () => {
    for (const lang of LANGS) for (const c of COMMANDS) {
      expect(search(index[lang], strings(lang)[c.id].label)[0]?.item, `${lang}:${c.id}`).toBe(c.id)
    }
  })

  it('offers nothing for a question it does not understand', () => {
    expect(search(index.en, 'qwzx vvkk')).toEqual([])
  })
})

describe('matching', () => {
  it('counts swapped letters as one edit', () => {
    expect(editDistance('herrmainta', 'herramienta', 2)).toBeLessThanOrEqual(3)
    expect(editDistance('mruo', 'muro', 1)).toBe(1)
  })
  it('cuts scripts without spaces into pairs', () => {
    expect(tokens('测量距离')).toEqual(['测量', '量距', '距离'])
  })
})

describe('questions that carry their data', () => {
  const ids = (q: string) => readIntents(q).flatMap((i) => (i.type === 'elements' ? [i.op, ...i.kinds.map((k) => k.id)] : []))
  it.each([
    ['aísla los muros', ['isolate', 'walls']],
    ['hide the doors and windows', ['hide', 'doors', 'windows']],
    ['cuántas puertas hay', ['count', 'doors']],
    ['nur die Stützen', ['isolate', 'columns']],
    ['masquer les dalles', ['hide', 'slabs']],
    ['ocultar ventnas', ['hide', 'windows']],
    ['隐藏 墙', ['hide', 'walls']],
    ['壁だけ', ['isolate', 'walls']],
    ['IfcBeam', [null, 'beams']],
    // The same order in each of the ten languages: it is what the search clip types.
    ['hide the windows', ['hide', 'windows']],
    ['oculta las ventanas', ['hide', 'windows']],
    ['amaga les finestres', ['hide', 'windows']],
    ['Fenster ausblenden', ['hide', 'windows']],
    ['masque les fenêtres', ['hide', 'windows']],
    ['nascondi le finestre', ['hide', 'windows']],
    ['oculte as janelas', ['hide', 'windows']],
    ['窓を非表示', ['hide', 'windows']],
    ['隐藏窗户', ['hide', 'windows']],
    ['ซ่อนหน้าต่าง', ['hide', 'windows']],
  ] as const)('%s', (q, want) => { expect(ids(q)).toEqual(want) })

  it.each([
    ['sun at 18:30 on 21 June', '06-21', '18:30'],
    ['sol a las 17 el 21 de diciembre', '12-21', '17:00'],
    ['sombras 9:00 solsticio de invierno', '12-21', '09:00'],
    ['Schatten 8 Uhr', null, '08:00'],
    ['soleil 3 août 16h30', '08-03', '16:30'],
    ['太陽 6月21日 15時', '06-21', '15:00'],
    ['shadows 4pm', null, '16:00'],
  ])('%s', (q, date, time) => { expect(readIntents(q)).toContainEqual({ type: 'sun', date, time }) })

  it('reads coordinates and addresses', () => {
    expect(readIntents('41.3870, 2.1700')).toEqual([{ type: 'place', lat: 41.387, lon: 2.17 }])
    expect(readIntents('33.8688 S, 70.1234 W')).toEqual([{ type: 'place', lat: -33.8688, lon: -70.1234 }])
    expect(readIntents('3, 4')).toEqual([])
    expect(readIntents('https://x.org/a/{z}/{x}/{y}.png')).toMatchObject([{ target: 'map' }])
    expect(readIntents('https://x.org/zones.gpkg')).toMatchObject([{ target: 'layer' }])
    expect(readIntents('add https://x.org/house.ifc')).toMatchObject([{ target: 'ifc' }])
  })

  it('reads a new name', () => {
    expect(readIntents('renombrar a Muro norte')).toContainEqual({ type: 'rename', name: 'Muro norte' })
    expect(readIntents('rename it to "North wall"')).toContainEqual({ type: 'rename', name: 'North wall' })
  })
})

describe('the loaded models', () => {
  const el = (expressId: number, ifcClass: string, name: string, parts?: SpatialNode['containedElements']) => ({ expressId, globalId: `0${String(expressId).padStart(21, 'a')}`, ifcClass, name, parts })
  const node = (expressId: number, ifcClass: string, name: string, containedElements: SpatialNode['containedElements'], children: SpatialNode[] = []): SpatialNode => ({ expressId, globalId: `g${expressId}`, ifcClass, name, containedElements, children })
  const trees = { m: [node(1, 'IfcBuilding', 'B', [], [
    node(2, 'IfcBuildingStorey', 'Level 1', [el(10, 'IfcWall', 'North wall'), el(11, 'IfcDoor', 'Main door')]),
    node(3, 'IfcBuildingStorey', 'Planta 02', [el(12, 'IfcWallStandardCase', 'North wall 2'), el(13, 'IfcCurtainWall', 'Glass', [el(14, 'IfcDoor', 'Panel door')])], [node(4, 'IfcSpace', '201', [])]),
  ])] }
  const m = modelIndex(trees)
  const kind = (id: string) => ELEMENT_KINDS.filter((k) => k.id === id)

  it('lists by name and by GlobalId, and leaves parts to their host', () => {
    expect(findElements(m, 'north').hits.map((e) => e.expressId)).toEqual([10, 12])
    expect(findElements(m, 'wall north').total).toBe(2)
    expect(findElements(m, el(11, '', '').globalId).hits[0].expressId).toBe(11)
    expect(findElements(m, '#13').hits[0].name).toBe('Glass')
    expect(findElements(m, 'panel').total).toBe(0)
  })
  it('groups every class of a kind, on one storey or all', () => {
    expect(elementsOf(m, kind('walls')).map((e) => e.expressId)).toEqual([10, 12])
    expect(elementsOf(m, kind('doors')).map((e) => e.expressId)).toEqual([11, 14])
    expect(elementsOf(m, kind('walls'), 'Planta 02').map((e) => e.expressId)).toEqual([12])
    expect(elementsOf(m, kind('spaces')).length).toBe(1)
  })
  it('knows which storey is meant', () => {
    expect(storeyIn(m, 'aísla los muros de la planta 2')).toBe('Planta 02')
    expect(storeyIn(m, 'walls on level 1')).toBe('Level 1')
    expect(storeyIn(m, '2階の壁')).toBe('Planta 02')
    expect(storeyIn(m, 'walls')).toBeNull()
    // A storey called "00" is not the minutes of an hour.
    const digits = modelIndex({ d: [node(1, 'IfcBuildingStorey', '00', []), node(2, 'IfcBuildingStorey', '01', [])] })
    expect(storeyIn(digits, 'sun at 18:00')).toBeNull()
    expect(storeyIn(digits, 'muros de la planta 1')).toBe('01')
  })
  it('is built once per set of trees', () => { expect(modelIndex(trees)).toBe(m) })
})

it('reads a Thai date written with the month name', () => {
  const sun = readIntents('แดด 18:00 วันที่ 21 มิถุนายน').find((i) => i.type === 'sun')
  expect(sun).toMatchObject({ date: expect.stringContaining('06-21') })
})
