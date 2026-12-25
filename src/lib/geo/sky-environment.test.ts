import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { buildSkyEnvironment, isSkyWarm, releaseSkyShaders, warmSkyShaders } from './sky-environment'

/** Just enough of a WebGLRenderer for the warm-up path. */
function fakeRenderer(compile?: () => void, isReady = () => true) {
  let target: THREE.WebGLRenderTarget | null = null
  const seen: { targets: Array<THREE.WebGLRenderTarget | null>; materials: string[] } = { targets: [], materials: [] }
  const r = {
    getRenderTarget: () => target,
    setRenderTarget: (t: THREE.WebGLRenderTarget | null) => { target = t },
    properties: { get: () => ({ currentProgram: { isReady } }) },
    compile: compile
      ? (s: THREE.Object3D) => {
          const materials = new Set<THREE.Material>()
          seen.targets.push(target)
          s.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { materials.add(m); seen.materials.push(m.name || m.type) } })
          compile()
          return materials
        }
      : undefined,
  }
  return { renderer: r as unknown as THREE.WebGLRenderer, seen }
}

describe('sky shader warm-up', () => {
  it('reports warm at once for a renderer that cannot compile ahead', async () => {
    const { renderer } = fakeRenderer()
    expect(isSkyWarm(renderer)).toBe(true)
    await expect(warmSkyShaders(renderer)).resolves.toBeUndefined()
    expect(isSkyWarm(null)).toBe(true)
  })

  it('compiles the PMREM and dome-conversion materials into a target, then is warm', async () => {
    const { renderer, seen } = fakeRenderer(() => {})
    expect(isSkyWarm(renderer)).toBe(false)
    await warmSkyShaders(renderer)
    expect(isSkyWarm(renderer)).toBe(true)
    expect(seen.materials).toEqual(expect.arrayContaining(['EquirectangularToCubeUV', 'PMREMGGXConvolution', 'CubemapFromEquirect']))
    expect(seen.materials.length).toBe(3)
    // Compiled with a render target bound (program keys depend on it), and the
    // caller's target is restored afterwards.
    expect(seen.targets[0]).toBeInstanceOf(THREE.WebGLRenderTarget)
    expect(renderer.getRenderTarget()).toBeNull()
    releaseSkyShaders(renderer)
  })

  it('is idempotent per renderer', async () => {
    const compile = vi.fn()
    const { renderer } = fakeRenderer(compile)
    await Promise.all([warmSkyShaders(renderer), warmSkyShaders(renderer)])
    await warmSkyShaders(renderer)
    expect(compile).toHaveBeenCalledTimes(1)
    releaseSkyShaders(renderer)
  })

  it('never waits past its timeout and never rejects', async () => {
    const hung = fakeRenderer(() => {}, () => false)
    await warmSkyShaders(hung.renderer, 20)
    expect(isSkyWarm(hung.renderer)).toBe(true)
    releaseSkyShaders(hung.renderer)

    const broken = fakeRenderer(() => { throw new Error('no') })
    await expect(warmSkyShaders(broken.renderer)).resolves.toBeUndefined()
    expect(isSkyWarm(broken.renderer)).toBe(true)
    releaseSkyShaders(broken.renderer)
  })

  it('starts over after release', async () => {
    const compile = vi.fn()
    const { renderer } = fakeRenderer(compile)
    await warmSkyShaders(renderer)
    releaseSkyShaders(renderer)
    expect(isSkyWarm(renderer)).toBe(false)
    await warmSkyShaders(renderer)
    expect(compile).toHaveBeenCalledTimes(2)
    releaseSkyShaders(renderer)
  })

  it('still returns null, not a throw, when the renderer cannot prefilter', () => {
    const { renderer } = fakeRenderer()
    expect(buildSkyEnvironment(renderer, { sunAzimuthDeg: 135, sunAltitudeDeg: 40 })).toBeNull()
  })
})
