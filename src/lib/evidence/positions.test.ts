// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { placed, type FitFile, type Placing } from './fit'
import type { Mark } from './fit-read'
import { frameAt } from './frame'
import { movedFrame, placedFacts, placedModel, positionsOf, sameZero, standingOf, type Position } from './positions'
import type { Row } from './rows'
import type { SiteModel } from './store'

const N: Placing = { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }, H = [0, 3.4, 6.6], X = [0, 5.2, 10.9, 15.3, 21.7], Y = [0, 6.1, 10.4, 17.8]
const marks: Mark[] = H.flatMap((z) => X.flatMap((x) => Y.map((y) => ({ k: 'column', x, y, z: z + 1.5, l: 0.4, w: 0.4, h: 3, a: 0 })))), base: FitFile = { v: 1, marks, box: [-0.2, -0.2, 0, 21.9, 18, 9.6], lost: [], elements: 60, turned: new Array<number>(90).fill(0), heights: H, said: { unitName: 'METRE', toMetres: 1, mapConversion: null, site: null, trueNorthDeg: null, grid: [] } }
const put = (f: FitFile, p: Placing): FitFile => ({ ...f, ...placedFacts(f, p), heights: f.heights.map((z) => z + p.dz) }), pos = (o: Partial<Position> = {}): Position => ({ ...N, stream: 'S', from: 'v1', why: 'x', ...o })
const wrong: Placing = { ...N, dx: 3, dy: -1, turnDeg: 12, pivot: [10, 9] }, back: Placing = { dx: -3, dy: 1, dz: 0, turnDeg: -12, pivot: [13, 8] }

describe('a correction and the version that comes after', () => {
  it('goes to the one it was said of, and to the next one that has the same mistake', () => {
    expect(put(put(base, wrong), back).marks.every((m, i) => Math.hypot(m.x - marks[i].x, m.y - marks[i].y) < 1e-6)).toBe(true)
    expect(standingOf(pos(back), { id: 'v1', facts: null }, null, [])).toBe('used')
    expect(standingOf(pos(back), { id: 'v2', facts: put(base, wrong) }, null, [base])).toBe('used')
  })
  it('one that comes mended is not moved twice', () => { expect(standingOf(pos(back), { id: 'v2', facts: base }, put(base, wrong), [base])).toBe('mended') })
  it('one that is wrong in another way is asked, and so is one that cannot be compared', () => {
    expect(standingOf(pos(back), { id: 'v2', facts: put(base, { ...wrong, dx: 40 }) }, put(base, wrong), [base])).toBe('ask'); expect(standingOf(pos(back), { id: 'v2', facts: null }, null, [base])).toBe('ask')
  })
  it('pipes: with the same sides as before it is the same zero; moved, it is not', () => {
    const mep: FitFile = { ...base, marks: [] }, grown: FitFile = { ...mep, box: [-0.2, -0.2, 0, 21.9, 25, 9.6] }
    expect([sameZero(mep, grown), sameZero(mep, put(mep, { ...N, dx: 90 })), standingOf(pos({ dx: 3 }), { id: 'v2', facts: grown }, mep, [base])]).toEqual([true, false, 'used'])
  })
  it('“it is in its place” holds while the file is written around the same zero', () => { expect(standingOf(pos(), { id: 'v2', facts: base }, base, [])).toBe('used'); expect(standingOf(pos(), { id: 'v2', facts: put(base, { ...N, dx: 40 }) }, base, [])).toBe('ask') })
})
describe('the model that is moved', () => {
  it('its plan, its rooms and its floors go together, and the map does not go with them', () => {
    const m = { v: 1, storeys: [{ key: 'L', name: 'L', z: 1, n: 1 }], plans: [{ v: 1, storey: { key: 'L', name: 'L', z: 1 }, cut: 1.2, origin: [10, 20], lines: Float32Array.from([1, 2, 3, 4]), of: Uint16Array.from([0]), elements: [{ g: 'g', n: 'n', c: 'IFCWALL' }] }], rooms: [{ g: 'r', name: 'R', code: '', storey: 'L', ring: [11, 22, 13, 24, 11, 24] }], geo: { status: 'ok' } } as unknown as SiteModel, p = { dx: 3, dy: -1, dz: -0.12, turnDeg: 90, pivot: [5, 5] as [number, number] }, w = placedModel(m, p)
    const q = w.plans[0], ends = [[0, 1], [2, 3]].map(([i, j]) => [q.origin[0] + q.lines[i], q.origin[1] + q.lines[j]]); [[11, 22], [13, 24]].forEach(([x, y], i) => { const [a, b] = placed(p, x, y); expect(ends[i][0]).toBeCloseTo(a, 5); expect(ends[i][1]).toBeCloseTo(b, 5) })
    expect(w.rooms[0].ring.slice(0, 2)).toEqual(placed(p, 11, 22)); expect([w.storeys[0].z, q.storey.z, w.geo]).toEqual([0.88, 0.88, null]); expect(placedModel(m, N)).toBe(m); expect(m.plans[0].lines[0]).toBe(1)
  })
  it('a place of the world is on the same wall, moved or not', () => {
    const f = frameAt(41.39, 2.16, 25, { x: 10, y: 20 }, 1), p: Placing = { dx: 3, dy: -7, dz: 0, turnDeg: 12, pivot: [40, 5] }, g = movedFrame(f, p), w = f.toWorld({ x: 33, y: 44 })!, q = g.toPlan(w.lat, w.lon)!, [x, y] = placed(p, 33, 44)
    expect(q.x).toBeCloseTo(x, 4); expect(q.y).toBeCloseTo(y, 4); expect(g.toWorld(q)!.lat).toBeCloseTo(w.lat, 8); expect(g.toWorld(q)!.lon).toBeCloseTo(w.lon, 8)
    // North, drawn on the moved plan: one metre north in the world goes the way that northDeg says.
    const n = g.toPlan(w.lat + 1e-4, w.lon)!, deg = (Math.atan2(n.x - q.x, n.y - q.y) * 180) / Math.PI; expect(deg).toBeCloseTo(g.northDeg, 1)
  })
  it('what was undone does not count, and one that is broken is not read', () => {
    const row = (set: object, undone?: string): Row => ({ v: 1, id: 'po:S', projectId: 'p', kind: 'position', said: [{ id: 'a', at: '1', by: 'N', from: 'person', set, ...(undone ? { undone } : {}) }] }) as unknown as Row
    expect(positionsOf([row(pos({ dx: 3 }))]).get('S')?.dx).toBe(3); expect(positionsOf([row(pos({ dx: 3 }), '2')]).size).toBe(0); expect(positionsOf([row({ stream: 'S', dx: 'x' })]).size).toBe(0)
  })
})
