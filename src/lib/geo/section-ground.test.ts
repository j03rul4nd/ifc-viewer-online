import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createSectionGround, crossings, cutFrame, earthFace, earthGrid, heightAt, lidFringe, putInGround, sheetOf, standingInGround, toneAt, type SheetSection } from './section-ground'

const cut = { point: new THREE.Vector3(0, 0, 0), normal: new THREE.Vector3(0, 0, 1) }
const frame = cutFrame(cut, { x: 0, z: 0 })!
const flat = (): number => 0
/** A section made of solid rectangles: [s0, y0, s1, y1]. */
const rects = (...list: Array<[number, number, number, number]>): SheetSection => ({
  edges: new Float32Array(list.flatMap(([a, b, c, d]) => [a, b, c, b, c, b, c, d, c, d, a, d, a, d, a, b])),
  fills: new Float32Array(list.flatMap(([a, b, c, d]) => [a, b, c, b, c, d, a, b, c, d, a, d])),
})
const box = rects([-10, -9, 10, -8], [-10, -2, 10, -1], [-10, -9, -9, -1], [9, -9, 10, -1])
const earthAt = (sections: SheetSection[], s: number, y: number, top = flat): boolean => {
  const g = earthGrid(sections, top)!
  return g.earth[Math.floor((y - g.y0) / g.cell) * g.w + Math.floor((s - g.s0) / g.cell)] === 1
}

describe('cut face of the ground', () => {
  it('stands on vertical planes only', () => {
    expect(frame.normal.z).toBeCloseTo(1)
    expect(cutFrame({ point: cut.point, normal: new THREE.Vector3(0, 1, 0) }, { x: 0, z: 0 })).toBeNull()
    expect(cutFrame({ point: cut.point, normal: new THREE.Vector3(0, 0.5, 1) }, { x: 0, z: 0 })).toBeNull()
  })

  it('leaves the rooms of a station open and fills over and beside it', () => {
    expect(earthAt([box], 0, -5)).toBe(false)
    expect(earthAt([box], 0, -0.7)).toBe(true)
    expect(earthAt([box], 10.3, -5)).toBe(true)
  })

  it('keeps a tunnel open that is cut along its length', () => {
    expect(earthAt([rects([-10, -9, 10, -8], [-10, -2, 10, -1])], 0, -5)).toBe(false)
  })

  it('fills under a slab that covers nothing', () => {
    expect(earthAt([rects([-10, -2, 10, -1], [30, -9, 31, -8])], 0, -5)).toBe(true)
  })

  it('takes a stratum of the file for earth, not for a room', async () => {
    const house = rects([-5, -3, 5, -2.8], [-5, -3, -4.8, 2], [4.8, -3, 5, 2], [-5, 2, 5, 2.2], [4.8, -8, 5, -3])
    // The section of a layer of ground whose top and side are of two colours: its outline, filled by nobody.
    const soil: SheetSection = { edges: rects([-12, -12, 12, -3.1]).edges, fills: new Float32Array() }
    expect(earthAt([house, soil], 0, -6)).toBe(false)
    expect(earthAt([house], 0, -6)).toBe(true)
    expect(earthAt([house], 0, -1)).toBe(false)
    const model = (hidden: number[], strata: number[]) => ({
      getItemsByVisibility: async (v: boolean) => v ? [1, 2, 3, 4].filter((i) => !hidden.includes(i)) : hidden,
      getItemsOfCategories: async ([is]: RegExp[]): Promise<Record<string, number[]>> => is.test('IFCGEOTECHNICALSTRATUM') && !is.test('IFCWALL') && !is.test('IFCEARTHWORKSFILL') ? { IFCGEOTECHNICALSTRATUM: strata } : {},
    })
    expect(await standingInGround(model([], []))).toBeUndefined()
    expect(await standingInGround(model([2], []))).toEqual([1, 3, 4])
    expect(await standingInGround(model([2], [4]))).toEqual([1, 3])
  })

  it('tells the gravel, the pipe and the earth behind a wall apart, each in its colour', async () => {
    const colours: Record<number, { r: number; g: number; b: number }> = { 90: { r: 115, g: 87, b: 59 }, 91: { r: 158, g: 156, b: 148 }, 92: { r: 199, g: 117, b: 46 }, 93: { r: 51, g: 33, b: 20 }, 94: { r: 1, g: 2, b: 3 } }
    const model = (fills: number[], hidden: number[] = []) => ({
      getItemsByVisibility: async (v: boolean) => v ? [1, 2, 3, 4].filter((i) => !hidden.includes(i)) : hidden,
      getItemsOfCategories: async ([is]: RegExp[]): Promise<Record<string, number[]>> => is.test('IFCEARTHWORKSFILL') ? { IFCEARTHWORKSFILL: fills } : is.test('IFCPIPESEGMENT') ? { IFCPIPESEGMENT: [3] } : {},
      getGlobalTranformsIdsOfItems: async (ids: number[]) => ids.map((i) => i + 500),
      getGlobalTransforms: async (ids: number[]) => new Map(ids.map((i) => [i, { itemId: i - 500 }])),
      // The wall is 4, and the pipe has its holes in a second colour.
      getSamples: async () => new Map([[1, 504, 94], [2, 503, 92], [3, 503, 93], [4, 502, 91], [5, 501, 90]].map(([k, item, material]) => [k, { item, material }])),
      getMaterials: async (ids: number[]) => new Map(ids.map((i) => [i, colours[i]])),
    })
    const said = async (m: ReturnType<typeof model>): Promise<Array<[string, number[]]>> => (await putInGround(m)).map((p) => [p.colour.getHexString(), p.ids])
    // The pipe last, over the gravel it lies in, and once.
    expect(await said(model([1, 2]))).toEqual([['73573b', [1]], ['9e9c94', [2]], ['c7752e', [3]]])
    expect(await said(model([1, 2], [1]))).toEqual([['9e9c94', [2]], ['c7752e', [3]]])
    expect(await said(model([]))).toEqual([])
    const grey = new THREE.Color('#9e9c94')
    // Drawn over the one tone of the model, and never taken for a floor or a roof of a room.
    const scene = new THREE.Scene(), wall = rects([-1, -5, 0, 0]), gravel = { ...rects([0, -5, 1, 0]), colour: grey }
    const g = createSectionGround({ scene, streetProfile: () => flat, sections: async () => [wall, gravel], focus: () => ({ x: 0, z: 0, low: -5 }) })
    for (let i = 0; i < 3; i++) g.update([cut], 'a', { glow: 0, cap: '#554c44' })
    await new Promise((r) => setTimeout(r, 0))
    const caps: THREE.Mesh[] = []; scene.traverse((o) => { if (o.name === 'section-part' || o.name === 'section-cap') caps.push(o as THREE.Mesh) })
    expect(caps.map((m) => m.name)).toEqual(['section-cap', 'section-part'])
    expect(caps[1].renderOrder).toBeGreaterThan(caps[0].renderOrder)
    expect((caps[1].material as THREE.MeshBasicMaterial).color.getHex()).toBe(grey.getHex())
  })

  it('closes the slit between the lid of an opening and the ground, and no more', () => {
    const slope = (s: number): number => s * 0.8
    // A lid 0.1 over the ground, from s = -2 to 4, cut by the plane.
    const lid = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-2, -1.5, -3, 4, 3.3, -3, 1, 0.9, 3], 3))
    const m = lidFringe(frame, crossings(lid.attributes.position as THREE.BufferAttribute, null, new THREE.Matrix4(), frame), slope)!
    const p = m.geometry.attributes.position
    expect(p.count).toBe(6)
    for (let i = 0; i < p.count; i++) {
      const over = p.getY(i) - slope((p.getX(i) - frame.origin.x) * frame.along.x)
      expect(over).toBeGreaterThan(-0.15)
      expect(over).toBeLessThan(0.15)
      expect(p.getZ(i)).toBeGreaterThan(0)
    }
    expect((m.material as THREE.Material).colorWrite).toBe(false)
    expect(lidFringe(frame, [], slope)).toBeNull()
  })

  it('ends at the street line and at a flat bottom', () => {
    const slope = (s: number): number => s * 0.01
    const g = earthFace(frame, earthGrid([box], slope), slope, -100), p = g.attributes.position, uv = g.attributes.uv
    let low = Infinity
    for (let i = 0; i < p.count; i++) {
      low = Math.min(low, p.getY(i))
      expect(p.getY(i)).toBeLessThanOrEqual(slope(uv.getX(i)) + 1e-3)
    }
    expect(low).toBeCloseTo(-100, 1)
    // It reaches past the models on both sides, well over what a view shows.
    g.computeBoundingBox()
    expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeGreaterThan(8000)
  })

  it('reads the height of the street where the plane crosses it', () => {
    const road = new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2)
    const at = new THREE.Matrix4().makeTranslation(0, -3, 0)
    const line = crossings(road.attributes.position as THREE.BufferAttribute, road.index, at, frame, 1)
    expect(heightAt(line, 4)).toBeCloseTo(-3)
    expect(heightAt(line, 40)).toBeNull()
  })

  it('takes the hole of a tunnel cut across out of its fill', () => {
    const ring = (r: number): number[] => [[-r, -r], [r, -r], [r, r], [-r, r]].flatMap(([x, y]) => [x, y, 0])
    // As the engine gives it: both outlines of one solid, their points mixed, each filled by itself.
    const a = ring(3), b = ring(2), at = (l: number[], i: number): number[] => l.slice(i * 3, i * 3 + 3)
    const buffer = new Float32Array([0, 1, 2, 3].flatMap((i) => [...at(a, i), ...at(b, i)]))
    const sheet = sheetOf({ buffer, index: 8, fillsIndices: [0, 2, 4, 0, 4, 6, 1, 3, 5, 1, 5, 7] }, new THREE.Matrix4(), frame)
    let area = 0
    const f = sheet.fills
    for (let i = 0; i < f.length; i += 6) area += Math.abs((f[i + 2] - f[i]) * (f[i + 5] - f[i + 1]) - (f[i + 4] - f[i]) * (f[i + 3] - f[i + 1])) / 2
    expect(area).toBeCloseTo(36 - 16)
  })

  it('has quiet tones', () => {
    const hsl = { h: 0, s: 0, l: 0 }
    for (const d of [0, 1, 5, 12, 30, 200]) { toneAt(d).getHSL(hsl, THREE.SRGBColorSpace); expect(hsl.s).toBeLessThan(0.3) }
  })
})

describe('its life', () => {
  it('asks nothing without a section, waits for the plane to rest, and goes away with it', async () => {
    const scene = new THREE.Scene()
    let asked = 0
    const face = createSectionGround({ scene, streetProfile: () => flat, sections: async () => { asked++; return [box] }, focus: () => ({ x: 0, z: 0, low: -9 }) })
    const look = { glow: 0, cap: '#4B443D' }
    face.update([], 'a', look)
    face.update([{ point: cut.point, normal: new THREE.Vector3(0, 1, 0) }], 'a', look)
    expect(asked).toBe(0)
    face.update([cut], 'a', look)
    expect(asked).toBe(0)
    face.update([cut], 'a', look)
    face.update([cut], 'a', look)
    await new Promise((r) => setTimeout(r, 0))
    expect(asked).toBe(1)
    expect(scene.children).toHaveLength(1)
    face.update([], 'a', look)
    expect(scene.children).toHaveLength(0)
  })
})
