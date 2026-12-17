import { beforeAll, describe, expect, it } from 'vitest'
import i18next, { type TFunction } from 'i18next'
import type { SpatialNode, ValidationIssue } from '../../types'
import en from '../../locales/en/search.json'
import es from '../../locales/es/search.json'
import { buildRows, type SearchContext } from './rows'

let t: Record<'en' | 'es', TFunction<'search'>>
beforeAll(async () => {
  const i = i18next.createInstance()
  await i.init({ lng: 'en', defaultNS: 'search', resources: { en: { search: en }, es: { search: es } }, interpolation: { escapeValue: false } })
  t = { en: i.getFixedT('en', 'search'), es: i.getFixedT('es', 'search') }
})

const el = (expressId: number, ifcClass: string, name: string) => ({ expressId, globalId: `g${expressId}`, ifcClass, name })
const trees: Record<string, SpatialNode[]> = { m: [{
  expressId: 1, globalId: 'b', ifcClass: 'IfcBuilding', name: 'B', containedElements: [], children: [
    { expressId: 2, globalId: 's', ifcClass: 'IfcBuildingStorey', name: 'Planta 2', children: [], containedElements: [el(10, 'IfcWall', 'Muro norte'), el(11, 'IfcDoor', 'Puerta')] },
    { expressId: 3, globalId: 't', ifcClass: 'IfcBuildingStorey', name: 'Planta 3', children: [], containedElements: [el(12, 'IfcWall', 'Muro sur')] },
  ],
}] }
const issue = (ruleId: string, expressId: number): ValidationIssue => ({ id: `${ruleId}${expressId}`, ruleId, severity: 'error', expressId, globalId: 'g', ifcClass: 'IfcWall', elementName: 'x', message: '', path: [], autoFixable: true, modelId: 'm' })
const ctx = (o: Partial<SearchContext> = {}): SearchContext => ({
  t: t.es, lang: 'es', trees, models: [{ id: 'm', name: 'casa.ifc' }], activeModelId: 'm', selected: null, issues: null, canUndo: false, layers: [], recent: [],
  basemaps: [{ id: 'nat-ch-image', name: 'SWISSIMAGE', words: 'Suiza Switzerland ortofoto' }], ...o,
})
const first = (q: string, o?: Partial<SearchContext>) => buildRows(q, ctx(o)).rows[0]

describe('search rows', () => {
  it('turns a sentence into the action, on the storey it names', () => {
    const r = first('oculta los muros de la planta 2')
    expect(r.label).toBe('Ocultar: Muros · Planta 2')
    expect(r.action).toEqual({ type: 'elements', op: 'hide', targets: [{ modelId: 'm', expressId: 10 }], classes: ['IFCWALL'] })
  })
  it('answers a count', () => {
    expect(first('cuántos muros hay').label).toBe('2 en el modelo: Muros')
    expect(first('cuántas ventanas hay').label).toBe('0 en el modelo: Ventanas')
    expect(first('ventanas de la planta 3').label).toBe('0 en el modelo: Ventanas · Planta 3')
  })
  it('lists a blocked tool with the reason instead of hiding it', () => {
    const r = buildRows('medir', ctx({ models: [], trees: {} })).rows[0]
    expect(r.action).toEqual({ type: 'command', id: 'measure' })
    expect(r.blocked).toBe('Abre antes un modelo')
    expect(first('arreglar guid repetidos').blocked).toBe('Valida antes el modelo')
  })
  it('starts the fix that fits, through the request the panel takes', () => {
    const issues = [issue('RULE_DUPLICATE_GUID', 10), issue('RULE_DUPLICATE_GUID', 12), issue('RULE_EMPTY_NAME', 11)]
    const r = first('arreglar guid repetidos', { issues })
    expect(r.action).toEqual({ type: 'fix', request: { kind: 'safe' } })
    expect(r.hint).toContain('2')
    expect(buildRows('nombres vacíos', ctx({ issues })).rows.map((x) => x.action)).toContainEqual({ type: 'fix', request: { kind: 'names', ruleId: 'RULE_EMPTY_NAME' } })
    // Nothing of that kind found: the tool is there, and says so.
    expect(buildRows('clasificar elementos', ctx({ issues })).rows.find((x) => x.key === 'commands:fixProxy')?.blocked).toBe('0 encontradas')
  })
  it('fills in the sun, a place, a pasted address and a new name', () => {
    expect(first('sol a las 18:00 el 21 de junio')).toMatchObject({ label: 'Sol y sombras: 21 de junio, 18:00', action: { type: 'sun', date: '06-21', time: '18:00' } })
    expect(first('41.3870, 2.1700').action).toEqual({ type: 'place', lat: 41.387, lon: 2.17 })
    expect(buildRows('https://x.org/zonas.gpkg', ctx()).rows).toHaveLength(1)
    const selected = { id: '10', name: 'Muro norte', type: 'IFCWALL', storey: '', modelId: 'm' }
    expect(first('renombrar a Muro N-01', { selected })).toMatchObject({ label: 'Renombrar «Muro norte» a «Muro N-01»', action: { type: 'rename', name: 'Muro N-01' } })
    expect(first('renombrar a Muro N-01').blocked).toBe('Selecciona antes un elemento')
  })
  it('finds elements by name and maps by country', () => {
    expect(buildRows('muro sur', ctx()).rows.find((r) => r.group === 'elements')?.label).toBe('Muro sur')
    expect(buildRows('suiza', ctx()).rows[0]?.action).toEqual({ type: 'basemap', id: 'nat-ch-image' })
  })
  it('suggests what makes sense now when nothing is typed', () => {
    expect(buildRows('', ctx({ models: [], trees: {} })).rows[0].action).toEqual({ type: 'command', id: 'openIfc' })
    expect(buildRows('', ctx()).rows[0].action).toEqual({ type: 'command', id: 'validate' })
    expect(buildRows('', ctx()).rows.every((r) => !r.blocked)).toBe(true)
  })
})
