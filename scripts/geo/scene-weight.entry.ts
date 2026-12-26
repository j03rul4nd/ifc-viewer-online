// What each layer of a district weighs: triangles, vertices and bytes per mesh, without a browser.
// Run through scene-weight.mjs. The relief is made up, gentle, on the app's own grid: roads and greens
// are laid along its cells, which is most of their triangles.
import * as THREE from 'three'
import { parseOsmFeatures, type OsmFeature } from '../../src/lib/geo/osm-features'
import {
  buildSurfaceLayerSliced, buildLinearLayerSliced, buildWaterMask, solveSceneVerticalSliced, buildTreeLayerSliced,
  buildBridgeLayer, buildPierLayer, type LayerMeshOptions,
} from '../../src/lib/geo/osm-scene'
import { buildBuildingsGeometrySliced } from '../../src/lib/geo/building-mesh'
import { createFacadeMaterial } from '../../src/lib/geo/facade-shader'
import { buildBuildingContactSliced } from '../../src/lib/geo/building-contact'
import { buildFurnitureLayerSliced, buildPlacedSignalLayerSliced } from '../../src/lib/geo/street-furniture'
import { buildWallLayerSliced } from '../../src/lib/geo/wall-mesh'
import { buildInfraLayerSliced } from '../../src/lib/geo/infra-layer'
import { buildEntranceLayerSliced } from '../../src/lib/geo/metro-entrance-mesh'
import { buildYardLayerSliced } from '../../src/lib/geo/station-yard'
import { buildRaisedStationsSliced } from '../../src/lib/geo/elevated-station'
import { sceneEarthworksSteps } from '../../src/lib/geo/street-earthworks'
import { packObjectsSteps } from '../../src/lib/geo/city-batches'
import { createCityLevels, shareOutInstances } from '../../src/lib/geo/city-levels'
import { runSliced } from '../../src/lib/geo/render-scheduler'
import { latLonToNormalized, metresToNormalized } from '../../src/lib/geo/geo-math'
import { samplePatchM, type GroundSamples } from '../../src/lib/geo/ground-samples'

export type Layers = Map<string, THREE.Object3D[]>
/** Processor time per layer of the last district, in ms. */
export const spent = new Map<string, number>()

/** Hills of a few metres over a 2 km patch of 5 m cells. */
function relief(lat: number, lon: number): GroundSamples {
  const grid = 385, v = grid + 1, mToN = metresToNormalized(lat), heights = new Float32Array(v * v)
  for (let y = 0; y < v; y++) for (let x = 0; x < v; x++) heights[y * v + x] = 14 + 9 * Math.sin(x / 37) * Math.cos(y / 53) + 1.5 * Math.sin(x / 9 + y / 13)
  return { centre: latLonToNormalized(lat, lon), sizeN: 2_000 * mToN, grid, heights, coarse: null, near: null, version: 1, anchorElevationM: 14, mToN, exaggeration: 1 }
}

export async function buildDistrict(json: unknown, lat: number, lon: number, withRelief = true): Promise<Layers> {
  const dLat = 700 / 111_320, dLon = dLat / Math.cos((lat * Math.PI) / 180)
  spent.clear()
  const c0 = process.cpuUsage()
  const features = parseOsmFeatures(json, { bbox: { south: lat - dLat, north: lat + dLat, west: lon - dLon, east: lon + dLon } }) as OsmFeature[]
  spent.set('read', process.cpuUsage(c0).user / 1e3)
  const alive = { alive: () => true }
  const n = latLonToNormalized(lat, lon)
  const g = withRelief ? relief(lat, lon) : null
  const sampleGroundM = g ? (x: number, y: number): number => samplePatchM(g, x, y) : null
  const opts = {
    anchorLat: lat, anchorLon: lon, focusN: { nx: n.nx, ny: n.ny }, sampleGroundM, groundGrid: g,
    anchorElevationM: g?.anchorElevationM ?? 0, exaggeration: 1, quality: 'detailed', sun: { azimuthDeg: 150, altitudeDeg: 40 }, assets: null,
  } as unknown as LayerMeshOptions
  const out: Layers = new Map()
  const put = async (key: string, make: () => Promise<unknown>): Promise<void> => {
    const c = process.cpuUsage()
    try {
      const got = await make() as { object?: THREE.Object3D } | THREE.Object3D | null | undefined
      const o = got && 'object' in got && got.object ? got.object : got as THREE.Object3D | null
      if (o) out.set(key, [...(out.get(key) ?? []), o])
    } catch (e) { console.error('layer', key, (e as Error).message.split('\n')[0]) }
    spent.set(key, (spent.get(key) ?? 0) + process.cpuUsage(c).user / 1e3)
  }
  const c1 = process.cpuUsage()
  const mask = buildWaterMask(features, { mToN: 1 / 40_075_016 / Math.cos((lat * Math.PI) / 180) })
  const vertical = await solveSceneVerticalSliced(features, opts, mask, alive)
  if (vertical) opts.vertical = vertical
  for (const kind of ['road', 'rail'] as const) await runSliced(sceneEarthworksSteps(features, opts, kind), alive)
  spent.set('levels', process.cpuUsage(c1).user / 1e3)
  const street = { ...opts, barcelona: false, excludeAt: null } as never
  await put('building', async () => {
    const fp = features.filter((f) => f.kind === 'building' && f.ring && !f.style.raisedStation)
      .map((f) => ({ id: f.id, ring: f.ring!, holes: f.holes, height: f.height, style: f.style, isBuildingPart: f.isBuildingPart }))
    const b = await buildBuildingsGeometrySliced(fp, { ...opts, detail: 'detailed', lit: true, contextTone: 'natural', localOrigin: true, typologyAt: null, genericFacades: true } as never, alive)
    if (!b) return null
    const c = await buildBuildingContactSliced(fp, { anchorLat: lat, anchorLon: lon, anchorElevationM: opts.anchorElevationM, sampleGroundM, exaggeration: 1 } as never, alive)
    if (c) { const m = new THREE.Mesh(c.geometry); m.name = 'building-contact'; if (c.origin) m.position.set(c.origin.x, c.origin.y, 0); out.set('building', [m]) }
    const mesh = new THREE.Mesh(b.geometry, createFacadeMaterial({ sun: opts.sun } as never)); mesh.name = 'osm-buildings'
    mesh.userData.pickRanges = b.ranges
    if (b.origin) mesh.position.set(b.origin.x, b.origin.y, 0)
    return mesh
  })
  for (const k of ['green', 'sand', 'rock', 'water'] as const) await put(k, () => buildSurfaceLayerSliced(features, k, opts, alive) as never)
  await put('pier', async () => buildPierLayer(features, opts))
  for (const k of ['road', 'rail'] as const) await put(k, () => buildLinearLayerSliced(features, k, opts, alive) as never)
  await put('rail', () => buildRaisedStationsSliced(features, { ...(street as object), quality: 'detailed' } as never, alive) as never)
  await put('signal', () => buildPlacedSignalLayerSliced(features, street, alive) as never)
  await put('furniture', () => buildFurnitureLayerSliced(features, street, alive) as never)
  await put('furniture', () => buildEntranceLayerSliced(features, street, alive) as never)
  await put('furniture', () => buildYardLayerSliced(features, { ...(street as object), quality: 'detailed' } as never, alive) as never)
  await put('barrier', () => buildWallLayerSliced(features, street, alive) as never)
  await put('infra', () => buildInfraLayerSliced(features, { ...opts, excludeAt: null } as never, alive) as never)
  await put('bridge', async () => buildBridgeLayer(features, opts))
  await put('tree', () => buildTreeLayerSliced(features, { ...opts, excludeAt: null } as never, alive) as never)
  return out
}

/** What the camera of city-shots draws of these layers, without what other things hide: draws and triangles. */
export function inView(layers: Layers, box: { lat: number; lon: number }, at: { lat: number; lon: number; heading: number; dist: number; up: number }, levels: boolean): { draws: number; triangles: number; most: string } {
  const m = metresToNormalized(box.lat), o = latLonToNormalized(box.lat, box.lon), s = latLonToNormalized(at.lat, at.lon)
  const root = new THREE.Object3D(), scene = new THREE.Scene()
  scene.add(root)
  root.scale.setScalar(1 / m)
  root.position.set(-o.nx / m, -o.ny / m, -14)
  for (const objects of layers.values()) for (const x of objects) root.add(x)
  scene.updateMatrixWorld(true)
  const h = (at.heading * Math.PI) / 180, x = (s.nx - o.nx) / m, y = (s.ny - o.ny) / m
  const camera = new THREE.PerspectiveCamera(60, 1280 / 720, 0.3, 5_000)
  camera.up.set(0, 0, 1)
  camera.position.set(x - Math.sin(h) * at.dist, y - Math.cos(h) * at.dist, at.up)
  camera.lookAt(x, y, at.up > 2 ? 0 : 1.2)
  camera.updateMatrixWorld(true)
  const watch = createCityLevels()
  if (levels) { watch.add(root); watch.update(camera, 720) }
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  let draws = 0, triangles = 0
  const by = new Map<string, number>()
  scene.traverseVisible((n) => {
    const mesh = n as THREE.InstancedMesh, g = mesh.geometry
    if (!mesh.isMesh || !g || (mesh.frustumCulled && !frustum.intersectsObject(mesh))) return
    draws += Math.max(1, g.groups.length)
    const n3 = (g.index?.count ?? g.getAttribute('position').count) / 3 * (mesh.isInstancedMesh ? mesh.count : 1)
    triangles += n3
    by.set(mesh.name, (by.get(mesh.name) ?? 0) + n3)
  })
  for (const objects of layers.values()) for (const x of objects) root.remove(x)
  const most = [...by].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${Math.round(v / 1e3)}k`).join(', ')
  return { draws, triangles, most }
}

/** The same objects as the app hands them to the card. */
export function pack(objects: THREE.Object3D[], lat: number, cells = false): { ms: number; longest: number } {
  shareOutInstances(objects, metresToNormalized(lat))
  const steps = packObjectsSteps(objects, metresToNormalized(lat), cells)
  const t0 = performance.now()
  let longest = 0, at = t0
  while (!steps.next().done) { const now = performance.now(); longest = Math.max(longest, now - at); at = now }
  return { ms: performance.now() - t0, longest }
}

export { THREE }
