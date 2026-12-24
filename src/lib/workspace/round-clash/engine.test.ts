// The files of a project, read and crossed: small boxes by hand, and the real F8 models.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { IfcAPI } from 'web-ifc'
import { describe, expect, it } from 'vitest'
import { lengthUnitScale } from '../../ifc-far-coordinates'
import { causesOf } from './causes'
import { cross, type CrossSide } from './cross'
import { readFile, TooBig, type ReadElement, type ReadFile } from './read'

type V3 = [number, number, number]
interface Box extends Partial<ReadElement> { at: V3; size: V3 }
/** Boxes in scene axes (y up): `at` is the lowest corner. */
function file(boxes: Box[]): ReadFile {
  const positions: number[] = [], offsets = [0], origins: number[] = []
  const F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
  for (const b of boxes) {
    const p = (i: number): number[] => [i & 1 ? b.size[0] : 0, i & 2 ? b.size[1] : 0, i & 4 ? b.size[2] : 0]
    for (const f of F) for (const i of [f[0], f[1], f[2], f[0], f[2], f[3]]) positions.push(...p(i))
    offsets.push(positions.length); origins.push(...b.at)
  }
  return { elements: boxes.map(({ at: _a, size: _s, ...e }, i) => ({ g: `g${i}`, n: `n${i}`, c: 'IFCBEAM', t: '', s: '', z: null, group: -1, ...e })), positions: Float32Array.from(positions), offsets: Uint32Array.from(offsets), origins: Float64Array.from(origins), noShape: [] }
}
const sides = (...f: ReadFile[]): CrossSide[] => f.map((x, d) => ({ d, stream: 'ASM'[d], file: x }))
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const col = (at: V3, o: Partial<Box> = {}): Box => ({ c: 'IFCCOLUMN', at, size: [0.4, 3, 0.4], ...o })

describe('crossing the files', () => {
  it('two that cross; not two that touch, nor less than a centimetre', () => {
    const wall: Box = { c: 'IFCWALL', at: [0, 0, 0], size: [5, 3, 0.2] }, duct = (z: number): Box => ({ c: 'IFCDUCTSEGMENT', at: [1, 1, z], size: [0.3, 0.3, 1] })
    expect(cross(sides(file([wall]), file([duct(0.1)]))).clashes).toMatchObject([{ kind: 'hard', depth: 0.1, a: { d: 0 }, b: { d: 1 } }])
    expect(cross(sides(file([wall]), file([duct(0.2)]))).clashes).toEqual([])
    expect(cross(sides(file([wall]), file([duct(0.195)]))).clashes).toEqual([])
  })
  it('says where in the file’s own axes, with map coordinates and to the millimetre', () => {
    const far: V3 = [431_250.123, 50, -4_582_100.456], at = (x: number, y: number, z: number): V3 => [far[0] + x, far[1] + y, far[2] + z]
    const wall: Box = { c: 'IFCWALL', at: at(0, 0, 0), size: [5, 3, 0.2] }
    const [c] = cross(sides(file([wall]), file([{ c: 'IFCDUCTSEGMENT', at: at(1, 1, 0.18), size: [0.3, 0.3, 1] }]))).clashes
    expect(c.depth).toBe(0.02)
    expect(c.at[0]).toBeGreaterThan(431_251); expect(c.at[0]).toBeLessThan(431_252)
    expect(c.at[1]).toBeLessThan(4_582_100.456); expect(c.at[1]).toBeGreaterThan(4_582_100.2); expect(c.at[2]).toBeGreaterThan(50.9)
    expect(cross(sides(file([wall]), file([{ c: 'IFCDUCTSEGMENT', at: at(1, 1, 0.195), size: [0.3, 0.3, 1] }]))).clashes).toEqual([])
  })
  it('copies are looked for inside each model; inside a model nothing else is', () => {
    const r = cross(sides(file([col([0, 0, 0]), col([0, 0, 0]), { c: 'IFCWALL', at: [-1, 0, 0], size: [5, 3, 0.2] }])))
    expect(r.clashes).toMatchObject([{ kind: 'duplicate', a: { g: 'g0' }, b: { g: 'g1' } }]); expect(r.clashes[0].depth).toBeUndefined()
  })
  it('the same column in two models is one column; 5 cm away, two', () => {
    const one = (dx: number) => cross(sides(file([col([0, 0, 0])]), file([col([dx, 0, 0], { size: [0.4, 3.3, 0.4] })])))
    expect(one(0)).toMatchObject({ clashes: [], byDesign: { twice: 1 } }); expect(one(0.02).clashes).toEqual([])
    expect(one(0.05).clashes).toHaveLength(1)
    // Lined with plaster: still the same one.
    expect(cross(sides(file([col([-0.05, 0, -0.05], { size: [0.5, 3, 0.5] })]), file([col([0, 0, 0])]))).byDesign).toEqual({ twice: 1 })
  })
  it('a beam that rests on the engineer’s column does not clash with the architect’s one', () => {
    const lined = col([-0.05, 0, -0.05], { size: [0.5, 3, 0.5] }), b: Box = { at: [0.2, 2.5, 0.05], size: [5, 0.5, 0.3] }
    expect(cross(sides(file([lined]), file([col([0, 0, 0]), b])))).toMatchObject({ clashes: [], byDesign: { twice: 2 } })
    // Without its twin there is no joint to speak of.
    expect(cross(sides(file([lined]), file([b]))).clashes).toHaveLength(1)
  })
  it('a wall across another one is not the same wall', () => {
    expect(cross(sides(file([{ c: 'IFCWALL', at: [0, 0, 0], size: [5, 3, 0.2] }]), file([{ c: 'IFCWALL', at: [2, 0, -2], size: [0.2, 3, 5] }]))).clashes).toHaveLength(1)
  })
  it('made to be inside: a socket in a wall, a ceiling on a slab. A duct through a ceiling is not', () => {
    const wall: Box = { c: 'IFCWALL', at: [0, 0, 0], size: [5, 3, 0.2] }, ceiling: Box = { c: 'IFCCOVERING', at: [0, 2.9, 0], size: [5, 0.1, 5] }
    expect(cross(sides(file([wall]), file([{ c: 'IFCOUTLET', at: [1, 1, 0.15], size: [0.1, 0.1, 0.1] }])))).toMatchObject({ clashes: [], byDesign: { mounted: 1 } })
    const light = (y: number): Box => ({ c: 'IFCLIGHTFIXTURE', at: [1, y, 1], size: [0.1, 0.6, 1.2] }), b: Box = { at: [0, 3, 0], size: [5, 0.4, 5] }
    expect(cross(sides(file([b]), file([light(2.43)])))).toMatchObject({ clashes: [], byDesign: { mounted: 1 } }) // hung from the beam
    expect(cross(sides(file([b]), file([light(2.6)]))).clashes).toHaveLength(1)
    expect(cross(sides(file([ceiling]), file([{ c: 'IFCSLAB', at: [0, 2.95, 0], size: [5, 0.3, 5] }])))).toMatchObject({ clashes: [], byDesign: { covering: 1 } })
    expect(cross(sides(file([ceiling]), file([{ c: 'IFCDUCTSEGMENT', at: [1, 1, 1], size: [0.3, 4, 0.3] }]))).clashes).toHaveLength(1)
  })
  it('two models in different places are said to be apart', () => {
    expect(cross(sides(file([col([0, 0, 0])]), file([col([500, 0, 0])])))).toMatchObject({ clashes: [], apart: [[0, 1]] })
  })

  // A grid of columns that both draw, and beams that miss the columns by 10 cm when all is in place.
  const grid = (dx: number): ReadFile => file(range(20).map((i) => col([(i % 5) * 6 + dx, 0, Math.floor(i / 5) * 6], { g: `c${i}` })))
  it('a structure 30 cm away is one cause, proven by the columns both have', () => {
    const r = cross(sides(grid(0), grid(0.3)))
    expect(r.clashes).toHaveLength(20)
    expect(r.moved).toMatchObject([{ a: 0, b: 1, by: [0.3, 0, 0], twins: 20 }]); expect(r.moved[0].clashes).toHaveLength(20)
    expect(cross(sides(grid(0), grid(0))).moved).toEqual([])
  })
  it('if the crossings are still there without the shift, it is not the reason', () => {
    // The columns are 60 cm away and touch nothing; the ducts cross because they cross.
    const ducts: Box[] = range(10).map((i) => ({ c: 'IFCDUCTSEGMENT', g: `d${i}`, at: [i, 5, -2], size: [0.3, 0.3, 30] })), long: Box = { c: 'IFCBEAM', at: [-2, 5, 3], size: [40, 0.3, 0.3] }
    const add = (f: ReadFile, more: Box[]): ReadFile => { const m = file(more), n = f.positions.length; return { ...f, elements: [...f.elements, ...m.elements], positions: Float32Array.from([...f.positions, ...m.positions]), offsets: Uint32Array.from([...f.offsets, ...[...m.offsets].slice(1).map((x) => x + n)]), origins: Float64Array.from([...f.origins, ...m.origins]) } }
    const r = cross(sides(add(grid(0), [long]), add(grid(0.6), ducts)))
    expect(r.clashes).toHaveLength(10); expect(r.moved).toEqual([])
  })
})

describe('the real files of F8', () => {
  const dir = resolve(process.cwd(), 'tests/fixtures/revision/F8/b')
  const text = (stream: string): string => readFileSync(resolve(dir, `BCN-IVO-ZZ-XX-M3-${stream}-0001.ifc`), 'latin1')
  const read = async (stream: string, maxFloats?: number, change: (t: string) => string = (t) => t): Promise<ReadFile> => {
    const api = new IfcAPI(); await api.Init(undefined, true)
    const bytes = new Uint8Array(Buffer.from(change(text(stream)), 'latin1')), m = api.OpenModel(bytes)
    try { return readFile(api, m, lengthUnitScale(bytes), { maxFloats }) } finally { api.CloseModel(m) }
  }
  it('three disciplines: 299 crossings, 14 decisions', async () => {
    const list: CrossSide[] = []
    for (const [d, stream] of ['A', 'M', 'S'].entries()) list.push({ d, stream, file: await read(stream) })
    expect(list.map((s) => s.file.elements.length)).toEqual([130, 28, 213]); expect(list[2].file.elements.some((e) => e.s === 'Level 02' && e.z === 8.4)).toBe(true)
    const r = cross(list), causes = causesOf(r.clashes, list.map((s) => ({ deliveryId: s.stream, stream: s.stream, label: 'v1', fileName: '' })), r.moved)
    expect(r.clashes).toHaveLength(299); expect(causes).toHaveLength(14); expect(r.moved).toEqual([]); expect(r.apart).toEqual([])
    expect(causes.flatMap((c) => c.clashes).sort((p, q) => p - q)).toEqual(range(299))
    // The glass runs through the edge beams, on the three storeys.
    expect(causes[0]).toMatchObject({ kind: 'repeated', classes: ['IFCPLATE', 'IFCBEAM'], params: { n: 124, storeys: 3, where: 'height' } })
  })
  /** GlobalId, owner, name, description, type and place of an element: its shape comes next. */
  const HEAD = `\\((?:(?:'[^']*'|[^,']*),){6}`
  /** Without the shape of every element of some classes. */
  const bare = (...classes: string[]) => (t: string): string => t.replace(new RegExp(`^(#\\d+ ?= ?(?:${classes.join('|')})${HEAD})#\\d+`, 'gm'), '$1$$')
  const kinds = (f: ReadFile): Record<string, number> => f.noShape.reduce<Record<string, number>>((o, x) => ({ ...o, [x.c]: (o[x.c] ?? 0) + 1 }), {})
  it('nothing is missing in a normal model: a stair and a curtain wall are measured in their parts, and an opening in its wall', async () => {
    for (const s of ['A', 'M', 'S']) expect(kinds(await read(s)), s).toEqual({})
  })
  it('a panel without a shape is said, also inside a curtain wall, and the curtain wall is not said again', async () => {
    const f = await read('A', undefined, bare('IFCPLATE'))
    expect(kinds(f)).toEqual({ IFCPLATE: 102 }); expect(f.noShape.every((e) => /^[\w$]{22}$/.test(e.g))).toBe(true)
    // Directly in a storey, and in a stair.
    expect(kinds(await read('A', undefined, bare('IFCWALL', 'IFCSTAIRFLIGHT')))).toEqual({ IFCWALL: 17, IFCSTAIRFLIGHT: 3 })
  })
  it('a whole with no parts and no shape is said itself; one with a shape of its own speaks for its parts', async () => {
    const loose = (t: string): string => [...t.matchAll(/^(#\d+) ?= ?IFCSTAIR\(/gm)].reduce((x, [, id]) => x.replace(new RegExp(`^#\\d+ ?= ?IFCRELAGGREGATES\\([^(]*,${id},\\(.*$`, 'gm'), ''), t)
    expect(kinds(await read('A', undefined, (t) => bare('IFCSTAIRFLIGHT')(loose(t))))).toEqual({ IFCSTAIR: 3, IFCSTAIRFLIGHT: 3 })
    // The shape of a flight, given to the stairs.
    const shared = (t: string): string => { const shape = new RegExp(`IFCSTAIRFLIGHT${HEAD}(#\\d+)`).exec(t)![1]; return bare('IFCSTAIRFLIGHT')(t.replace(new RegExp(`^(#\\d+ ?= ?IFCSTAIR${HEAD})\\$`, 'gm'), `$1${shape}`)) }
    expect(kinds(await read('A', undefined, shared))).toEqual({})
  })
  it('with bars that do not fit, everything else is measured and the bars are said', async () => {
    const bars = (t: string): string => t.replace(/= ?IFCBEAM\(/g, '= IFCREINFORCINGBAR('), all = await read('S', undefined, bars), n = all.elements.filter((e) => e.c === 'IFCREINFORCINGBAR').length
    expect([n > 0, all.steel]).toEqual([true, undefined])
    const f = await read('S', all.positions.length - 1, bars)
    expect(new Set(f.steel).size).toBe(n); expect(f.elements).toHaveLength(all.elements.length - n); expect(f.elements.some((e) => e.c === 'IFCREINFORCINGBAR')).toBe(false); expect(f.noShape).toEqual(all.noShape)
    // Its walls and columns are where they were.
    const at = (x: ReadFile, g: string): number[] => { const i = x.elements.findIndex((e) => e.g === g); return [...x.origins.slice(i * 3, i * 3 + 3), x.offsets[i + 1] - x.offsets[i]] }, g = f.elements[f.elements.length - 1].g
    expect(at(f, g)).toEqual(at(all, g))
  })
  it('gives up on a file that does not fit, and says so', async () => { await expect(read('S', 5000)).rejects.toBeInstanceOf(TooBig) })
})
