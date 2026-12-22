import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { applyTracks } from './tracks'
import { livingPointsAt, LIVING_GROW_MAX, LIVING_IDLE, scatterDistance, patchPointsShaders, livingPointsFadeable, installLivingPoints, exposureGainFor, LIVING_MAX_GAIN } from './living-points'

function cloud(n = 100): THREE.Points {
  const pos = new Float32Array(n * 3).map((_, i) => (i % 7) - 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.1 }))
}

describe('livingPointsAt', () => {
  it('starts scattered and sparse, ends assembled, dense and calm', () => {
    const a = livingPointsAt(0)
    expect(a.assemble).toBe(0)
    expect(a.density).toBeCloseTo(0.25)
    const z = livingPointsAt(1)
    expect(z).toEqual({ ...LIVING_IDLE })
  })
  it('assembly, density and sweep move forward monotonically', () => {
    let prev = livingPointsAt(0)
    for (let r = 0.05; r <= 1.0001; r += 0.05) {
      const s = livingPointsAt(r)
      expect(s.assemble).toBeGreaterThanOrEqual(prev.assemble)
      expect(s.density).toBeGreaterThanOrEqual(prev.density)
      if (r < 0.999 && prev.sweep > -1) expect(s.sweep).toBeGreaterThanOrEqual(prev.sweep)
      prev = s
    }
    expect(livingPointsAt(0.5).sweep).toBeGreaterThan(0)
    expect(livingPointsAt(0.5).sweep).toBeLessThan(1)
  })
  it('pulses size mid-assembly only', () => {
    const sizes = Array.from({ length: 21 }, (_, i) => livingPointsAt(i / 20).sizeMul)
    expect(Math.max(...sizes)).toBeGreaterThan(1.1)
    expect(sizes[0]).toBe(1)
    expect(sizes[20]).toBeCloseTo(1)
  })
  it('grow swells the sprites to the densified size', () => {
    expect(livingPointsAt(1, 1, 0).sizeMul).toBeCloseTo(1)
    expect(livingPointsAt(1, 1, 1).sizeMul).toBeCloseTo(LIVING_GROW_MAX)
    expect(livingPointsAt(1, 1, 0.5).sizeMul).toBeGreaterThan(1)
  })
  it('the grow channel reaches setGrow', () => {
    const got: number[] = []
    applyTracks([{ role: 'points', channel: 'grow', keys: [{ t: 0, v: 0 }, { t: 2, v: 1 }] }], { points: [{ setOpacity() {}, setGrow: (v) => got.push(v) }] }, 1)
    expect(got[0]).toBeGreaterThan(0); expect(got[0]).toBeLessThan(1)
  })
  it('opacity maps to dissolve', () => {
    expect(livingPointsAt(1, 0.25).dissolve).toBeCloseTo(0.75)
    expect(livingPointsAt(1, 2).dissolve).toBe(0)
  })
  it('scatter shrinks to zero when assembled', () => {
    expect(scatterDistance(0.5, 0, 10)).toBeCloseTo(9)
    expect(scatterDistance(0.5, 1, 10)).toBe(0)
    expect(scatterDistance(0.5, 0.5, 10)).toBeLessThan(scatterDistance(0.5, 0.25, 10))
  })
})

describe('shader patch', () => {
  it('finds every injection point in three’s points shaders', () => {
    const { vertex, fragment } = patchPointsShaders(THREE.ShaderLib.points.vertexShader, THREE.ShaderLib.points.fragmentShader)
    expect(vertex).toContain('uLpAssemble')
    expect(vertex).toContain('uLpSizeMul * (1.0 + 0.8 * vLpSweep)')
    expect(vertex).not.toContain('gl_PointSize = size;')
    expect(fragment).toContain('if (vLpRand < uLpDissolve) discard;')
  })
  it('install / uninstall swaps the program and back', () => {
    const m = new THREE.PointsMaterial()
    const v0 = m.version
    const fx = installLivingPoints(m, { yMin: 0, yMax: 1, scatter: 1 })
    expect(m.customProgramCacheKey()).toBe('living-points-v5')
    fx.uninstall()
    expect(m.customProgramCacheKey()).not.toBe('living-points-v5')
    expect(m.version).toBeGreaterThan(v0)
  })
})

describe('re-install (second clip in one session)', () => {
  it('reuses the uniforms three already bound and resets them to idle', () => {
    const m = new THREE.PointsMaterial()
    const a = installLivingPoints(m, { yMin: 0, yMax: 1, scatter: 1 })
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: THREE.ShaderLib.points.vertexShader, fragmentShader: THREE.ShaderLib.points.fragmentShader }
    m.onBeforeCompile(shader as never, null as never)
    a.set({ assemble: 0, dissolve: 1, sweep: 0.5, sizeMul: 2, density: 1, lift: 1 })
    a.uninstall()
    expect(shader.uniforms.uLpDissolve.value).toBe(0)
    const b = installLivingPoints(m, { yMin: 0, yMax: 1, scatter: 1 })
    b.set({ assemble: 0.5, dissolve: 0.25, sweep: 0.1, sizeMul: 1, density: 1, lift: 1 })
    // The program compiled for the first install still sees the second one's values.
    expect(shader.uniforms.uLpDissolve.value).toBe(0.25)
  })
})

describe('livingPointsFadeable', () => {
  it('drives draw range + visibility from the timeline and restores', () => {
    const p = cloud(100)
    const f = livingPointsFadeable(p)
    f.setRevealProgress!(0)
    expect(p.geometry.drawRange.count).toBe(25)
    f.setRevealProgress!(1)
    expect(p.geometry.drawRange.count).toBe(100)
    f.setOpacity(0)
    expect(p.visible).toBe(false)
    f.restore!()
    expect(p.visible).toBe(true)
    expect(p.geometry.drawRange.count).toBe(Infinity)
    expect((p.material as THREE.PointsMaterial).customProgramCacheKey()).not.toBe('living-points-v5')
  })
})

describe('exposure lift for dark clouds', () => {
  const lin = (srgb: number) => (srgb / 255) ** 2.2
  const cloud = (srgb: number, n = 100) => { const a = new Float32Array(n * 3); a.fill(lin(srgb)); return a }
  it('leaves a bright cloud alone', () => {
    expect(exposureGainFor(cloud(140))).toBe(1)
  })
  it('lifts a dusk cloud (median ~58/255) towards the target, capped', () => {
    const g = exposureGainFor(cloud(58))
    expect(g).toBeGreaterThan(1.5)
    expect(g).toBeLessThanOrEqual(LIVING_MAX_GAIN)
    const lifted = (lin(58) * g) ** (1 / 2.2)
    expect(lifted).toBeGreaterThan(0.38)
  })
  it('caps a black cloud and handles empty input', () => {
    expect(exposureGainFor(cloud(0))).toBe(LIVING_MAX_GAIN)
    expect(exposureGainFor(new Float32Array(0))).toBe(1)
  })
  it('the fragment shader applies the gain', () => {
    expect(patchPointsShaders('#include <begin_vertex>\ngl_PointSize = size;', '#include <color_fragment>').fragment).toContain('uLpGain')
  })
})

describe('livingPointsAt opening lift', () => {
  it('starts brighter and bigger, settles before assembly, idle at the ends', () => {
    expect(livingPointsAt(0.02).lift).toBeGreaterThan(1.5)
    expect(livingPointsAt(0.02).sizeMul).toBeGreaterThan(1.4)
    expect(livingPointsAt(0.35).lift).toBe(1)
    expect(livingPointsAt(0).lift).toBe(1)
    expect(livingPointsAt(1).lift).toBe(1)
  })
})
