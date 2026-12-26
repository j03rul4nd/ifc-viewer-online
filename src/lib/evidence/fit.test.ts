// @vitest-environment node
// Two files of one building, and everything that can be wrong with the second:
// what each one has to say was written before trying it.
import { describe, expect, it } from 'vitest'
import type { ReadFile } from '../workspace/round-clash/read'
import { fitAll, fitOf, placed, scaleOf, type FitFile, type Placing } from './fit'
import { fitFactsOf, footprint, type Declared, type Mark } from './fit-read'

const N: Placing = { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }, SAID: Declared = { unitName: 'METRE', toMetres: 1, mapConversion: null, site: null, trueNorthDeg: null, grid: [] }
const mark = (k: string, x: number, y: number, z: number, l: number, w: number, h: number, a = 0): Mark => ({ k, x, y, z, l, w, h, a })
const H = [0, 3.4, 6.6, 9.8], X = [0, 5.2, 10.9, 15.3, 21.7, 28.4], Y = [0, 6.1, 10.4, 17.8]
function fileOf(marks: Mark[], heights = H, o: Partial<FitFile> = {}): FitFile {
  const t = new Array<number>(90).fill(0), b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (const m of marks) { if (m.l > 3 * m.w) t[Math.round(m.a) % 90] += m.l; const c = Math.abs(Math.cos(m.a * Math.PI / 180)), s = Math.abs(Math.sin(m.a * Math.PI / 180)), hx = (m.l * c + m.w * s) / 2, hy = (m.l * s + m.w * c) / 2; [m.x - hx, m.y - hy, m.z - m.h / 2, m.x + hx, m.y + hy, m.z + m.h / 2].forEach((v, k) => { b[k] = k < 3 ? Math.min(b[k], v) : Math.max(b[k], v) }) }
  return { v: 1, marks, box: b as FitFile['box'], lost: [], elements: marks.length, turned: t, said: SAID, heights, ...o }
}
const posts = (h: number[], w = 0.4): Mark[] => h.flatMap((z) => X.flatMap((x) => Y.map((y) => mark('column', x, y, z + 1.5, w, w, 3))))
const walls = (h: number[], off = 0): Mark[] => h.flatMap((z) => [...Y.map((y) => mark('wall', 14.2, y + off, z + 1.4, 28.4, 0.2, 2.8)), ...X.map((x) => mark('wall', x + off, 8.9, z + 1.4, 17.8, 0.2, 2.8, 90)), ...X.slice(1).map((x, i) => mark('wall', x - 1.3 - i * 0.17, 3, z + 1.4, 3.1 + i * 0.2, 0.1, 2.8, 90))])
const ARC = fileOf([...posts(H, 0.5), ...walls(H)]), STR = fileOf([...posts(H), ...H.map((z) => mark('slab', 14.2, 8.9, z - 0.15, 28.9, 18.3, 0.3))]), MEP = fileOf([], H, { box: [1, 1, 0.3, 27, 16, 12], elements: 900, turned: Array.from({ length: 90 }, (_, i) => (i ? 0 : 700)) })
const put = (f: FitFile, p: Placing): FitFile => { const g = fileOf(f.marks.map((m) => { const [x, y] = placed(p, m.x, m.y); return { ...m, x, y, z: m.z + p.dz, a: (((m.a + p.turnDeg) % 180) + 180) % 180 } }), f.heights.map((z) => z + p.dz), { said: f.said }); if (f.marks.length) return g; const q = [[0, 1], [3, 1], [0, 4], [3, 4]].map(([i, j]) => placed(p, f.box![i], f.box![j])); return { ...f, heights: g.heights, turned: f.turned.map((_, i) => f.turned[(((i - Math.round(p.turnDeg)) % 90) + 90) % 90]), box: [Math.min(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), f.box![2] + p.dz, Math.max(...q.map((v) => v[0])), Math.max(...q.map((v) => v[1])), f.box![5] + p.dz] } }
/** What is proposed takes every post back to where it was, within a centimetre. */
const undoes = (was: FitFile, now: FitFile, m: Placing | null): void => { expect(m).not.toBeNull(); now.marks.forEach((k, i) => { const [x, y] = placed(m!, k.x, k.y); expect(Math.hypot(x - was.marks[i].x, y - was.marks[i].y, k.z + m!.dz - was.marks[i].z)).toBeLessThan(0.02) }) }

describe('a second file of the same building', () => {
  it('fits, with two proofs and one of them of what is drawn', () => {
    expect(fitOf(ARC, STR)).toEqual({ say: 'fits', move: null, proofs: ['columns', 'floors'] })
    // The same drawing without a height to compare is one proof only.
    expect(fitOf(ARC, { ...STR, heights: [] })).toMatchObject({ say: 'unknown', likely: true })
  })
  it('all its floors a little lower is told, and never taken as good', () => {
    const low = fitOf(ARC, put(STR, { dx: 0, dy: 0, dz: -0.12, turnDeg: 0, pivot: [0, 0] })); expect(low).toMatchObject({ say: 'unknown', move: null }); expect(low.floors).toBeCloseTo(-0.12)
  })
  it('says how far, how much and which way when it does not, and what would bring it back', () => {
    for (const [p, say] of [[{ ...N, dx: 3 }, 'moved'], [{ ...N, dx: 0.12, dy: -0.05 }, 'moved'], [{ ...N, turnDeg: 12 }, 'turned'], [{ ...N, turnDeg: 90, pivot: [300, 12] as [number, number] }, 'apart'], [{ ...N, dx: 1000, dy: 663 }, 'apart'], [{ ...N, dz: -165.84 }, 'height'], [{ ...N, dx: 431250.123, dy: 4582100.456 }, 'apart']] as Array<[Placing, string]>) {
      const now = put(STR, p), f = fitOf(ARC, now); expect([p, f.say]).toEqual([p, say]); undoes(STR, now, f.move); expect(f.proofs.length).toBeGreaterThan(1)
    }
    expect(fitOf(ARC, put(STR, { ...N, dx: 1000, dy: 663 })).far).toBeCloseTo(Math.hypot(1000 - 28.9, 663 - 18.3), 0)
    expect(fitOf(ARC, put(STR, { ...N, turnDeg: 12 })).turn).toBeCloseTo(12, 1)
  })
  it('12 cm lower and with its posts on the others: it fits, and its floors are asked', () => { const f = fitOf(ARC, put(STR, { ...N, dz: -0.12 })); expect([f.say, f.floors]).toEqual(['unknown', expect.closeTo(-0.12, 6)]); expect(fitOf({ ...ARC, said: { ...SAID, site: { lat: null, lon: null, elevation: null, location: [120, 40, 0] } } }, { ...put(STR, { ...N, dz: -0.12 }), said: { ...SAID, site: { lat: null, lon: null, elevation: null, location: [120, 40, 0] } } })).toMatchObject({ say: 'fits', move: null, floors: expect.closeTo(-0.12, 6) }) })
  it('in millimetres that say they are metres: another size, and no move is offered', () => {
    const big = fileOf(STR.marks.map((m) => ({ ...m, x: m.x * 1000, y: m.y * 1000, z: m.z * 1000, l: m.l * 1000, w: m.w * 1000, h: m.h * 1000 })), H.map((z) => z * 1000))
    expect(fitOf(ARC, big)).toMatchObject({ say: 'units', times: 1000, who: 'b', move: null }); expect(fitOf(big, ARC)).toMatchObject({ say: 'units', times: 1000, who: 'a' })
    const feet = fileOf(STR.marks.map((m) => ({ ...m, x: m.x / 304.8, y: m.y / 304.8, z: m.z / 304.8, l: m.l / 304.8, w: m.w / 304.8, h: m.h / 304.8 })), H.map((z) => z / 304.8)); expect(fitOf(ARC, feet)).toMatchObject({ say: 'units', times: 1 / 304.8 })
  })
  it('one of pipes has no walls to compare: it is not known, and nothing is against it', () => {
    expect(fitOf(ARC, MEP)).toEqual({ say: 'unknown', move: null, proofs: ['floors', 'turn'], likely: true })
    expect(fitOf(ARC, put(MEP, { ...N, turnDeg: 12 }))).toMatchObject({ say: 'turned', move: null, turn: 12 }); expect(fitOf(ARC, put(MEP, { ...N, dx: 900 }))).toMatchObject({ say: 'apart', move: null })
  })
  it('a building away, with only its lines in common: it is found too, and never one that has nothing in common', () => {
    // Its posts are not drawn in the other: only walls say it.
    const W = fileOf(walls(H)), now = put(W, { ...N, dx: 1000, dy: 663 }), f = fitOf(ARC, now)
    expect(f.say).toBe('apart'); undoes(W, now, f.move)
    const far = put(fileOf([mark('wall', 5, 0, 1.4, 10, 0.2, 2.8), mark('wall', 5, 7.3, 1.4, 10, 0.2, 2.8)]), { ...N, dx: 1200 }); expect(fitOf(ARC, far).move ?? null).toBeNull()
  })
  it('one in the coordinates of the map and the other around its zero, that says where it is', () => {
    const arc = { ...fileOf(walls(H)), said: { ...SAID, mapConversion: { eastings: 431250, northings: 4582100, height: 0, xAxisAbscissa: Math.cos(0.3), xAxisOrdinate: Math.sin(0.3), scale: 1, crs: 'EPSG:25831' } } }, mep = put(MEP, { ...N, dx: 431250, dy: 4582100, turnDeg: (0.3 * 180) / Math.PI }), f = fitOf(arc, mep)
    expect([f.say, f.proofs]).toEqual(['apart', ['said']]); const [x, y] = placed(f.move!, ...placed({ ...N, dx: 431250, dy: 4582100, turnDeg: (0.3 * 180) / Math.PI }, 5, 7)); expect([x, y]).toEqual([expect.closeTo(5, 2), expect.closeTo(7, 2)])
  })
})
describe('what must not be said', () => {
  const other = fileOf([0, 3.9, 7.1].flatMap((z) => [...[0, 4.3, 9.9, 13.1, 19.6].flatMap((x) => [0, 7.7, 12.2].map((y) => mark('column', x, y, z + 1.5, 0.3, 0.3, 3))), ...[0, 2.9, 7.7, 12.2].map((y) => mark('wall', 9.8, y, z + 1.4, 19.6, 0.15, 2.8)), ...[0, 4.3, 6.6, 9.9, 16.2, 19.6].map((x) => mark('wall', x, 6.1, z + 1.4, 12.2, 0.15, 2.8, 90))]), [0, 3.9, 7.1])
  it('two buildings that have nothing to do with each other are not joined, and nothing is proposed', () => { for (const [a, b] of [[ARC, other], [other, ARC], [STR, other]]) expect(fitOf(a, b)).toMatchObject({ say: 'unknown', move: null }); expect(fitOf(ARC, other).likely).toBeUndefined() })
  it('posts all at one distance: one bay further is nearly as good, and it is not told as a move', () => { const g = (n: number): FitFile => fileOf(range(n).flatMap((i) => range(n).map((j) => mark('column', i * 6, j * 6, 1.5, 0.4, 0.4, 3))), [0]); expect(fitOf(g(16), put(g(16), { ...N, dx: 6 })).say).not.toBe('moved') })
  it('of two that do not agree, the one out of place is the one that is alone', () => {
    // The pipes run as the structure and say the same place; the architecture is turned, and only the structure can tell by how much.
    const at = { ...SAID, site: { lat: null, lon: null, elevation: null, location: [120, 40, 0] as [number, number, number] } }, mep = { ...fileOf(walls(H).map((m) => ({ ...m, x: m.x + 0.37, y: m.y * 0.9 + 1.13, l: m.l * 0.83 }))), said: at, elements: 5000 }, arc = put({ ...ARC, said: at }, { ...N, turnDeg: 12 }), r = fitAll([arc, mep, { ...STR, said: at }])
    expect(r.each[0]).toMatchObject({ say: 'turned', with: 2 }); undoes(ARC, arc, r.each[0].move); expect(r.each[2].say).not.toBe('turned')
  })
  it('the order in which they come changes nothing', () => {
    const l = [ARC, STR, put(STR, { ...N, dx: 3 }), MEP, other], say = (o: number[]): string[] => { const r = fitAll(o.map((i) => l[i])); return o.map((i, k) => [i, `${i} ${r.each[k].say}`] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]) }
    const one = say([0, 1, 2, 3, 4]); expect(one).toEqual(['0 fits', '1 fits', '2 moved', '3 unknown', '4 unknown']); for (const o of [[4, 3, 2, 1, 0], [2, 0, 4, 1, 3], [1, 3, 0, 2, 4]]) expect(say(o)).toEqual(one)
  })
})
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
describe('what is read of a file', () => {
  const box = (at: number[], size: number[], c = 'IFCWALL', turn = 0): { at: number[]; size: number[]; c: string; turn: number } => ({ at, size, c, turn })
  /** Boxes in IFC axes, given to the reader as it gives them: x, z, −y. */
  const read = (l: ReturnType<typeof box>[]): ReadFile => { const positions: number[] = [], offsets = [0], origins: number[] = []; for (const b of l) { const q = range(8).map((i) => { const x = i & 1 ? b.size[0] : 0, y = i & 2 ? b.size[1] : 0, r = (b.turn * Math.PI) / 180; return [x * Math.cos(r) - y * Math.sin(r), i & 4 ? b.size[2] : 0, -(x * Math.sin(r) + y * Math.cos(r))] }); for (let i = 0; i < 8; i++) for (const j of [i, (i + 1) % 8, (i + 2) % 8]) positions.push(...q[j]); offsets.push(positions.length); origins.push(b.at[0], b.at[2], -b.at[1]) } return { elements: l.map((b, i) => ({ g: `g${i}`, n: `n${i}`, c: b.c, t: '', s: '', z: null, group: -1 })), positions: Float32Array.from(positions), offsets: Uint32Array.from(offsets), origins: Float64Array.from(origins), noShape: [] } }
  it('the sides, the turn and the middle of each piece', () => {
    expect(footprint([0, 0, 4, 0, 4, 1, 0, 1])).toMatchObject({ x: 2, y: 0.5, l: 4, w: 1, a: 0 })
    const f = fitFactsOf(read([box([431250, 4582100, 10], [5, 0.2, 3], 'IFCWALL', 30), box([431255, 4582100, 10], [0.4, 0.4, 3], 'IFCCOLUMN')]), SAID)
    expect(f.marks[0]).toMatchObject({ k: 'wall', l: expect.closeTo(5, 2), w: expect.closeTo(0.2, 2), h: 3, a: expect.closeTo(30, 1), z: 11.5 }); expect(f.marks[1]).toMatchObject({ k: 'column', x: expect.closeTo(431255.2, 2) }); expect(f.turned[30]).toBeCloseTo(5, 1)
  })
  it('one lost 5 km away does not make the building bigger, and it is told', () => {
    const f = fitFactsOf(read([...range(40).map((i) => box([i, 0, 0], [0.5, 0.2, 3])), box([5000, 0, 0], [1, 1, 1], 'IFCFURNITURE')]), SAID)
    expect(f.lost).toEqual([{ g: 'g40', n: 'n40', c: 'IFCFURNITURE', far: expect.closeTo(4961, -1) }]); expect(f.box![3]).toBeLessThan(41)
    // Two halves far apart are two buildings, not one lost.
    expect(fitFactsOf(read([...range(20).map((i) => box([i, 0, 0], [0.5, 0.2, 3])), ...range(20).map((i) => box([5000 + i, 0, 0], [0.5, 0.2, 3]))]), SAID).lost).toEqual([])
  })
})

describe('the same thing, of another size', () => {
  const box = (...b: number[]): FitFile => fileOf([], H, { box: b.map((v) => Math.round(v * 1000) / 1000) as FitFile['box'] }), was = box(1.234, 1, 0.3, 13.571, 9.2, 5.75), by = (n: number): FitFile => box(...[1.234, 1, 0.3, 13.571, 9.2, 5.75].map((v) => v * n))
  it('says the unit, also when it is so small that it is kept with two figures', () => {
    expect([0.001, 0.0254, 0.1, 1 / 3.2808, 3.2808, 1000].map((n) => scaleOf(was, by(n))! / n)).toEqual([1, 1, 1, 1, 1, 1].map(() => expect.closeTo(1, 2)))
    expect(scaleOf(by(0.001), was)).toBeCloseTo(1000, 6)
  })
  it('one that grew, or is a little bigger, is not of another unit', () => { expect(scaleOf(was, box(1.234, 1, 0.3, 26, 9.2, 5.75))).toBeNull(); expect(scaleOf(was, by(1.2))).toBeNull(); expect(scaleOf(was, was)).toBeNull() })
})
