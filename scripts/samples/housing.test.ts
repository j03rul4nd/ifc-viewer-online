// The files in public/models/housing are what build-housing.py left there. Read as text:
// what makes them a block of flats, and what the map and the scenes lean on, must stay.
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { modelKind } from '../../src/lib/geo/model-kind'
import { parseSceneDoc } from '../../src/lib/scene-doc/scene-doc'

const at = (p: string): string => path.join(process.cwd(), 'public', p)
const read = (n: string): string => readFileSync(at(`models/housing/${n}.ifc`), 'utf8')
const BLOCKS = ['community-block-las-tablas', 'eixample-house-party-walls', 'gallery-block-tokyo'] as const
const GARDEN = 'community-garden-las-tablas'
const files = Object.fromEntries([...BLOCKS, GARDEN].map((n) => [n, read(n)]))
const count = (ifc: string, cls: string): number => (ifc.match(new RegExp(`=${cls}\\(`, 'g')) ?? []).length
const numbers = (ifc: string, prop: string): number[] => [...ifc.matchAll(new RegExp(`'${prop}',\\$,IFC\\w+\\(([\\d.]+)\\)`, 'g'))].map((m) => Number(m[1]))

describe.each([...BLOCKS, GARDEN])('%s', (name) => {
  const ifc = files[name]
  it('is IFC4X3 on a real plot, says that it is invented, and stays light', () => {
    expect(ifc).toMatch(/FILE_SCHEMA\(\('IFC4X3/)
    expect(count(ifc, 'IFCMAPCONVERSION')).toBe(1)
    expect(ifc).toContain("'DataStatus',$,IFCLABEL('DEMO')")
    expect(ifc).toContain('OpenStreetMap contributors')
    expect(statSync(at(`models/housing/${name}.ifc`)).size).toBeLessThan(6e6)
  })
  it('gives every rooted thing an id of its own', () => {
    const ids = [...ifc.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1])
    expect(ids.length).toBeGreaterThan(300)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('is a building to the map, whatever is said of its flats and its car park', () => {
    const title = ifc.match(/=IFCBUILDING\('[^']*',#\d+,'([^']*)'/)![1]
    const storeys = [...ifc.matchAll(/=IFCBUILDINGSTOREY\('[^']*',#\d+,'([^']*)'/g)].map((m) => ({ ifcClass: 'IFCBUILDINGSTOREY', name: m[1], children: [], containedElements: [{ ifcClass: 'IFCWALL' }] }))
    const tree = [{ ifcClass: 'IFCBUILDING', name: title, children: storeys }] as unknown as Parameters<typeof modelKind>[0]
    expect(modelKind(tree, null, `${name}.ifc`).kind).toBe('building')
  })
})

describe.each(BLOCKS)('the stairs and shared parts of %s', (name) => {
  const ifc = files[name]
  it('has steps a person climbs: risers of 13 to 18.5 cm, 2R + G between 54 and 70 cm, wide enough for two', () => {
    const riser = numbers(ifc, 'Riser_mm'), going = numbers(ifc, 'Going_mm'), width = numbers(ifc, 'ClearWidth_m')
    expect(riser.length).toBeGreaterThan(0)
    riser.forEach((r, i) => {
      expect(r).toBeGreaterThanOrEqual(130); expect(r).toBeLessThanOrEqual(185)
      expect(2 * r + going[i]).toBeGreaterThanOrEqual(540); expect(2 * r + going[i]).toBeLessThanOrEqual(700)
    })
    // A metre in Spain; 0.9 m for the open stair of a gallery block in Japan.
    for (const w of width) expect(w).toBeGreaterThanOrEqual(name === 'gallery-block-tokyo' ? 0.9 : 1)
  })
  it('has two flights and a half landing for every storey it climbs, and rails on them', () => {
    const flights = count(ifc, 'IFCSTAIRFLIGHT')
    expect(flights % 2).toBe(0)
    expect((ifc.match(/=IFCSLAB\([^;]*\.LANDING\.\)/g) ?? []).length).toBeGreaterThanOrEqual(flights / 2)
    expect((ifc.match(/=IFCRAILING\([^;]*\.HANDRAIL\.\)/g) ?? []).length).toBeGreaterThanOrEqual(flights / 2)
  })
  it('has a lift, letterboxes, emergency lamps, extinguishers and homes with their areas', () => {
    expect(count(ifc, 'IFCTRANSPORTELEMENT')).toBeGreaterThan(0)
    expect(ifc).toMatch(/'Letterboxes/)
    expect((ifc.match(/=IFCLIGHTFIXTURE\([^;]*\.SECURITYLIGHTING\.\)/g) ?? []).length).toBeGreaterThan(4)
    expect(ifc).toMatch(/'Fire extinguisher/)
    expect((ifc.match(/=IFCSPACE\([^;]*'Home with/g) ?? []).length).toBeGreaterThan(9)
  })
})

describe('the garden four blocks share', () => {
  const ifc = files[GARDEN]
  it('has the pool with its fence and gate, two courts, the playground and the gatehouse', () => {
    for (const what of ['Shared pool', 'Fence of the pool', 'Gate of the pool', 'Pool ladder', 'Pool shower', 'Paddle court 1: glass', 'Paddle court 2: glass', 'Safe floor of the playground', 'Pergola with a climber', 'Gatehouse', 'Vehicle barrier']) expect(ifc, what).toContain(`'${what}`)
  })
  it('stands in the same frame as the block beside it', () => {
    const conv = (s: string): string => s.match(/=IFCMAPCONVERSION\([^,]*,[^,]*,(.*)\)/)![1]
    expect(conv(ifc)).toBe(conv(files['community-block-las-tablas']))
  })
})

describe.each([
  ['madrid-community-garden', ['community-block-las-tablas.ifc', 'community-garden-las-tablas.ifc']],
  ['barcelona-eixample-house', ['eixample-house-party-walls.ifc']],
  ['tokyo-gallery-block', ['gallery-block-tokyo.ifc']],
])('the scene %s', (name, models) => {
  const text = readFileSync(at(`scenes/${name}.scene.json`), 'utf8'), raw = JSON.parse(text), scene = parseSceneDoc(text)
  it('opens our files in their own colours and says that they are invented', () => {
    expect(scene).toMatchObject({ ok: true, warnings: [] })
    expect(raw.models.map((m: { url: string }) => m.url)).toEqual(models.map((m) => `/models/housing/${m}`))
    expect(raw.view.finish).toBe('file')
    expect(JSON.stringify(raw.meta)).toMatch(/invented/)
    expect(raw.meta.license).toContain('OpenStreetMap')
  })
})
