import { describe, expect, it } from 'vitest'
import { modelKind, type KindNode } from './model-kind'
import { proposeHeight, streetStorey } from './model-fit'

const node = (ifcClass: string, name: string, children: KindNode[] = [], elements: string[] = []): KindNode =>
  ({ ifcClass, name, children, containedElements: elements.map((c) => ({ ifcClass: c })) })
const file = (building: string, storeys: string[], elements: string[] = [], cls = 'IFCBUILDING'): KindNode[] =>
  [node('IFCPROJECT', 'P', [node('IFCSITE', 'S', [node(cls, building, storeys.map((s) => node('IFCBUILDINGSTOREY', s, [], elements)))])])]

describe('what a file is a model of', () => {
  it.each([
    ['Estació Drassanes L3', ['Street', 'Vestibule -1', 'Platforms -2'], 'station'],
    ['Accés metro Paral·lel', ['Vestíbul -1', 'Carrer'], 'metro-entrance'],
    ['U-Bahn Eingang Nord', ['-1', 'EG'], 'metro-entrance'],
    ['地下鉄 出入口 A3', ['B1', '1F'], 'metro-entrance'],
    ['Aparcamiento Plaza Mayor', ['Sótano -2', 'Sótano -1', 'Calle'], 'car-park'],
    ['Tiefgarage', ['UG2', 'UG1'], 'car-park'],
    ['Centre Comercial Nord', ['P-1', 'PB', 'P1'], 'mall'],
    ['Telecabina - estació inferior', ['Base'], 'ski-station'],
    ['Block A', ['Parking -2', 'Ground', 'Level 1', 'Level 2', 'Level 3'], 'building'],
    ['Casa Pareja', ['PB', 'P1'], 'building'],
  ])('%s', (name, storeys, kind) => {
    const k = modelKind(file(name, storeys, ['IFCSTAIR']))
    expect(k.kind).toBe(kind)
    expect(k.reasons.length).toBeGreaterThan(0)
  })
  it('believes the class of the file before any name', () => {
    expect(modelKind(file('Metro bridge', [], [], 'IFCBRIDGE'))).toMatchObject({ kind: 'bridge', confidence: 0.95 })
  })
  it('calls a box under the street what it is when no name says more', () => {
    expect(modelKind(file('Obra 12', ['N-1', 'N-2']), { topM: 1, bottomM: -9, mouths: [] }).kind).toBe('underground')
    expect(modelKind(file('Obra 12', ['N-1', 'N0', 'N1']), { topM: 9, bottomM: -4, mouths: [] }).kind).toBe('building')
  })
})

describe('the height a model should stand at', () => {
  const at = (levels: Array<[string, number]>, more = {}): Parameters<typeof proposeHeight>[0] => ({
    levels: levels.map(([name, y]) => ({ name, y })), zeroY: 0, pavementY: 0.3, topM: 3, bottomM: -5, reachesStreet: false, kind: 'metro-entrance', stated: false, ...more,
  })
  it('finds the street storey in several languages, never a basement', () => {
    for (const s of ['Planta baja', 'Carrer', 'Rez-de-chaussée', 'EG', 'Ground floor', '地面层', '1階', 'Level 0'])
      expect(streetStorey([{ name: 'Sótano -1', y: -4 }, { name: s, y: 0 }, { name: 'Level 1', y: 4 }], 40)?.level.name).toBe(s)
    expect(streetStorey([{ name: 'Basement ground', y: -4 }], 40)).toBeNull()
  })
  it('does not take a sky lobby for the way in', () => {
    expect(streetStorey([{ name: '001 - Zone 1', y: 0 }, { name: '009 - Zone 2 - Office / sky lobby', y: 41 }], 0)).toMatchObject({ level: { name: '001 - Zone 1' }, named: false })
    expect(streetStorey([{ name: 'Lobby', y: 0 }, { name: 'Sky lobby', y: 200 }], 0)?.level.name).toBe('Lobby')
  })
  it('says nothing when the street storey is at the street', () => {
    expect(proposeHeight(at([['Hall -1', -5], ['Street', 0]]))).toBeNull()
  })
  it('brings down an entrance left in the air, and says it stated its place', () => {
    expect(proposeHeight(at([['Hall', 35], ['Street', 40]], { zeroY: 40, topM: 43, bottomM: 34, stated: true })))
      .toMatchObject({ deltaM: -39.7, why: 'floating', storey: 'Street', stated: true })
  })
  it('brings up one whose zero is its lowest slab', () => {
    expect(proposeHeight(at([['Hall', -12], ['Carrer', -7]], { zeroY: -12, topM: -4, bottomM: -13 }))?.deltaM).toBeCloseTo(7.3)
  })
  it('does not take the thickness of a slab for a step', () => {
    expect(proposeHeight(at([['Hall -1', -5.6], ['Street', -0.5]], { pavementY: 0.5 }))).toBeNull()
  })
  it('leaves a bridge and a tunnel where they are drawn', () => {
    expect(proposeHeight(at([['Street', 9]], { kind: 'bridge', bottomM: 5 }))).toBeNull()
  })
})

describe('a unit whose file has not been read', () => {
  it('is one unit when its name opens with its number, so the centre round it stays', () => {
    for (const f of ['unit-b-03-electronics.ifc', 'Local 12.ifc', 'unit_4a_fit-out.ifc', 'lot 7.ifc']) expect(modelKind(null, null, f).kind, f).toBe('flat')
  })
  it('is not taken from a word that only looks like one', () => {
    for (const f of ['unitary-school.ifc', 'air handling unit 3.ifc', 'local-road-plan.ifc', 'lottery-hall.ifc', 'unit.ifc']) expect(modelKind(null, null, f).kind, f).not.toBe('flat')
  })
})
