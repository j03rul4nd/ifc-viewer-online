import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  cascadeBox, casterSignature, focusOf, nearHalf, patchLightChunk, RedrawClock, SNAP_TEXELS, sunBasis, SUN_SHADE, SunCascade,
  NEAR_MIN_HALF, type CascadeView, type CasterBounds,
} from './sun-cascade'
import { sunDirection } from './atmosphere'

const MAP = 2048
const bounds: CasterBounds = { center: { x: 0, y: 40, z: 0 }, radius: 1200, minY: -10, maxY: 120 }
const street: CascadeView = { eye: { x: 0, y: 1.75, z: 0 }, dir: { x: 0, y: -0.02, z: -1 }, groundY: 0 }
const mid: CascadeView = { eye: { x: 0, y: 47, z: 95 }, dir: { x: 0, y: -0.44, z: -0.9 }, groundY: 0 }
const winter = sunBasis(sunDirection(200, 19))

/** Where a scene point falls in the box, −1…1 on both axes inside it. */
function at(box: ReturnType<typeof cascadeBox>, basis: typeof winter, p: { x: number; y: number; z: number }) {
  const d = (a: typeof p) => a.x * p.x + a.y * p.y + a.z * p.z
  return { u: (d(basis.x) - box.cx) / box.halfX, v: (d(basis.y) - box.cy) / box.halfY }
}

describe('sunBasis', () => {
  it('is the frame three.js gives the shadow camera', () => {
    for (const [az, alt] of [[200, 19], [315, 45], [90, 3], [10, 80]]) {
      const s = sunDirection(az, alt)
      const b = sunBasis(s)
      const cam = new THREE.OrthographicCamera()
      cam.position.set(s.x * 100, s.y * 100, s.z * 100)
      cam.lookAt(0, 0, 0)
      cam.updateMatrixWorld()
      const e = cam.matrixWorld.elements
      for (const [axis, o] of [[b.x, 0], [b.y, 4], [b.z, 8]] as const) {
        expect(axis.x).toBeCloseTo(e[o], 5); expect(axis.y).toBeCloseTo(e[o + 1], 5); expect(axis.z).toBeCloseTo(e[o + 2], 5)
      }
    }
  })
})

describe('the near map', () => {
  it('gives a street centimetres, not metres, a texel', () => {
    const half = nearHalf(street.eye.y, null)
    expect(half).toBe(NEAR_MIN_HALF)
    expect(cascadeBox(street, half, winter, bounds, MAP, false).texel).toBeLessThan(0.08)
  })
  it('covers what the camera sees: the feet and the ground ahead', () => {
    const half = nearHalf(street.eye.y, null)
    const box = cascadeBox(street, half, winter, bounds, MAP, false)
    for (const z of [2, -10, -60]) {
      const q = at(box, winter, { x: 0, y: 0, z })
      expect(Math.abs(q.u)).toBeLessThan(0.95); expect(Math.abs(q.v)).toBeLessThan(0.95)
    }
    const h2 = nearHalf(mid.eye.y, null)
    const b2 = cascadeBox(mid, h2, winter, bounds, MAP, false)
    for (const p of [{ x: 0, y: 0, z: 40 }, { x: 0, y: 0, z: 0 }, { x: 40, y: 0, z: -30 }]) {
      const q = at(b2, winter, p)
      expect(Math.abs(q.u)).toBeLessThan(0.9); expect(Math.abs(q.v)).toBeLessThan(0.9)
    }
  })
  it('holds every caster between its planes, up to the sun', () => {
    const box = cascadeBox(street, NEAR_MIN_HALF, winter, bounds, MAP, false)
    expect(box.top).toBeGreaterThan(1200)
    expect(box.bottom).toBeLessThan(-1100)
  })
  it('moves in whole texels, so an edge does not crawl', () => {
    const half = nearHalf(street.eye.y, null)
    const boxes = Array.from({ length: 200 }, (_, i) =>
      cascadeBox({ ...street, eye: { x: i * 0.37, y: 1.75, z: -i * 0.61 } }, half, winter, bounds, MAP, false))
    const tx = (boxes[0].halfX * 2) / MAP
    for (const b of boxes) {
      const steps = (b.cx - boxes[0].cx) / tx
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
      expect(Math.round(steps) % SNAP_TEXELS).toBe(0)
    }
    // 142 m of walking: a handful of drawings, not two hundred.
    expect(new Set(boxes.map((b) => b.key)).size).toBeLessThan(26)
  })
  it('does not change size back and forth on a small change of height', () => {
    let half = nearHalf(60, null)
    const first = half
    for (const h of [58, 61, 57, 62, 55]) half = nearHalf(h, half)
    expect(half).toBe(first)
    expect(nearHalf(400, half)).toBeGreaterThan(half)
    expect(nearHalf(2, nearHalf(400, null))).toBe(NEAR_MIN_HALF)
  })
  it('never centres on the horizon', () => {
    const f = focusOf({ ...street, dir: { x: 0, y: 0.1, z: -1 } }, 64)
    expect(Math.hypot(f.x, f.z)).toBeLessThan(64)
    expect(focusOf({ eye: { x: 5, y: 300, z: 6 }, dir: { x: 0, y: -1, z: 0 }, groundY: 0 }, 200)).toEqual({ x: 5, z: 6 })
  })
})

describe('RedrawClock', () => {
  it('draws a change at once, then at most every so often', () => {
    const c = new RedrawClock(100)
    expect(c.due(0, 'a')).toBe(true)
    c.drawn(0, 'a')
    expect(c.due(500, 'a')).toBe(false)
    expect(c.due(50, 'b')).toBe(false)
    expect(c.waiting('b')).toBe(true)
    expect(c.due(100, 'b')).toBe(true)
  })
})

describe('casterSignature', () => {
  const scene = () => {
    const s = new THREE.Scene()
    const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    m.castShadow = true
    s.add(m); s.updateMatrixWorld(true)
    return { s, m }
  }
  it('sees a caster hidden, moved, cut or added, and ignores the rest', () => {
    const { s, m } = scene()
    const base = casterSignature(s)
    expect(casterSignature(s)).toBe(base)
    s.add(new THREE.Mesh(m.geometry, m.material)); s.updateMatrixWorld(true)
    expect(casterSignature(s)).toBe(base)
    m.visible = false; expect(casterSignature(s)).not.toBe(base); m.visible = true
    m.position.x = 3; s.updateMatrixWorld(true); expect(casterSignature(s)).not.toBe(base)
    m.position.x = 0; s.updateMatrixWorld(true); expect(casterSignature(s)).toBe(base)
    m.geometry.setDrawRange(0, 6); expect(casterSignature(s)).not.toBe(base)
  })

  it('is not moved by a square of trees that hides or takes a plainer shape, only by its layer', () => {
    const { s } = scene()
    const holder = new THREE.Object3D(); holder.userData.squares = true
    const square: THREE.InstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2)
    square.castShadow = true; square.userData.citySquare = {}
    holder.add(square); s.add(holder); s.updateMatrixWorld(true)
    const base = casterSignature(s)
    square.visible = false; expect(casterSignature(s)).toBe(base); square.visible = true
    square.geometry = new THREE.SphereGeometry(); expect(casterSignature(s)).toBe(base)
    holder.visible = false; expect(casterSignature(s)).not.toBe(base)
  })
})

describe('patchLightChunk', () => {
  it('fits the lighting chunk of the three.js that is installed', () => {
    // An upgrade of three.js that moves these lines must fail here and not in the city.
    const next = patchLightChunk(THREE.ShaderChunk.lights_fragment_begin.includes('sunCascade()')
      ? '' : THREE.ShaderChunk.lights_fragment_begin)
    expect(next).toContain('sunCascade()')
    expect(next!.match(/UNROLLED_LOOP_INDEX == 1/g)).toHaveLength(2)
  })
  it('steps aside for a chunk it does not know', () => {
    expect(patchLightChunk('void main() {}')).toBeNull()
  })
})

describe('SunCascade', () => {
  const setup = () => {
    const scene = new THREE.Scene()
    const key = new THREE.DirectionalLight(0xffffff, 4)
    key.castShadow = true
    key.position.set(-40, 60, 30)
    key.shadow.mapSize.set(MAP, MAP)
    key.shadow.bias = -0.0008
    scene.add(key)
    const c = new SunCascade(scene, key)
    c.setBounds(bounds)
    // What three.js would do with the two maps.
    const flush = (): void => { for (const l of [key, c.far]) { l.shadow.map ??= { dispose() { /* none */ } } as never; l.shadow.needsUpdate = false } }
    return { scene, key, c, flush }
  }
  it('draws both maps once and then leaves them alone', () => {
    const { c, key, flush } = setup()
    c.update(0, street, false)
    expect(key.shadow.needsUpdate && c.far.shadow.needsUpdate).toBe(true)
    flush()
    for (let t = 16; t < 4000; t += 16) c.update(t, street, false)
    expect(c.draws).toEqual({ near: 1, far: 1 })
    expect(c.pending).toBe(false)
    expect(key.shadow.autoUpdate).toBe(false)
  })
  it('stays under its cap while the camera runs', () => {
    const { c, flush } = setup()
    let n = 0
    for (let t = 0; t < 2000; t += 16, n++) {
      c.update(t, { ...street, eye: { x: 0, y: 1.75, z: -n * 5 } }, false)
      flush()
    }
    expect(c.draws.near).toBeLessThanOrEqual(17)
    expect(c.draws.far).toBeLessThanOrEqual(9)
  })
  it('follows the sun, and gives the light back as it found it', () => {
    const { c, key, scene, flush } = setup()
    c.update(0, street, false); flush()
    key.position.set(50, 60, 30)
    c.update(500, street, false); flush()
    expect(c.draws.near).toBe(2)
    c.dispose()
    expect(key.shadow.autoUpdate).toBe(true)
    expect(key.shadow.bias).toBe(-0.0008)
    expect(scene.getObjectByName('sun-cascade-far')).toBeUndefined()
  })
  it('leaves the near map to Sun Study while it is on', () => {
    const { c, key, flush } = setup()
    c.update(0, street, true); flush()
    expect(key.shadow.autoUpdate).toBe(true)
    expect(c.draws).toEqual({ near: 0, far: 1 })
  })

  it('has both maps drawn before it knows the city, and again when one is thrown away', () => {
    const { scene, key } = setup()
    const c = new SunCascade(scene, key)
    expect(c.far.shadow.needsUpdate).toBe(true)
    c.far.shadow.needsUpdate = false
    c.update(0, street, false)
    expect(c.far.shadow.needsUpdate).toBe(true)
  })

  it('never hands the ground an empty shadow map: the card would refuse to draw it', () => {
    const read = () => [SUN_SHADE.uSunNear.value, SUN_SHADE.uSunFar.value] as THREE.DepthTexture[]
    const { c } = setup()
    c.update(0, street, false)
    for (const t of [...read(), (c.dispose(), read())].flat()) {
      expect(t.isDepthTexture).toBe(true)
      expect(t.compareFunction).toBe(THREE.LessEqualCompare)
      expect(t.version).toBeGreaterThan(0)
    }
  })
})
