import { describe, expect, it } from 'vitest'
import type { What } from '../../../../lib/evidence/own/what'
import { askText, howFar, kindText, reachText, strayOf } from './say'
import { DICT, ownWords } from './strings'
import { sorted } from './trial'

const f = (name: string): File => new File(['x'], name), w = ownWords('es')
const what = (x: Partial<What>): What => ({ kind: 'wms', draws: 'picture', url: '', host: 'maps.example.org', version: '1.3.0', title: '', items: [], credit: '', fees: '', terms: '', other: { n: 0, systems: [] }, ...x })
const item = (id: string, reach: { here: boolean; km: number; world?: boolean } | null): What['items'][number] => ({ id, title: id, reach: reach && { world: false, ...reach } }) as What['items'][number]
describe('what was dropped', () => {
  it('the drawing goes with its world file, and the rest is counted', () => {
    const s = sorted([f('a.pgw'), f('a.png'), f('a.prj'), f('b.pdf')]); expect(s.main?.name).toBe('a.png'); expect(s.beside.map((x) => x.name)).toEqual(['a.pgw', 'a.prj']); expect(s.rest).toBe(1)
    expect(sorted([f('a.pgw')])).toMatchObject({ main: null, kind: 'beside', rest: 0 }); expect(sorted([f('x.ifc'), f('a.geojson')])).toMatchObject({ kind: 'data', rest: 1 }); expect(sorted([])).toMatchObject({ main: null, rest: 0 })
  })
})
describe('what is said of an address', () => {
  it('how much of it is of here, and how far the nearest is', () => {
    expect(reachText(what({ items: [item('a', { here: true, km: 0 }), item('b', { here: false, km: 40 })] }), w)).toBe('Tiene 2 mapas. 1 cubre tu proyecto.')
    expect(reachText(what({ items: [item('a', { here: false, km: 477.4 }), item('b', { here: false, km: 900 })] }), w)).toBe('Tiene 2 mapas. No cubre tu proyecto: lo más cercano está a 477 km.')
    // One that says that it covers the world promises nothing, and one that says nothing is not said to be of here.
    expect(reachText(what({ items: [item('a', { here: true, km: 0, world: true })] }), w)).toMatch(/no asegura nada/); expect(reachText(what({ items: [item('a', null)] }), w)).toBe('')
  })
  it('whose it is by its own word, and if it says nothing by its address', () => { expect(kindText(what({ credit: 'Catastro' }), w)).toBe('Un servicio de mapas de Catastro (WMS 1.3.0).'); expect(kindText(what({}), w)).toContain('maps.example.org') })
  it('a photo of another place is said to be far, and one beside the building is not', () => {
    const at = { lat: 41.40631, lon: 2.18991 }, square = (lat: number, lon: number) => [{ lat, lon }, { lat, lon: lon + 0.0007 }, { lat: lat - 0.0004, lon: lon + 0.0007 }, { lat: lat - 0.0004, lon }]
    expect(strayOf(square(41.39818, 2.16982), at)).toBeCloseTo(1.85, 1); expect(strayOf(square(41.4065, 2.1896), at)).toBeNull(); expect(strayOf(square(41.4074, 2.1896), at)).toBeNull(); expect(strayOf(null, at)).toBeNull()
  })
  it('near and far', () => { expect(['0.0769', '4.26', '477.4'].map((k) => howFar(Number(k), 'es'))).toEqual(['77 m', '4,3 km', '477 km']) })
  it('what is to be asked has the server and never the address, that may have a key', () => {
    for (const why of ['unclear', 'not-from-a-web', 'key', 'other-crs', 'silent', 'not-https', 'web-page', 'not-a-map'] as const) { const x = askText({ why, host: 'maps.example.org' }, w); expect(x, why).toMatch(/^Hola\./); expect(x).not.toMatch(/https?:\/\/|\{\{/) }
    expect(Object.keys(DICT).filter((k) => /\{\{(url|address)\}\}/.test(k))).toEqual([])
  })
})
