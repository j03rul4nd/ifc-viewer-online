// @vitest-environment node
// The correction of place of a discipline, and an option of it: it is proposed,
// it counts only when it is seen to be good, and what is saved does not change.
import { describe, expect, it } from 'vitest'
import type { Delivery } from '../workspace/projects/model'
import type { FitFile, Placing } from './fit'
import type { Mark } from './fit-read'
import { placedFacts, positionId, positionsFor, type Position } from './positions'
import type { Row } from './rows'
import { seatsOf } from './seats'
import type { SiteModel } from './store'

const N: Placing = { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }, H = [0, 3.4, 6.6], X = [0, 5.2, 10.9, 15.3, 21.7], Y = [0, 6.1, 10.4]
const posts = H.flatMap((z) => X.flatMap((x) => Y.map((y): Mark => ({ k: 'column', x, y, z: z + 1.5, l: 0.4, w: 0.4, h: 3, a: 0 }))))
const HERE = { v: 1, marks: posts, box: [-0.2, -0.2, 0, 21.9, 10.6, 9.6], lost: [], elements: posts.length, turned: new Array<number>(90).fill(0), heights: H, said: { unitName: 'METRE', toMetres: 1, mapConversion: null, site: null, trueNorth: null, grid: [] } } as unknown as FitFile
const put = (f: FitFile, p: Partial<Placing>): FitFile => ({ ...f, ...placedFacts(f, { ...N, ...p }), heights: f.heights.map((z) => z + (p.dz ?? 0)) })
const model = (f: FitFile): SiteModel => ({ v: 1, storeys: f.heights.map((z) => ({ key: `${z}`, name: `${z}`, z, n: 1 })), plans: [], rooms: [], geo: null, fit: f }) as unknown as SiteModel
const d = (id: string, stream: string, from?: string): Delivery => ({ id, stream, label: id, at: '2026-12-01', fileName: `${id}.ifc`, ...(from ? { from } : {}) }) as unknown as Delivery
const row = (p: Partial<Position>): Row => ({ v: 1, id: positionId(p.stream!), projectId: 'p', kind: 'position', said: [{ id: p.stream!, at: '2026-12-02T00:00:00Z', by: 'Ana', from: 'person', set: { ...N, why: 'by-hand', ...p } }] }) as unknown as Row
/** The structure was 50 m away in its file and somebody put it back. */
const ROWS = [row({ stream: 'S', from: 'S1', dx: 50 })], AWAY = put(HERE, { dx: -50 })

describe('an option of a discipline that was put in its place', () => {
  it('written as the current version: the correction counts for it too', () => {
    const l = [d('A1', 'A'), d('B1', 'S~oB')], s = seatsOf(l, new Map([['A1', model(HERE)], ['B1', model(AWAY)]]), positionsFor(ROWS, l), new Map([['S1', model(AWAY)]]))
    expect(s.seats[1]).toMatchObject({ standing: 'used', fit: { say: 'fits' }, position: { stream: 'S~oB', from: 'S1', dx: 50 } })
    expect([...s.moves.keys()]).toEqual(['S~oB'])
  })
  it('that came in its place already: it is not moved twice', () => {
    const l = [d('A1', 'A'), d('B1', 'S~oB')], s = seatsOf(l, new Map([['A1', model(HERE)], ['B1', model(HERE)]]), positionsFor(ROWS, l), new Map([['S1', model(AWAY)]]))
    expect([s.seats[1].standing, s.moves.size]).toEqual(['mended', 0])
  })
  it('somewhere else: it is asked, and not applied', () => {
    const l = [d('A1', 'A'), d('B1', 'S~oB')], s = seatsOf(l, new Map([['A1', model(HERE)], ['B1', model(put(HERE, { dx: 400 }))]]), positionsFor(ROWS, l), new Map([['S1', model(AWAY)]]))
    expect([s.seats[1].standing, s.moves.size]).toEqual(['ask', 0])
  })
  it('chosen: it is a new version, and the earlier correction is proposed to it', () => {
    const l = [d('A1', 'A'), d('S2', 'S', 'B1')], s = seatsOf(l, new Map([['A1', model(HERE)], ['S2', model(AWAY)]]), positionsFor(ROWS, l), new Map([['S1', model(AWAY)]]))
    expect(s.seats[1]).toMatchObject({ standing: 'used', position: { stream: 'S', from: 'S1' } })
    // Placed by hand while it was an option: it is the same file, and nobody is asked twice.
    const mine = positionsFor([...ROWS, row({ stream: 'S~oB', from: 'B1', dx: 7 })], l).get('S')
    expect(mine).toMatchObject({ dx: 7, from: 'S2' })
    // Until somebody says it of the version itself.
    expect(positionsFor([row({ stream: 'S', from: 'S2', dx: 9 }), row({ stream: 'S~oB', from: 'B1', dx: 7 })], l).get('S')).toMatchObject({ dx: 9 })
  })
  it('without options nothing changes', () => {
    expect([...positionsFor(ROWS, [d('S1', 'S'), d('A1', 'A')])]).toEqual([...positionsFor(ROWS, [])])
  })
})
