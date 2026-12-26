import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { mouthM } from '../geo/ski-context-layer'
import { buildLifts3d } from './ski-lifts3d'
import { createLiftMotion, RAMP_S } from './ski-lift-motion'
import type { SkiLift } from './ski-data'

const lift = { id: 'w1', name: 'Gondola', ref: 'T2', type: 'gondola', kind: 'gondola', line: [[0, 0], [0, 0.003]], pylons: [], mid: [], occupancy: 10 } as unknown as SkiLift
const proj = { project: (lon: number, lat: number) => ({ x: lon * 111_000, z: -lat * 111_000 }), groundAt: (_x: number, z: number) => Math.max(0, -z - 12) * 0.3 }

describe('a rope that turns on the wheel of a loaded model', () => {
  it('is level from the wheel to the mouth of the hall, at the height of the wheel', () => {
    const hall = [{ x: -9, z: 13 }, { x: 9, z: 13 }, { x: 9, z: -19 }, { x: -9, z: -19 }]
    const levelM = mouthM({ x: 0, z: 0 }, { x: 0, z: -100 }, [hall])
    expect(levelM).toBeCloseTo(17.4, 1)
    const built = buildLifts3d([lift], [], proj, { docks: new Map([['w1', { first: { x: 0, z: 0, y: 5.4, levelM } }]]) })
    const sup = built.supports.get('w1')!
    expect(sup[0]).toMatchObject({ x: 0, y: 5.4, z: 0 })
    expect(sup[1].exit).toBe(true)
    expect(sup[1].y).toBeCloseTo(5.4)
    expect(sup[1].z).toBeCloseTo(-17.4, 1)
    expect(sup[2].y).toBeGreaterThan(5.4)
    built.dispose()
  })
})

describe('lifts with a clock of their own', () => {
  it('slow down to a stand, start again, and leave the others alone', () => {
    const points = Array.from({ length: 64 }, (_, i) => ({ x: Math.cos((i / 32) * Math.PI) * 100, y: 0, z: Math.sin((i / 32) * Math.PI) * 100 }))
    const motion = createLiftMotion([{ points, speedMps: 5 }, { points, speedMps: 5 }])
    const m = new THREE.MeshLambertMaterial(), mesh = motion.vehicles(new THREE.BoxGeometry(), m, [{ loop: 0, phase: 0 }], 'v')
    let now = 1000
    const real = Object.getOwnPropertyDescriptor(performance, 'now')
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now })
    const run = (s: number): void => { for (let i = 0; i < s * 25; i++) { now += 40; (mesh.onBeforeRender as () => void)() } }
    const shader = { uniforms: {} as Record<string, { value: { image: { data: Float32Array } } }>, vertexShader: '', fragmentShader: '' }
    m.onBeforeCompile(shader as never, null as never)
    const clock = (row: number): number => shader.uniforms.uClocks.value.image.data[row * 4]
    expect(m.defines?.LIFT_CLOCKS).toBeUndefined()
    motion.setRunning(['run', 'run'])
    expect(m.defines).toHaveProperty('LIFT_CLOCKS')
    run(2)
    expect(motion.moving()).toBe(true)
    motion.setRunning(['stop', 'unknown'])
    run(RAMP_S + 1)
    const held = clock(0)
    run(3)
    expect(clock(0)).toBe(held)
    expect(shader.uniforms.uClocks.value.image.data[5]).toBe(1)
    expect(motion.moving()).toBe(false)
    motion.setRunning(['run', 'stop'])
    run(4)
    expect(clock(0) - held).toBeGreaterThan(2)
    expect(clock(0) - held).toBeLessThan(4)
    motion.setRunning(null)
    expect(m.defines).not.toHaveProperty('LIFT_CLOCKS')
    if (real) Object.defineProperty(performance, 'now', real); else delete (performance as { now?: unknown }).now
    motion.dispose()
  })
})
