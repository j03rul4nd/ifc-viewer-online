// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { clearance, createScreenLabelLayer, labelInk, labelKey, labelsWanted, readableAngle, settleAnswer, type ScreenLabelCandidate, type ScreenLabelLayer } from './screen-labels'
import type { LabelLayer } from './map-styles'

// The layer needs a canvas to write on; only its measurements matter here.
const CHAR = 8
const ctx2d = {
  font: '', measureText: (t: string) => ({ width: t.length * CHAR }),
  scale() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, strokeText() {}, fillText() {},
}
let now = 1000
beforeEach(() => {
  now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ ...ctx2d }) }) })
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const VIEW = { width: 1000, height: 800 }
const styleLayer = (id: string): LabelLayer => ({
  id, type: 'label', placement: 'point', source: id, text: () => null, size: 12, weight: 500,
  color: '#000', halo: '#fff', haloWidth: 1, priority: () => 0, ...(id === 'poi' ? { dot: () => '#f00' } : {}),
} as unknown as LabelLayer)

/** A name `x` metres east and `y` north of the middle of the map. */
const name = (layer: string, text: string, x = 0, y = 0): ScreenLabelCandidate => {
  const nx = x + 0.5, ny = y + 0.5
  return { key: labelKey(layer, text, nx, ny), text, nx, ny, priority: 100, cssSize: 12, layer: styleLayer(layer), props: {} }
}
/** The map's frame with one unit to the metre: X east, Y up, Z south. */
const FRAME = new THREE.Matrix4().makeRotationX(-Math.PI / 2)

function lookingDown45(height = 200): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(60, VIEW.width / VIEW.height, 0.1, 10_000)
  c.position.set(0, height, height)
  c.lookAt(0, 0, 0)
  c.updateMatrixWorld()
  return c
}

/** A renderer whose occlusion queries answer `inView`, for the dots that wait. */
function draw(layer: ScreenLabelLayer, camera: THREE.Camera, seen: boolean | ((at: THREE.Vector3) => boolean)): number {
  let inView = true
  const gl = {
    ANY_SAMPLES_PASSED: 1, QUERY_RESULT_AVAILABLE: 2, QUERY_RESULT: 3,
    isContextLost: () => false, createQuery: () => ({ seen: true }), beginQuery(_t: number, q: { seen: boolean }) { q.seen = inView }, endQuery() {},
    getQueryParameter: (q: { seen: boolean }, what: number) => (what === 2 ? true : q.seen),
  }
  let n = 0
  for (const o of layer.spots.children as THREE.Points[]) {
    if (!o.visible) continue
    n++
    inView = typeof seen === 'boolean' ? seen : seen(o.position)
    const r = { getContext: () => gl } as unknown as THREE.WebGLRenderer
    o.onBeforeRender(r, null as never, camera, null as never, null as never, null as never)
    o.onAfterRender(r, null as never, camera, null as never, null as never, null as never)
  }
  return n
}

function run(layer: ScreenLabelLayer, camera: THREE.Camera, frames: number, inView: boolean | ((at: THREE.Vector3) => boolean) = true, clip?: THREE.Plane[]): void {
  for (let i = 0; i < frames; i++) {
    now += 16
    layer.update(camera, VIEW, new Set(['r']), 1, FRAME, [], null, clip)
    draw(layer, camera, inView)
  }
}
const shown = (layer: ScreenLabelLayer) => (layer.group.children as THREE.Sprite[]).filter((s) => s.visible && s.material.opacity > 0.99)
/** Long enough for a view to settle, an answer to arrive and a name to fade in. */
const SETTLED = 60

describe('a name is whole or it is not there', () => {
  it('is never tested against the scene pixel by pixel, whatever it names', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('poi', 'Bar', 0, 0), name('place', 'Town', 60, 40), name('housenumber', '12', -60, -20), name('water-name', 'Dock', -60, 60)])
    run(layer, lookingDown45(), SETTLED)
    expect(shown(layer)).toHaveLength(4)
    for (const s of shown(layer)) expect(s.material.depthTest).toBe(false)
  })

  it('is painted after the scene: a see-through road in a later group covered letters', () => {
    const layer = createScreenLabelLayer()
    expect(layer.group.renderOrder).toBeGreaterThan(layer.spots.renderOrder)
    expect(layer.spots.renderOrder).toBeGreaterThan(100)
  })

  it('stays away while its spot is hidden, and a place name does not care', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('poi', 'Bar', 0, 0), name('place', 'Town', 60, 40)])
    run(layer, lookingDown45(), SETTLED, false)
    expect(layer.debug().placed.map((k) => k.split('|')[0])).toEqual(['place'])
    expect(shown(layer)).toHaveLength(1)
  })

  it('shows when nothing answers: a missing name is the worse fault', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('poi', 'Bar')])
    const camera = lookingDown45()
    for (let i = 0; i < 120; i++) { now += 16; layer.update(camera, VIEW, new Set(['r']), 1, FRAME) }
    expect(shown(layer)).toHaveLength(1)
  })

  it('goes with the ground a section plane cuts away, and is not sliced by one', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('place', 'East', 60, 0), name('place', 'West', -60, 0)])
    run(layer, lookingDown45(), SETTLED, true, [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)])
    expect(layer.debug().placed.map((k) => k.split('|')[1])).toEqual(['West'])
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.sprite.vertexShader, fragmentShader: 'a\n#include <clipping_planes_fragment>\nb' }
    shown(layer)[0].material.onBeforeCompile(shader as never, null as never)
    expect(shader.fragmentShader).not.toContain('clipping')
    // On whole pixels: the lines of three.js that this replaces are still the ones there.
    expect(shader.vertexShader).toContain('uLabelView;')
    expect(shader.vertexShader).toContain('floor( at - lens + 0.5 )')
  })
})

describe('asking what is in view', () => {
  it('does not blink when the answers alternate at the edge of a roof', () => {
    let s: { inView: boolean | null; against: number } = { inView: null, against: 0 }
    const seen: boolean[] = []
    for (const a of [true, false, true, false, true]) { s = settleAnswer(s.inView, s.against, a); seen.push(s.inView!) }
    expect(seen).toEqual([true, true, true, true, true])
    s = settleAnswer(s.inView, s.against, false)
    s = settleAnswer(s.inView, s.against, false)
    expect(s.inView).toBe(false)
  })

  it('asks a still view now and then, not every frame', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('poi', 'Bar')])
    const camera = lookingDown45()
    run(layer, camera, SETTLED)
    let asked = 0
    for (let i = 0; i < 300; i++) { now += 16; layer.update(camera, VIEW, new Set(['r']), 1, FRAME); asked += draw(layer, camera, true) }
    expect(asked).toBeGreaterThan(0)
    expect(asked).toBeLessThanOrEqual(5)
  })
})

describe('where a name stands', () => {
  it('is on the ground under it, not on the plane of the site', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('place', 'Hill', 40, 0), name('place', 'Site', -40, 0)])
    const camera = lookingDown45()
    for (let i = 0; i < SETTLED; i++) {
      now += 16
      layer.update(camera, VIEW, new Set(['r']), 1, FRAME, [], null, [], (x) => (x > 0 ? 25 : null))
    }
    const y = shown(layer).map((s) => [Math.round(s.position.x), s.position.y]).sort((a, b) => a[0] - b[0])
    expect(y).toEqual([[-40, 0], [40, 25]])
  })
})

describe('the edges of the view and the panels over it', () => {
  it('measures the free space around a name', () => {
    expect(clearance([10, 20, 110, 40], VIEW)).toBe(10)
    expect(clearance([-5, 20, 95, 40], VIEW)).toBe(-5)
    expect(clearance([100, 100, 200, 120], VIEW, [[230, 0, 400, 800]])).toBe(30)
    expect(clearance([100, 100, 200, 120], VIEW, [[180, 110, 400, 800]])).toBeLessThan(0)
  })

  // 'A long name' is 91 px wide; 200 m away at 45 degrees a metre is about 2.4 px.
  it('leaves out a name the edge or a panel would cut', () => {
    const layer = createScreenLabelLayer()
    const camera = lookingDown45()
    layer.setRegion('r', [name('place', 'A long name', 0, 0), name('place', 'At the edge', -204, 0)])
    run(layer, camera, SETTLED)
    expect(layer.debug().placed.map((k) => k.split('|')[1])).toEqual(['A long name'])
    // A panel opens over its right half.
    for (let i = 0; i < SETTLED; i++) { now += 16; layer.update(camera, VIEW, new Set(['r']), 1, FRAME, [], null, [], null, [[520, 0, 1000, 800]]) }
    expect(shown(layer)).toHaveLength(0)
  })

  it('never shows part of a name while the view is dragged past the edge', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('place', 'A long name', 0, 0)])
    const camera = lookingDown45()
    run(layer, camera, SETTLED)
    let seen = 0
    for (let i = 0; i < 40; i++) {
      camera.position.x += 9
      camera.updateMatrixWorld()
      run(layer, camera, 1)
      const s = layer.group.children[0] as THREE.Sprite | undefined
      if (!s?.visible) continue
      seen++
      const x = ((s.position.clone().project(camera).x + 1) / 2) * VIEW.width
      expect(x - 91 / 2).toBeGreaterThan(0)
    }
    expect(seen).toBeGreaterThan(5)
  })
})

describe('the picture of a name', () => {
  it('has room for ink that leaves the line: italics, stacked accents, marks', () => {
    expect(labelInk({ width: 50 }, 10)).toEqual({ left: 0, right: 50, height: 13.5 })
    const tall = labelInk({ width: 50, actualBoundingBoxLeft: 2, actualBoundingBoxRight: 54, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 6 }, 10)
    expect(tall).toEqual({ left: 2, right: 54, height: 20 })
  })

  it('puts the dot on the place, and a name without one in the middle of it', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('poi', 'Bar', 0, 0), name('place', 'Town', 60, 60)])
    const camera = lookingDown45()
    run(layer, camera, SETTLED)
    const sprites = shown(layer).sort((a, b) => a.position.x - b.position.x)
    expect(sprites[0].center.x).toBeLessThan(0.2)
    expect(sprites[1].center.x).toBe(0.5)
    // The box collisions are judged by follows the picture: it starts at the dot.
    const bar = layer.debug().placedBoxes.find((b) => b.key.startsWith('poi'))!
    expect(bar.box[0]).toBeGreaterThan(VIEW.width / 2 - 8)
    expect(bar.box[0]).toBeLessThan(VIEW.width / 2)
  })
})

describe('names while the view turns slowly', () => {
  it('stay when the frames come unevenly', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [name('poi', 'Bar', 0, 0)])
    const camera = lookingDown45()
    run(layer, camera, SETTLED)
    // 0.06 rad/s, drawn as a long frame and then a short one that catches up.
    for (let i = 0; i < 100; i++) {
      now += i % 2 ? 4 : 36
      if (i % 2) camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), 0.06 * 0.04)
      camera.updateMatrixWorld()
      layer.update(camera, VIEW, new Set(['r']), 1, FRAME)
      draw(layer, camera, true)
      expect(shown(layer)).toHaveLength(1)
    }
  })
})

describe('street names', () => {
  /** A street through (x, y), `half` metres to each side, running `deg` north of east. */
  const street = (text: string, x: number, y: number, half: number, deg = 0): ScreenLabelCandidate => ({
    ...name('road-name', text, x, y),
    along: { nx: half * Math.cos(deg * Math.PI / 180), ny: half * Math.sin(deg * Math.PI / 180) },
  })

  it('lie along the street, whole, and never upside down', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [street('Gran Via', 0, 0, 100, 30)])
    const camera = new THREE.PerspectiveCamera(60, VIEW.width / VIEW.height, 0.1, 10_000)
    camera.position.set(0, 300, 0.001)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    run(layer, camera, SETTLED)
    expect(shown(layer)[0].material.rotation).toBeCloseTo(Math.PI / 6, 2)
    expect(shown(layer)[0].material.depthTest).toBe(false)
    expect(readableAngle(Math.PI, 0)).toBeCloseTo(0, 9)
    expect(readableAngle(-Math.PI * 0.75, 0)).toBeCloseTo(Math.PI / 4, 9)
  })

  it('do not turn over and back near the vertical', () => {
    const up = Math.PI / 2
    expect(readableAngle(up + 0.05, up - 0.05)).toBeCloseTo(up + 0.05, 9)
    expect(readableAngle(up + 0.4, up)).toBeCloseTo(0.4 - up, 9)
  })

  it('stay away when a roof hides one end of them, though their middle is in view', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [street('Gran Via', 0, 0, 100)])
    // The text is about 66 px, 13 m to each side of the middle.
    run(layer, lookingDown45(), SETTLED, (at) => at.x < 8)
    expect(shown(layer)).toHaveLength(0)
    // A roof past the end of the text does not matter, though the street goes on under it.
    run(layer, lookingDown45(), 6 * SETTLED, (at) => at.x < 40)
    expect(shown(layer)).toHaveLength(1)
  })

  it('stay close to the ground while the view looks down on the street', () => {
    const names = (height: number, aimAt: number) => {
      const layer = createScreenLabelLayer()
      layer.setRegion('r', [street('Gran Via', 0, 0, 100), name('place', 'Town', 0, 5), name('poi', 'Bar', 0, -5)])
      const camera = new THREE.PerspectiveCamera(60, VIEW.width / VIEW.height, 0.1, 10_000)
      camera.position.set(0, height, height)
      camera.lookAt(0, aimAt, 0)
      camera.updateMatrixWorld()
      run(layer, camera, SETTLED)
      return layer.debug().placed.map((k) => k.split('|')[0])
    }
    expect(names(30, 0)).toEqual(['road-name'])
    expect(names(30, 30)).toEqual([])
    expect(names(2, 2)).toEqual([])
    expect(labelsWanted(30, 'road-name', -0.2)).toBe(false)
    expect(labelsWanted(2, 'road-name', -1)).toBe(false)
    expect(labelsWanted(30, 'place', -1)).toBe(false)
  })

  it('are left out where the street is shorter than its name', () => {
    const layer = createScreenLabelLayer()
    layer.setRegion('r', [street('Carrer de la Marina', 0, 0, 10)])
    run(layer, lookingDown45(), SETTLED)
    expect(shown(layer)).toHaveLength(0)
  })
})
