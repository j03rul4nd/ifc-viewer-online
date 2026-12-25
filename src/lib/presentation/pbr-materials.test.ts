import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { createPbrSwap, presetOfColor } from './pbr-materials'
import { PBR_PRESETS } from './pbr-presets'

const lam = (hex: number) => new THREE.MeshLambertMaterial({ color: new THREE.Color(hex) })

describe('presetOfColor', () => {
  it('recognises preset colours and ignores others', () => {
    expect(presetOfColor(new THREE.Color(PBR_PRESETS.steel.color))).toBe('steel')
    expect(presetOfColor(new THREE.Color(PBR_PRESETS.glass.color))).toBe('glass')
    expect(presetOfColor(new THREE.Color(0xff00ff))).toBeNull()
  })
})

describe('createPbrSwap', () => {
  it('shares one material per class and restores the exact originals', () => {
    const swap = createPbrSwap()
    const steelA = lam(PBR_PRESETS.steel.color)
    const steelB = lam(PBR_PRESETS.steel.color)
    const other = lam(0xff00ff)
    const root = new THREE.Group()
    const a = new THREE.Mesh(new THREE.BoxGeometry(), steelA)
    const b = new THREE.Mesh(new THREE.BoxGeometry(), [steelB, other])
    root.add(a, b)

    swap.swapIn([root])
    const sa = a.material as unknown as THREE.MeshStandardMaterial
    expect(sa.isMeshStandardMaterial).toBe(true)
    expect(sa.metalness).toBeGreaterThan(0.8)
    expect(sa.roughness).toBeLessThan(0.5)
    const arr = b.material as THREE.Material[]
    expect(arr[0]).toBe(sa)            // shared, not per mesh
    expect(arr[1]).toBe(other)         // non-preset materials untouched

    swap.swapOut()
    expect(a.material).toBe(steelA)
    expect((b.material as THREE.Material[])[0]).toBe(steelB)
  })

  it('keeps a model cut at a storey cut, and whole again after', () => {
    const swap = createPbrSwap(), steel = new THREE.MeshLambertMaterial({ color: PBR_PRESETS.steel.color })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), steel), plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 2)
    steel.clippingPlanes = [plane]
    swap.swapIn([mesh])
    expect(mesh.material).not.toBe(steel)
    expect((mesh.material as THREE.Material).clippingPlanes).toEqual([plane])
    swap.swapOut(); steel.clippingPlanes = null; swap.swapIn([mesh])
    expect((mesh.material as THREE.Material).clippingPlanes).toBeNull()
  })
  it('swaps only during a render when installed, and uninstalls cleanly', () => {
    const swap = createPbrSwap()
    const scene = new THREE.Scene()
    const orig = lam(PBR_PRESETS.concrete.color)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), orig)
    scene.add(mesh)
    const prevBefore = scene.onBeforeRender
    swap.install(scene, () => [scene])
    const args = [null, scene, null, null] as unknown as Parameters<THREE.Scene['onBeforeRender']>
    scene.onBeforeRender(...args)
    expect((mesh.material as THREE.Material).name).toBe('photo-look-concrete')
    scene.onAfterRender(...(args as unknown as Parameters<THREE.Scene['onAfterRender']>))
    expect(mesh.material).toBe(orig)
    swap.uninstall()
    expect(scene.onBeforeRender).toBe(prevBefore)
  })

  it('glass is see-through and reflective; dispose frees materials and textures', async () => {
    const tex = () => new THREE.Texture()
    const made: THREE.Texture[] = []
    const swap = createPbrSwap(async () => { const t = tex(); made.push(t); return t })
    await swap.loadTextures()
    expect(made).toHaveLength(4)
    const glass = swap.materialFor('glass')
    expect(glass.transparent).toBe(true)
    expect(glass.opacity).toBeLessThan(0.7)
    const concrete = swap.materialFor('concrete')
    expect(concrete.customProgramCacheKey()).toContain('triplanar')
    const g = vi.spyOn(glass, 'dispose')
    const t = made.map((x) => vi.spyOn(x, 'dispose'))
    swap.dispose()
    expect(g).toHaveBeenCalled()
    t.forEach((s) => expect(s).toHaveBeenCalled())
  })
})
