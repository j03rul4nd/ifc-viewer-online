// The scene side of pressing the map: selection, distance to the model, snaps,
// keyboard steps, on an invented street where every number is known.
import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createMapObjects, type ModelVolume, type ObjectScene } from './map-object-system'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { groundFrameFor, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { latLonToNormalized, normalizedToLatLon } from './geo-math'

const LAT = 41.38, LON = 2.17
const o = latLonToNormalized(LAT, LON), mToN = 1 / (40_075_016.686 * Math.cos((LAT * Math.PI) / 180))
const ll = (x: number, y: number) => { const p = normalizedToLatLon(o.nx + x * mToN, o.ny + y * mToN); return { lat: p.lat, lon: p.lon } }
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>) => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const features = parseOsmFeatures({ elements: [
  way(1, [[-100, 0], [100, 0]], { highway: 'primary', name: 'Long Street', width: '10' }),
  way(2, [[-100, 60], [100, 60]], { highway: 'residential', name: 'Other Street' }),
] }) as OsmFeature[]
const opts: LayerMeshOptions = { anchorLat: LAT, anchorLon: LON, quality: 'detailed' }

const made: Array<{ dispose(): void }> = []
afterEach(() => { for (const m of made.splice(0)) m.dispose() })
function start(models: ModelVolume[] = []) {
  const scene = new THREE.Scene(), root = new THREE.Group(), k = 1 / mToN
  // East is +x and north is −z in the scene, as geo-system lays it.
  root.matrixAutoUpdate = false
  root.matrix.makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-o.nx, -o.ny, 0))
  scene.add(root)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 5000)
  camera.position.set(0, 120, 0.01); camera.lookAt(0, 0, 0)
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 600 }) as DOMRect
  let now: ObjectScene = { key: {}, features, sources: [], frame: groundFrameFor(opts), profiles: solveSceneVertical(features, opts), at: { lat: LAT, lon: LON } }
  const objects = createMapObjects({
    scene, canvas, camera: () => camera, root: () => root, read: () => now, buildingRoots: () => [],
    shown: () => true, under: () => false, models: () => models,
  })
  made.push(objects)
  return { objects, scene, rebuild: (without: string) => { now = { ...now, key: {}, features: now.features.filter((f) => f.id !== without) } } }
}
const outlined = (scene: THREE.Scene): boolean => !!scene.getObjectByName('map-object-selection')

describe('pressing the map', () => {
  it('selects what is under the point and outlines it', async () => {
    const { objects, scene } = start()
    const s = await objects.pick(300, 300)
    expect(s!.info.name).toBe('Long Street')
    expect(objects.selectedId()).toBe('w1')
    expect(outlined(scene)).toBe(true)
    objects.clear()
    expect(outlined(scene)).toBe(false)
  })
  it('gives nothing between two streets', async () => {
    const { objects } = start()
    expect(await objects.pick(300, 210)).toBeNull()
  })
  it('takes what a fingertip touches when its middle meets nothing', async () => {
    const { objects } = start()
    // The kerb is 5 m from the axis, some 27 pixels in this view; the finger lands 9 past it.
    expect(await objects.pick(300, 264)).toBeNull()
    expect((await objects.pick(300, 264, 12))!.info.id).toBe('w1')
  })
  it('a second press before the first is answered wins', async () => {
    const { objects } = start()
    const [first, second] = await Promise.all([objects.pick(300, 300), objects.select('w2')])
    expect(first).toBeNull()
    expect(second!.info.name).toBe('Other Street')
  })
  it('steps from the keyboard to the next thing around, and back', async () => {
    const { objects } = start()
    await objects.pick(300, 300)
    expect((await objects.step(1))!.info.id).toBe('w2')
    expect((await objects.step(-1))!.info.id).toBe('w1')
    expect(await objects.step(-1)).toBeNull()
  })
  it('lets go of a thing that a rebuild took away', async () => {
    const { objects, scene, rebuild } = start()
    await objects.pick(300, 300)
    rebuild('w1')
    await objects.select('w2') // writes the new index
    expect(await objects.select('w1')).toBeNull()
    expect(outlined(scene)).toBe(true)
  })
})

describe('against the model', () => {
  // Ten metres square, its near side 25 m south of the axis, its base two metres up.
  const box: ModelVolume = { id: 'm', ring: [{ x: -5, z: 25 }, { x: 5, z: 25 }, { x: 5, z: 35 }, { x: -5, z: 35 }], low: 2, high: 12 }
  it('measures from the kerb, and the base over the street', async () => {
    const { objects } = start([box])
    const { gap } = (await objects.pick(300, 300))!
    expect(gap!.horizontalM).toBeCloseTo(20, 0)
    expect(gap!.lowM).toBeCloseTo(2, 0)
    expect(gap!.flatBasis).toBe('shape')
  })
  it('ends where the street ends, not half a width further', async () => {
    const { objects } = start([{ ...box, ring: box.ring.map((p) => ({ x: p.x + 130, z: p.z - 30 })) }])
    // The street ends at x = 100; the model begins at 125.
    expect((await objects.select('w1'))!.gap!.horizontalM).toBeCloseTo(25, 0)
  })
  it('says so when the edge of the street is only a usual width', async () => {
    const { objects } = start([box])
    expect((await objects.select('w2'))!.gap!.flatBasis).toBe('typical')
  })
  it('takes its number off the page when the selection goes', async () => {
    const { objects, scene } = start([box])
    await objects.pick(300, 300)
    const labels: Array<{ element: HTMLElement }> = []
    scene.traverse((c) => { if ('isCSS2DObject' in c) labels.push(c as unknown as { element: HTMLElement }) })
    expect(labels).toHaveLength(2)
    for (const l of labels) document.body.append(l.element) // as the renderer does
    objects.clear()
    expect(labels.some((l) => l.element.isConnected)).toBe(false)
  })
  it('has nothing to say without a model', async () => {
    const { objects } = start()
    expect((await objects.pick(300, 300))!.gap).toBeNull()
  })
})

describe('snapping', () => {
  it('offers the kerbs and the axis of a street', async () => {
    const { objects } = start()
    await objects.select('w1')
    const near = (z: number) => objects.snapsNear(new THREE.Vector3(12, 0, z), 0.6).filter((s) => s.kind === 'edge').map((s) => s.point.z)
    expect(near(-4.8).some((z) => Math.abs(z + 5) < 0.05)).toBe(true)
    expect(near(0.2).some((z) => Math.abs(z) < 0.05)).toBe(true)
    expect(near(2.5)).toEqual([])
  })
})
