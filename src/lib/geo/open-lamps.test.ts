import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { createInteriorLight } from './interior-light'
import { createOpenLamps, lampMap, reachOf, underSky } from './open-lamps'
import type { RoomSource } from './room-light'
import { setStreetGlow, STREET_GLOW } from './surface-shaders'

afterEach(() => setStreetGlow('#ffc46b', 0))

/** A deck at 0 with a post 4 m high at the origin, and a roof 6 m up from x = 20 on. */
const peak = (x: number): number => (x > 20 ? 6 : Math.abs(x) < 0.3 ? 4 : 0)
const lamp = (x: number, y: number, tall = true) => ({ at: new THREE.Vector3(x, y, 0), footY: tall ? 0 : y, tall, power: 1 })
const LAMP = new THREE.Color(1, 0.9, 0.7)

/** A model of one lantern of this colour, standing on a deck. */
const file = (category = 'IFCLIGHTFIXTURE') => {
  const g = new THREE.BoxGeometry(0.4, 4, 0.4), positions = g.getAttribute('position').array
  const source = {
    getItemsOfCategories: vi.fn(async () => ({ [category]: [1], IFCSLAB: [2] })),
    getItemsGeometry: vi.fn(async (ids: number[]) => ids.map(() => [{ positions, indices: g.index!.array, transform: new THREE.Matrix4().makeTranslation(0, 2, 0) }])),
    getItemsMaterialDefinition: vi.fn(async (ids: number[]) => ids.map((i) => ({ definition: { color: i === 1 ? LAMP : new THREE.Color(0.5, 0.4, 0.3) }, localIds: [i] }))),
  }
  const lit = new THREE.MeshLambertMaterial({ color: LAMP }), deck = new THREE.MeshLambertMaterial({ color: new THREE.Color(0.5, 0.4, 0.3) }), object = new THREE.Group()
  object.add(new THREE.Mesh(new THREE.BufferGeometry(), lit), new THREE.Mesh(new THREE.BufferGeometry(), deck))
  return { source, lit, deck, model: { object, source: source as unknown as RoomSource } }
}
const compiled = (m: THREE.MeshLambertMaterial) => {
  const shader = { uniforms: {} as Record<string, { value: never }>, vertexShader: '', fragmentShader: THREE.ShaderLib.lambert.fragmentShader }
  m.onBeforeCompile(shader as never, null as never)
  return shader
}
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve() }

describe('lamps under the open sky', () => {
  it('keeps those with nothing over them, and finds the floor they stand over', () => {
    const at = new THREE.Matrix4().makeTranslation(0, 0, 0)
    const got = underSky([lamp(0, 3.8), lamp(10, 0.9, false), lamp(30, 3)], at, peak)!
    expect(got.map((l) => [l.x, l.floorY])).toEqual([[0, 0], [10, 0]])
    expect(underSky([lamp(0, 3.8)], at, () => undefined)).toBeNull()
  })

  it('lays its pool under the lamp and nothing beyond its reach', () => {
    const m = lampMap([{ x: 0, y: 4, z: 0, floorY: 0, power: 1 }])!
    const at = (x: number): number => m.data[(Math.floor((0 - m.z0) / m.cell) * m.w + Math.floor((x - m.x0) / m.cell)) * 4]
    expect(at(0)).toBeGreaterThan(0.95)
    expect(at(4)).toBeLessThan(at(1))
    expect(at(reachOf(4) - 0.3)).toBeLessThan(0.02)
    expect(lampMap([])).toBeNull()
    const long = lampMap([{ x: 0, y: 4, z: 0, floorY: 0, power: 1 }, { x: 3000, y: 4, z: 0, floorY: 0, power: 1 }])!
    expect(Math.max(long.w, long.h)).toBeLessThanOrEqual(385)
  })
})

describe('the light they give', () => {
  it('reads nothing by day, and by night glows in the colour of the lamp alone', async () => {
    const f = file(), lamps = createOpenLamps(), measured = {}
    lamps.sweep([f.model], 0, peak, measured)
    await settle()
    expect(f.source.getItemsOfCategories).not.toHaveBeenCalled()
    setStreetGlow('#ffc46b', 1)
    lamps.sweep([f.model], 1, peak, measured); await settle(); lamps.sweep([f.model], 1, peak, measured)
    expect(lamps.count()).toBe(1)
    const a = compiled(f.lit), b = compiled(f.deck)
    // The street lamps' own uniform: they come on and go out together.
    expect(a.uniforms.uStreetGlow).toBe(STREET_GLOW)
    expect([a.uniforms.uLampGlow.value, b.uniforms.uLampGlow.value]).toEqual([1, 0])
    expect(a.fragmentShader.split('uniform sampler2D uLampMap').length).toBe(2)
    lamps.clear()
    expect(lamps.count()).toBe(0)
  })

  it('leaves a model without lamps, and one whose lamps are all under a roof, as they were', async () => {
    for (const [f, over] of [[file('IFCRAILING'), peak], [file(), () => 9]] as const) {
      const lamps = createOpenLamps(), before = f.lit.onBeforeCompile
      lamps.sweep([f.model], 1, over, 0); await settle(); lamps.sweep([f.model], 1, over, 0)
      expect(lamps.count()).toBe(0)
      expect(f.lit.onBeforeCompile).toBe(before)
    }
  })

  it('lies once beside the light of a room, whichever comes first', async () => {
    const f = file(), lamps = createOpenLamps(), room = createInteriorLight()
    const deep = [{ object: f.model.object, box: new THREE.Box3(new THREE.Vector3(-10, -18, -10), new THREE.Vector3(10, 4, 10)) }]
    lamps.sweep([f.model], 1, peak, 0); await settle()
    for (let i = 0; i < 3; i++) { lamps.sweep([f.model], 1, peak, 0); room.sweep(deep, () => 0, 1) }
    const s = compiled(f.lit).fragmentShader
    expect(s.split('uniform sampler2D uLampMap').length).toBe(2)
    expect(s.split('uniform float uInterior').length).toBe(2)
  })
})
