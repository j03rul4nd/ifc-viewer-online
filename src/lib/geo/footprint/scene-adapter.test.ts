import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { footprintFromObjects, withOrigin } from './scene-adapter'
import { footprintToMap } from './to-map'

const noYield = () => Promise.resolve()

/** A box slab w×d×0.3 m, world-translated to (tx, 0, tz). */
function slab(w: number, d: number, tx: number, tz: number, cls = 'IFCSLAB'): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d))
  m.position.set(tx, 0.15, tz)
  m.userData.ifcClass = cls
  return m
}

describe('scene-adapter', () => {
  it('UTM-scale coordinates keep the area within 1% (float64 re-centre)', async () => {
    // 606 m² slab at x ≈ 4.47e6 — Float32 directly would give ~610 m².
    const root = new THREE.Group()
    root.add(slab(30.3, 20, 4_470_123.37, 441_987.61))
    const r = await footprintFromObjects([root], { yieldFn: noYield })
    expect(r.footprint).not.toBeNull()
    expect(Math.abs(r.footprint!.areaM2 - 606) / 606).toBeLessThan(0.01)
    expect(r.originX).toBeCloseTo(4_470_123.37, 3)
    // Mapping adds the origin back: ring centre lands on the world centre.
    const pts: Array<{ x: number; z: number }> = []
    const toN = withOrigin((x: number, z: number) => { pts.push({ x, z }); return { x, y: z } }, r.originX, r.originZ)
    const mapped = footprintToMap(r.footprint, { center: { x: 0, y: 0, z: 0 }, size: { x: 1, y: 1, z: 1 } }, toN, 'building', 0)
    expect(mapped.method).not.toBe('aabb')
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length
    expect(Math.abs(cx - 4_470_123.37)).toBeLessThan(1)
  })

  it('instanced meshes are expanded per instance', async () => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 0.3, 10), new THREE.MeshBasicMaterial(), 2)
    im.userData.ifcClass = 'IFCSLAB'
    im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, 0))
    im.setMatrixAt(1, new THREE.Matrix4().makeTranslation(30, 0, 0))
    const r = await footprintFromObjects([im], { yieldFn: noYield })
    expect(Math.abs(r.footprint!.areaM2 - 200) / 200).toBeLessThan(0.03)
  })

  it('no geometry → null footprint → AABB fallback in footprintToMap', async () => {
    const r = await footprintFromObjects([new THREE.Group()], { yieldFn: noYield })
    expect(r.footprint).toBeNull()
    const m = footprintToMap(r.footprint, { center: { x: 0, y: 0, z: 0 }, size: { x: 4, y: 1, z: 2 } }, (x, z) => ({ x, y: z }), 'building', 0)
    expect(m.method).toBe('aabb')
  })

  it('large model: decimated to the cap, yields while copying, timed', async () => {
    const root = new THREE.Group()
    // ~1.2M triangle vertices of slabs on a 20×20 grid
    const g = new THREE.PlaneGeometry(10, 10, 32, 32).rotateX(-Math.PI / 2)
    for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
      const m = new THREE.Mesh(g)
      m.position.set(i * 10, 0, j * 10)
      m.userData.ifcClass = 'IFCSLAB'
      root.add(m)
    }
    let yields = 0
    const r = await footprintFromObjects([root], { maxVertices: 600_000, sliceMs: 4, yieldFn: async () => { yields++ } })
    expect(r.vertices).toBeLessThan(1_230_000 / 2)
    expect(yields).toBeGreaterThan(1)
    expect(Math.abs(r.footprint!.areaM2 - 40_000) / 40_000).toBeLessThan(0.02)
    console.info(`[scene-adapter] 1.23M-vertex model: ${r.vertices} copied, ${r.ms.toFixed(0)} ms, ${yields} yields`)
  })
})

describe('fragments geometry source (GPU meshes keep no vertices)', () => {
  // A 20 × 10 m slab as two triangles, 0.3 m thick top only.
  const slab = { positions: new Float32Array([0, 0, 0, 20, 0, 0, 20, 0, 10, 0, 0, 0, 20, 0, 10, 0, 0, 10]), indices: new Uint32Array([0, 1, 2, 3, 4, 5]) }
  const model = (over: Partial<{ cats: Record<string, number[]>; fail: boolean }> = {}) => ({
    getItemsOfCategories: async () => { if (over.fail) throw new Error('boom'); return over.cats ?? { IFCSLAB: [1] } },
    getItemsGeometry: async (ids: number[]) => ids.map(() => [slab]),
  })
  it('projects the plan from the fragments API', async () => {
    const { footprintFromFragments } = await import('./scene-adapter')
    const fp = await footprintFromFragments(model(), new THREE.Matrix4(), { yieldFn: async () => {} })
    expect(fp.footprint).not.toBeNull()
    expect(fp.footprint!.areaM2).toBeGreaterThan(180)
    expect(fp.footprint!.areaM2).toBeLessThan(220)
  })
  it('never throws: an API failure becomes a reason', async () => {
    const { footprintFromFragments } = await import('./scene-adapter')
    const fp = await footprintFromFragments(model({ fail: true }), null, { yieldFn: async () => {} })
    expect(fp.footprint).toBeNull()
    expect(fp.reason).toMatch(/boom/)
  })
  it('skips meshes whose position array was released after upload', async () => {
    const g = new THREE.BufferGeometry()
    const attr = new THREE.BufferAttribute(new Float32Array(9), 3)
    ;(attr as unknown as { array: unknown }).array = undefined
    g.setAttribute('position', attr)
    const fp = await footprintFromObjects([new THREE.Mesh(g)], { yieldFn: async () => {} })
    expect(fp.footprint).toBeNull()
  })
})

describe('ground level under a pit', () => {
  it('a small sunken slab does not become the footprint', async () => {
    const { footprintFromFragments } = await import('./scene-adapter')
    const quad = (x0: number, z0: number, x1: number, z1: number, y: number) => ({
      positions: new Float32Array([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1]),
    })
    const parts = [quad(0, 0, 1.5, 3, -1.2), quad(0, 0, 30, 20, 0)]
    const model = {
      getItemsOfCategories: async () => ({ IFCSLAB: [1, 2] }),
      getItemsGeometry: async (ids: number[]) => ids.map((i) => [parts[i - 1]]),
    }
    const fp = await footprintFromFragments(model, null, { yieldFn: async () => {} })
    expect(fp.footprint!.areaM2).toBeGreaterThan(550)
  })
})

describe('floors carried as roofs', () => {
  it('uses the plan of the whole model when the ground band is a stair landing', async () => {
    const { footprintFromFragments } = await import('./scene-adapter')
    const quad = (x0: number, z0: number, x1: number, z1: number, y: number) => ({
      positions: new Float32Array([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1]),
    })
    const parts: Record<number, ReturnType<typeof quad>> = { 1: quad(0, 0, 2, 3, 0), 2: quad(0, 0, 40, 30, 25) }
    const model = {
      getItemsOfCategories: async () => ({ IFCSLAB: [1], IFCROOF: [2] }),
      getItemsGeometry: async (ids: number[]) => ids.map((i) => [parts[i]]),
    }
    const fp = await footprintFromFragments(model, null, { yieldFn: async () => {} })
    expect(fp.footprint!.areaM2).toBeGreaterThan(1100)
    expect(fp.reason).toMatch(/whole model/)
  })
})
