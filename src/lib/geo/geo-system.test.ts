// ─── geo-system tests ─────────────────────────────────────────────────────────
// The basemap engine is mocked — these tests cover the LIFECYCLE contract:
// scoped env overrides + exact restoration (INV-3), geoRoot transform
// composition (INV-2), projection re-registration, and leak-free re-enable.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as THREE from 'three'
import { QUIET_REDRAW_MS, redrawInterval } from '../perf/render-governor'
import { createGeoSystem, type GeoSystemContext } from './geo-system'
import { composeGeoRootTransform, WEB_MERCATOR_WORLD_M, cosLatScale, latLonToTile } from './geo-math'
import type { GeoPlacement, MapProvider } from './geo-types'
import { hazeRangeFor } from './atmosphere'
import { LIGHT_PRESETS } from './map-look'
import type { MapStyleId } from './basemap/map-styles'
import { SCENE_THEMES } from '../../theme/sceneTheme'
import type { SceneReport } from './scene-budget'
import type { FeatureLayerVisibility } from './geo-system'

// ── basemap-engine mock ─────────────────────────────────────────────────────────

const fakeEngine = {
  group: new THREE.Group(),
  onDegraded: null as ((d: boolean) => void) | null,
  setProvider: vi.fn(),
  setCamera: vi.fn(),
  setResolution: vi.fn(),
  update: vi.fn(),
  isChanging: vi.fn(() => false),
  setHole: vi.fn(),
  setRelief: vi.fn(),
  setQuality: vi.fn(),
  getQuality: vi.fn(() => 'balanced'),
  setLabelKeepOut: vi.fn(),
  setCapturing: vi.fn(),
  setLabelGround: vi.fn(),
  setCacheShare: vi.fn(),
  setTint: vi.fn(),
  getAttributions: vi.fn(() => ['© Test']),
  getGpuBytesEstimate: vi.fn(() => 42),
  dispose: vi.fn(),
}

vi.mock('./basemap-engine', () => ({
  createBasemapEngine: () => fakeEngine,
}))

// ── city-lod mock ───────────────────────────────────────────────────────────────
// The far city starts a worker and reads a TileJSON; neither belongs in a test
// of the map's own lifecycle.

const fakeCells = { cells: 0, log: [] as string[] }
vi.mock('./city-lod', () => ({
  createCityLod: () => ({
    hold: () => { fakeCells.log.push('hold') }, release: () => { fakeCells.log.push('release') },
    settled: async () => { fakeCells.log.push('settled') },
    group: new THREE.Group(),
    setSource: vi.fn(), setExclude: vi.fn(), setTone: vi.fn(), setBudget: vi.fn(),
    setStreets: vi.fn(), setOwnedStreets: vi.fn(), streetTint: new THREE.Color(),
    update: vi.fn(), dispose: vi.fn(), contextRestored: vi.fn(), changing: () => false,
    stats: () => ({ cells: fakeCells.cells, mid: 0, far: 0, farTiles: 0, triangles: 0, streetTriangles: 0, buildings: 0, inFlight: 0, bytes: 0, wanted: 0, lastError: null }),
  }),
}))
vi.mock('./basemap/tilejson', () => ({ loadTileJson: () => Promise.reject(new Error('offline in tests')) }))

// ── geo-terrain mock (terrain-sync tests) ───────────────────────────────────────

interface FakePatch {
  group: THREE.Group
  anchorElevation: number
  zoom: number
  centerTx: number
  centerTy: number
  sampleGroundM: (nx: number, ny: number) => number
  redrape: ReturnType<typeof vi.fn>
  setStyle: ReturnType<typeof vi.fn>
  setExaggeration: ReturnType<typeof vi.fn>
  setLook: ReturnType<typeof vi.fn>
  setPavement: ReturnType<typeof vi.fn>
  setTint: ReturnType<typeof vi.fn>
  setDetailView: ReturnType<typeof vi.fn>
  detailChanging: () => boolean
  dispose: ReturnType<typeof vi.fn>
}

const terrainMock = vi.hoisted(() => ({
  patches: [] as unknown[],
  buildTerrainPatch: vi.fn(),
}))

vi.mock('./geo-terrain', () => ({
  buildTerrainPatch: terrainMock.buildTerrainPatch,
  tileNormalizedCenter: (tx: number, ty: number, zoom: number) => {
    const n = Math.pow(2, zoom)
    return { nx: (tx + 0.5) / n - 0.5, ny: 0.5 - (ty + 0.5) / n, size: 1 / n }
  },
  TERRAIN_EDGE_FADE: 0.12,
}))

function fakePatches(): FakePatch[] {
  return terrainMock.patches as FakePatch[]
}

// ── props-scene mock (pipeline failure isolation) ───────────────────────────────
// The vehicle builder is the one a test can make throw on demand: it only runs
// while scenery is switched on, which no other test here does.

const propsMock = vi.hoisted(() => ({ explode: false }))

vi.mock('./props-scene', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./props-scene')>()
  return {
    ...actual,
    buildVehicleLayer: (...args: Parameters<typeof actual.buildVehicleLayer>) => {
      if (propsMock.explode) throw new Error('vehicle builder exploded')
      return actual.buildVehicleLayer(...args)
    },
  }
})

// ── Context fixture ─────────────────────────────────────────────────────────────

interface Fixture {
  ctx: GeoSystemContext
  scene: THREE.Scene
  persp: THREE.PerspectiveCamera
  ortho: THREE.OrthographicCamera
  controls: {
    maxDistance: number
    maxPolarAngle: number
    getPosition: (out: THREE.Vector3) => THREE.Vector3
    getTarget: (out: THREE.Vector3) => THREE.Vector3
    setLookAt: ReturnType<typeof vi.fn>
  }
  flags: { grid: boolean; tuneLock: boolean; pointer: boolean }
  projectionListeners: Array<(c: THREE.Camera) => void>
  bounds: { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } } | null
}

function makeFixture(): Fixture {
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x0a0a0c, 80, 200)
  const persp = new THREE.PerspectiveCamera(45, 1, 0.1, 1000)
  persp.position.set(0, 100, 0)
  persp.lookAt(0, 0, 0)
  persp.updateMatrixWorld(true)
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000)

  const flags = { grid: true, tuneLock: false, pointer: false }
  const projectionListeners: Array<(c: THREE.Camera) => void> = []
  const controls = {
    maxDistance: 500,
    maxPolarAngle: Math.PI,
    getPosition: (out: THREE.Vector3) => out.set(0, 100, 0),
    getTarget: (out: THREE.Vector3) => out.set(0, 0, 0),
    setLookAt: vi.fn(),
  }

  const fixture: Fixture = {
    scene, persp, ortho, controls, flags, projectionListeners,
    bounds: { center: { x: 0, y: 5, z: 0 }, size: { x: 20, y: 10, z: 20 } },
    ctx: {
      scene,
      perspCamera: persp,
      orthoCamera: ortho,
      getActiveCamera: () => persp,
      renderer: {
        domElement: {
          getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
        },
        getSize: (v: THREE.Vector2) => v.set(100, 100),
        getPixelRatio: () => 1,
      } as unknown as THREE.WebGLRenderer,
      controls,
      onProjectionChanged: (cb) => {
        projectionListeners.push(cb)
        return () => {
          const i = projectionListeners.indexOf(cb)
          if (i !== -1) projectionListeners.splice(i, 1)
        }
      },
      getGridVisible: () => flags.grid,
      setGridVisible: (v) => { flags.grid = v },
      setSceneTuneLock: (locked) => { flags.tuneLock = locked },
      setPointerSuppressed: (s) => { flags.pointer = s },
      getActiveModelBounds: () => fixture.bounds,
    },
  }
  return fixture
}

const PLACEMENT: GeoPlacement = {
  lat: 41.3851, lon: 2.1734, rotationDeg: 30, heightOffsetM: 0,
  source: 'ifc', confidence: 'high',
}

const PROVIDER: MapProvider = {
  id: 'osm', kind: 'streets', urlTemplate: 'https://t.example.com/{z}/{x}/{y}.png',
  attribution: '© Test', maxZoom: 19, tileDimension: 256,
  requiresTermsNotice: false, homepage: '', lastReviewed: '2026-06',
}

beforeEach(() => {
  vi.clearAllMocks()
  fakeEngine.group = new THREE.Group()
  fakeEngine.onDegraded = null
  terrainMock.patches.length = 0
  terrainMock.buildTerrainPatch.mockImplementation(async (placement: GeoPlacement) => {
    const t = latLonToTile(placement.lat, placement.lon, 15)
    const patch: FakePatch = {
      group: new THREE.Group(),
      anchorElevation: 100,
      zoom: 15,
      centerTx: t.x,
      centerTy: t.y,
      // A real patch answers this for every point on it, and the layers ask.
      // Without it any test that builds geometry over terrain throws.
      sampleGroundM: () => 100,
      redrape: vi.fn(async () => { /* drape swapped */ }),
      setStyle: vi.fn(),
      setExaggeration: vi.fn(),
      setLook: vi.fn(),
      setDetailView: vi.fn(),
      detailChanging: () => false,
      setPavement: vi.fn(),
      setTint: vi.fn(),
      dispose: vi.fn(),
    }
    terrainMock.patches.push(patch)
    return patch
  })
})

afterEach(() => {
  vi.useRealTimers()
})

// ── Tests ───────────────────────────────────────────────────────────────────────

describe('geo-system · how often the map is drawn', () => {
  it('waits while nothing moves, and draws every frame while tiles arrive', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    const every = f.scene.getObjectByName('geo-root')!.userData.redrawEveryMs as () => number
    expect(every()).toBe(QUIET_REDRAW_MS)
    fakeEngine.isChanging.mockReturnValueOnce(true)
    expect(every()).toBe(0)
    expect(every()).toBe(QUIET_REDRAW_MS)
    // Nothing the map puts at the root of the scene makes it draw every tick.
    const own = f.scene.children.filter((c) => c.name === 'geo-root' || c.name === 'geo-model-staging')
    expect(own).toHaveLength(2)
    expect(redrawInterval(own, () => false)).toBe(QUIET_REDRAW_MS)
    geo.disable()
  })
})

describe("geo-system · a look's light", () => {
  const night = LIGHT_PRESETS.night
  const vector = (styleId: MapStyleId): MapProvider => ({ ...PROVIDER, id: `vt-${styleId}`, vector: { tileJsonUrl: 'x', styleId } })
  const last = (f: { mock: { calls: unknown[][] } }) => f.mock.calls[f.mock.calls.length - 1][0]

  it('puts a map made for the day under the whole night, and a night map under a gentle one', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, vector('standard'))
    await geo.setTerrain(true)
    const patch = fakePatches()[0]
    geo.setMapLook('night')
    // The buttons change the look first and the map after it: until the dark
    // drape is painted the relief still shows the bright one.
    expect(last(fakeEngine.setTint)).toBe(night.groundTint)
    expect(last(patch.setTint)).toBe(night.groundTint)
    let painted = (): void => {}
    patch.redrape.mockImplementationOnce(() => new Promise<void>((r) => { painted = r }))
    geo.setProvider(vector('dark'))
    expect(last(fakeEngine.setTint)).toBe(night.mapTint)
    expect(last(patch.setTint)).toBe(night.groundTint)
    painted(); await Promise.resolve(); await Promise.resolve()
    expect(last(patch.setTint)).toBe(night.mapTint)
    geo.dispose()
  })

  it('lights the city the same under the light and the dark UI, and gives the fill back', async () => {
    const seen: number[] = []
    for (const theme of ['light', 'dark'] as const) {
      const f = makeFixture()
      const own = SCENE_THEMES[theme].ambientIntensity
      const hemi = new THREE.HemisphereLight(0xffffff, 0, own)
      f.scene.add(hemi)
      const geo = createGeoSystem(f.ctx)
      await geo.enable(PLACEMENT, PROVIDER)
      geo.setMapLook('daylight')
      seen.push(hemi.intensity)
      geo.disable()
      expect(hemi.intensity).toBe(own)
    }
    expect(seen[0]).toBe(seen[1])
  })
})

describe('geo-system · enable/disable lifecycle (INV-3)', () => {
  it('applies the scoped environment overrides on enable', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)

    expect(f.persp.far).toBe(60_000)
    expect(f.ortho.far).toBe(60_000)
    // The haze is in proportion to the view (atmosphere.ts): the fixture's
    // camera is 100 m from its target.
    const haze = hazeRangeFor(100)
    expect((f.scene.fog as THREE.Fog).near).toBe(haze.nearM)
    expect((f.scene.fog as THREE.Fog).far).toBe(haze.farM)
    // And a look's sky is a dome that turns with the camera, not a screen gradient.
    geo.setMapLook('daylight')
    expect((f.scene.background as THREE.Texture).mapping).toBe(THREE.EquirectangularReflectionMapping)
    expect(f.controls.maxDistance).toBe(30_000)
    expect(f.controls.maxPolarAngle).toBeCloseTo((88 * Math.PI) / 180, 6)
    expect(f.flags.grid).toBe(false)
    expect(f.flags.tuneLock).toBe(true)
    expect(f.scene.getObjectByName('geo-root')).toBeTruthy()
    expect(fakeEngine.setProvider).toHaveBeenCalledWith(PROVIDER)
    expect(fakeEngine.setCamera).toHaveBeenCalledWith(f.persp)
    expect(geo.isActive()).toBe(true)
    geo.dispose()
  })

  it('restores EVERY touched value exactly on disable', async () => {
    const f = makeFixture()
    const before = {
      perspNear: f.persp.near, perspFar: f.persp.far,
      orthoNear: f.ortho.near, orthoFar: f.ortho.far,
      fogNear: (f.scene.fog as THREE.Fog).near, fogFar: (f.scene.fog as THREE.Fog).far,
      maxDistance: f.controls.maxDistance, maxPolarAngle: f.controls.maxPolarAngle,
      grid: f.flags.grid, children: f.scene.children.length,
    }
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.disable()

    expect({
      perspNear: f.persp.near, perspFar: f.persp.far,
      orthoNear: f.ortho.near, orthoFar: f.ortho.far,
      fogNear: (f.scene.fog as THREE.Fog).near, fogFar: (f.scene.fog as THREE.Fog).far,
      maxDistance: f.controls.maxDistance, maxPolarAngle: f.controls.maxPolarAngle,
      grid: f.flags.grid, children: f.scene.children.length,
    }).toEqual(before)
    expect(f.flags.tuneLock).toBe(false)
    expect(f.flags.pointer).toBe(false)
    expect(fakeEngine.dispose).toHaveBeenCalled()
    // Camera pose restored via an animated setLookAt back to the snapshot
    const calls = f.controls.setLookAt.mock.calls
    const lastCall = calls[calls.length - 1]
    expect(lastCall?.slice(0, 6)).toEqual([0, 100, 0, 0, 0, 0])
    expect(geo.isActive()).toBe(false)
  })

  it('10× enable/disable cycles leave the scene at baseline (leak check)', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    const baseline = f.scene.children.length
    for (let i = 0; i < 10; i++) {
      await geo.enable(PLACEMENT, PROVIDER)
      geo.disable()
    }
    expect(f.scene.children.length).toBe(baseline)
    expect(f.projectionListeners).toHaveLength(0)
  })

  it('enable is idempotent while active', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.enable(PLACEMENT, PROVIDER)
    expect(f.scene.children.filter((c) => c.name === 'geo-root')).toHaveLength(1)
    geo.dispose()
  })
})

describe('geo-system · placement transform (INV-2)', () => {
  it('applies composeGeoRootTransform output to the geoRoot', async () => {
    const f = makeFixture()
    f.bounds = { center: { x: 10, y: 5, z: -20 }, size: { x: 20, y: 10, z: 20 } }
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)

    const expected = composeGeoRootTransform({
      placement: PLACEMENT,
      anchorScene: { x: 10, z: -20 },
      modelMinY: 0, // center.y 5 − size.y/2
    })
    const root = f.scene.getObjectByName('geo-root')!
    expect(root.position.x).toBeCloseTo(expected.position.x, 4)
    expect(root.position.y).toBeCloseTo(expected.position.y, 6)
    expect(root.position.z).toBeCloseTo(expected.position.z, 4)
    expect(root.scale.x).toBeCloseTo(WEB_MERCATOR_WORLD_M * cosLatScale(PLACEMENT.lat), 2)

    const q = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), expected.yawRad)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), expected.tiltRad))
    expect(root.quaternion.angleTo(q)).toBeCloseTo(0, 6)
    geo.dispose()
  })

  it('the model itself is never moved — only the geoRoot receives the transform', async () => {
    const f = makeFixture()
    const model = new THREE.Group()
    model.name = 'ifc-model-pivot-test'
    f.scene.add(model)
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    expect(model.position.lengthSq()).toBe(0)
    expect(model.scale.x).toBe(1)
    geo.dispose()
  })
})

describe('geo-system · camera & picking', () => {
  it('re-registers the camera on projection swap', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    fakeEngine.setCamera.mockClear()
    f.projectionListeners.forEach((cb) => cb(f.ortho))
    expect(fakeEngine.setCamera).toHaveBeenCalledWith(f.ortho)
    geo.dispose()
  })

  it('pickGround inverts a straight-down centre ray to the anchor lat/lon', async () => {
    const f = makeFixture()
    f.bounds = { center: { x: 0, y: 5, z: 0 }, size: { x: 20, y: 10, z: 20 } }
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    // Camera sits at (0,100,0) looking at the origin — the canvas centre ray
    // hits the ground plane at the anchor, whose geographic position is the
    // placement lat/lon by construction.
    const hit = geo.pickGround(50, 50)
    expect(hit).not.toBeNull()
    expect(hit!.lat).toBeCloseTo(PLACEMENT.lat, 4)
    expect(hit!.lon).toBeCloseTo(PLACEMENT.lon, 4)
    geo.dispose()
  })

  it('exposes north direction from the placement yaw', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable({ ...PLACEMENT, rotationDeg: 0 }, PROVIDER)
    const n = geo.getNorthDirection()
    expect(n.x).toBeCloseTo(0, 6)
    expect(n.z).toBeCloseTo(-1, 6)
    geo.dispose()
  })
})

// ── Terrain sync (provider switch + placement moves) ────────────────────────────

const PROVIDER2: MapProvider = {
  ...PROVIDER,
  id: 'esri-imagery',
  kind: 'satellite',
  urlTemplate: 'https://sat.example.com/{z}/{y}/{x}',
}

describe('geo-system · terrain sync', () => {
  it('redrapes the active terrain when the provider switches (BUG-1)', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)
    expect(terrainMock.buildTerrainPatch).toHaveBeenCalledTimes(1)
    const patch = fakePatches()[0]

    geo.setProvider(PROVIDER2)
    expect(patch.redrape).toHaveBeenCalledWith(PROVIDER2)
    expect(terrainMock.buildTerrainPatch).toHaveBeenCalledTimes(1) // DEM untouched
    geo.dispose()
  })

  it('does nothing terrain-related on provider switch when terrain is off', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setProvider(PROVIDER2)
    expect(terrainMock.buildTerrainPatch).not.toHaveBeenCalled()
    geo.dispose()
  })

  it('passes the active provider and model span into the patch build', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)
    const [placementArg, providerArg, optsArg] = terrainMock.buildTerrainPatch.mock.calls[0]
    expect(placementArg.lat).toBe(PLACEMENT.lat)
    expect(providerArg).toBe(PROVIDER)
    expect(optsArg.modelSpanM).toBeCloseTo(Math.hypot(20, 20), 6)
    geo.dispose()
  })

  it('rebuilds (debounced) after the placement leaves the centre tile', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)
    const first = fakePatches()[0]

    geo.setPlacement({ ...PLACEMENT, lat: PLACEMENT.lat + 1 }) // ≫ 1 tile at z15
    expect(terrainMock.buildTerrainPatch).toHaveBeenCalledTimes(1) // not yet — debounced
    await vi.advanceTimersByTimeAsync(800)
    expect(first.dispose).toHaveBeenCalled()
    expect(terrainMock.buildTerrainPatch).toHaveBeenCalledTimes(2)
    // The rebuild used the NEW placement
    const rebuiltWith = terrainMock.buildTerrainPatch.mock.calls[1][0] as GeoPlacement
    expect(rebuiltWith.lat).toBeCloseTo(PLACEMENT.lat + 1, 9)
    geo.dispose()
  })

  it('does NOT rebuild for nudges inside the same tile', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)

    geo.setPlacement({ ...PLACEMENT, lat: PLACEMENT.lat + 1e-7 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(terrainMock.buildTerrainPatch).toHaveBeenCalledTimes(1)
    geo.dispose()
  })

  it('disable cancels a pending placement rebuild', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)

    geo.setPlacement({ ...PLACEMENT, lat: PLACEMENT.lat + 1 })
    geo.disable()
    await vi.advanceTimersByTimeAsync(2000)
    expect(terrainMock.buildTerrainPatch).toHaveBeenCalledTimes(1)
    expect(fakePatches()[0].dispose).toHaveBeenCalled()
    geo.dispose()
  })

  it('terrain toggled off disposes the patch and provider switches stop redraping', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)
    const patch = fakePatches()[0]
    await geo.setTerrain(false)
    expect(patch.dispose).toHaveBeenCalled()
    geo.setProvider(PROVIDER2)
    expect(patch.redrape).not.toHaveBeenCalled()
    geo.dispose()
  })

  it('clips a 4-plane hole in the flat basemap under the patch, restored on teardown', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)

    const callsAfterBuild = fakeEngine.setHole.mock.calls
    const lastHole = callsAfterBuild[callsAfterBuild.length - 1][0] as THREE.Plane[] | null
    expect(Array.isArray(lastHole)).toBe(true)
    expect(lastHole).toHaveLength(4)
    // World-space planes: with the huge geoRoot scale the normals must still
    // be unit length (Plane.applyMatrix4 renormalizes).
    for (const p of lastHole!) expect(p.normal.length()).toBeCloseTo(1, 6)

    await geo.setTerrain(false)
    const last = fakeEngine.setHole.mock.calls[fakeEngine.setHole.mock.calls.length - 1][0]
    expect(last).toBeNull()
    geo.dispose()
  })

  it('re-applies sticky style and exaggeration to rebuilt patches', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setTerrainStyle('hypsometric')
    geo.setTerrainExaggeration(2)
    await geo.setTerrain(true)

    const first = fakePatches()[0]
    expect(first.setStyle).toHaveBeenCalledWith('hypsometric')
    expect(first.setExaggeration).toHaveBeenCalledWith(2)

    // Live changes forward to the active patch…
    geo.setTerrainExaggeration(3)
    expect(first.setExaggeration).toHaveBeenCalledWith(3)

    // …and survive a placement-driven rebuild.
    geo.setPlacement({ ...PLACEMENT, lat: PLACEMENT.lat + 1 })
    await vi.advanceTimersByTimeAsync(800)
    const second = fakePatches()[1]
    expect(second.setStyle).toHaveBeenCalledWith('hypsometric')
    expect(second.setExaggeration).toHaveBeenCalledWith(3)
    geo.dispose()
  })

  it('re-applies the sticky advanced look, clamped, to rebuilt patches', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    // Out-of-range values must never reach the patch — the system clamps.
    geo.setTerrainLook({
      sunAzimuth: 400, sunAltitude: 200, softness: 0.25,
      occlusion: 5, detail: 0.4, contourInterval: 10,
    })
    await geo.setTerrain(true)

    const first = fakePatches()[0]
    expect(first.setLook).toHaveBeenCalledWith(
      expect.objectContaining({ sunAzimuth: 40, sunAltitude: 90, occlusion: 1, detail: 0.4 }),
    )

    // Live changes forward to the active patch…
    geo.setTerrainLook({ sunAzimuth: 120, sunAltitude: 30, softness: 1, occlusion: 0, detail: 0, contourInterval: 0 })
    expect(first.setLook).toHaveBeenCalledWith(expect.objectContaining({ sunAzimuth: 120 }))

    // …and survive a placement-driven rebuild.
    geo.setPlacement({ ...PLACEMENT, lat: PLACEMENT.lat + 1 })
    await vi.advanceTimersByTimeAsync(800)
    expect(fakePatches()[1].setLook).toHaveBeenCalledWith(expect.objectContaining({ sunAzimuth: 120 }))
    geo.dispose()
  })
})

// ── Surrounding features: one query per neighbourhood ─────────────────────────
//
// Overpass is a shared public service with rate limits, and the query takes
// seconds. Toggling the surroundings off and on, or re-enabling map mode at the
// same site, must rebuild from the reply already in memory — otherwise the
// control feels broken and the service gets hammered for bytes we are holding.

describe('geo-system · OSM feature cache', () => {
  /** Fake worker that answers one canned reply and counts how often it is built. */
  class FakeBuildingsWorker {
    static built = 0
    onmessage: ((e: MessageEvent<unknown>) => void) | null = null
    onerror: ((e: ErrorEvent) => void) | null = null
    constructor() { FakeBuildingsWorker.built++ }
    postMessage(msg: { id: string }): void {
      queueMicrotask(() => {
        this.onmessage?.({
          data: {
            type: 'buildings',
            id: msg.id,
            features: [{
              id: 'w1',
              kind: 'building',
              // ~220 m north of the placement. ON the placement it would be
              // suppressed as the mapped twin of the model itself, which is
              // correct behaviour and would leave these tests with no mesh.
              ring: [
                { lat: 41.3871, lon: 2.1734 }, { lat: 41.3872, lon: 2.1734 },
                { lat: 41.3872, lon: 2.1735 }, { lat: 41.3871, lon: 2.1735 },
              ],
              height: { heightM: 12, minHeightM: 0, estimated: false },
              style: { roofShape: 'flat', roofHeightM: 0 },
            }],
            counts: { building: 1, water: 0, green: 0, tree: 0, bridge: 0 },
            truncated: false,
          },
        } as MessageEvent<unknown>)
      })
    }
    terminate(): void { /* no-op */ }
  }

  const originalWorker = globalThis.Worker

  beforeEach(() => {
    FakeBuildingsWorker.built = 0
    ;(globalThis as { Worker: unknown }).Worker = FakeBuildingsWorker
  })
  afterEach(() => {
    ;(globalThis as { Worker: unknown }).Worker = originalWorker
  })

  it('queries once, then rebuilds from memory when toggled off and on', async () => {
    const geo = createGeoSystem(makeFixture().ctx)
    await geo.enable(PLACEMENT, PROVIDER)

    const first = await geo.setBuildings(true)
    expect(first.status).toBe('ready')
    expect(FakeBuildingsWorker.built).toBe(1)

    await geo.setBuildings(false)
    const second = await geo.setBuildings(true)

    expect(second.status).toBe('ready')
    expect(FakeBuildingsWorker.built).toBe(1) // served from cache
    if (second.status === 'ready') expect(second.counts.building).toBe(1)
  })

  // Enabling map mode re-applies the persisted surroundings preference, and a
  // deep link (`?map=buildings`) or an SDK host asks for the same thing a
  // moment later. Both used to run: two queries against a shared public service
  // for one neighbourhood, and the loser of the token race resolved 'off' —
  // which the panel wrote as "idle, zero buildings" over a district that was
  // plainly on screen, so the per-layer toggles and the count never appeared.
  it('two callers asking for the same thing share one query', async () => {
    const geo = createGeoSystem(makeFixture().ctx)
    await geo.enable(PLACEMENT, PROVIDER)

    const [a, b] = await Promise.all([geo.setBuildings(true), geo.setBuildings(true)])

    expect(FakeBuildingsWorker.built).toBe(1)
    expect(a.status).toBe('ready')
    expect(b.status).toBe('ready')
  })

  // Different targets cannot share a run, so they QUEUE. Overlapping them let an
  // 'off' land after an 'on' and tear the layers down behind it.
  it('runs an off and an on in the order they were asked for', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })

    const off = geo.setBuildings(false)
    const on = geo.setBuildings(true)
    const [, onResult] = await Promise.all([off, on])

    expect(onResult.status).toBe('ready')
    let hit: THREE.Object3D | undefined
    f.scene.traverse((o) => { if (o.name === 'osm-buildings') hit = o })
    expect(hit).toBeDefined()
    geo.dispose()
  })

  // THE CASCADE swaps each layer in place. A burst of rebuilds — a tone
  // flipped twice, a layer toggled mid-build — must leave exactly one copy of
  // every layer, never two stacked and never none.
  it('leaves one copy of the district after a burst of rebuilds', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)
    geo.setContextTone('neutral')
    geo.setContextTone('natural')
    geo.setContextTone('neutral')
    // Let every scheduled phase run out.
    for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0))
    let meshes = 0
    f.scene.traverse((o) => { if (o.name === 'osm-buildings') meshes++ })
    expect(meshes).toBe(1)
    geo.dispose()
  })

  it('a cadastre that answers half way does not start the district again', async () => {
    const f = makeFixture()
    const house = (id: string, north: number) => ({
      id, kind: 'building', height: { heightM: 12, minHeightM: 0, estimated: false }, style: { roofShape: 'flat', roofHeightM: 0 },
      ring: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ({ lat: 41.3871 + north + a * 1e-4, lon: 2.1734 + b * 1e-4 })),
    })
    let late: (() => void) | null = null
    ;(globalThis as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent<unknown>) => void) | null = null
      onerror = null
      terminate(): void { /* no-op */ }
      postMessage(msg: { id: string }): void {
        const say = (data: object): void => this.onmessage?.({ data: { id: msg.id, truncated: false, sources: [], ...data } } as MessageEvent<unknown>)
        late = () => say({ type: 'catastro-update', upsert: [house('w2', 0.001)], removed: [], counts: { building: 2 }, overture: 0, catastro: { added: 1, fused: 0 } })
        queueMicrotask(() => say({ type: 'done', features: [house('w1', 0), ...['green', 'rock', 'pier'].map((kind, k) => ({ ...house(`w${k + 5}`, 0.002 + k * 0.001), kind }))], counts: { building: 1 }, catastroPending: true, catastroStatus: 'pending' }))
      }
    }
    const geo = createGeoSystem(f.ctx)
    const seen: number[] = []
    geo.setSceneReportCallback((r) => {
      if (r.phase !== 'building') return
      seen.push(r.progress)
      if (r.progress > 0 && late) { const go = late; late = null; go() }
    })
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)
    await geo.settled()
    // The district ran to its end before anything began again.
    const again = seen.findIndex((p, i) => i > 0 && p < seen[i - 1])
    expect(again).toBeGreaterThan(1)
    expect(seen[again - 1]).toBe(1)
    expect((await geo.getOsmContext())?.features.map((x) => x.id)).toEqual(expect.arrayContaining(['w1', 'w2']))
    geo.dispose()
  })

  it('houses, gardens and more houses all at once leave the first district to end, and then draw one more', async () => {
    const f = makeFixture()
    const house = (id: string, north: number) => ({
      id, kind: 'building', height: { heightM: 12, minHeightM: 0, estimated: false }, style: { roofShape: 'flat', roofHeightM: 0 },
      ring: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ({ lat: 41.3871 + north + a * 1e-4, lon: 2.1734 + b * 1e-4 })),
    })
    let late: (() => void) | null = null
    ;(globalThis as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent<unknown>) => void) | null = null
      onerror = null
      terminate(): void { /* no-op */ }
      postMessage(msg: { id: string }): void {
        const say = (data: object): void => this.onmessage?.({ data: { id: msg.id, truncated: false, sources: [], ...data } } as MessageEvent<unknown>)
        const part = (upsert: object[], more: boolean): void => say({ type: 'catastro-update', upsert, removed: [], counts: { building: 2 }, overture: 0, catastro: { added: 1, fused: 0 }, more })
        late = () => {
          part([house('w2', 0.001)], true)
          part([{ ...house('g1', 0.005), kind: 'green' }], true)
          part([house('w3', 0.006)], true)
          part([{ ...house('g2', 0.007), kind: 'green' }], false)
        }
        queueMicrotask(() => say({ type: 'done', features: [house('w1', 0), ...['green', 'rock', 'pier'].map((kind, k) => ({ ...house(`w${k + 5}`, 0.002 + k * 0.001), kind }))], counts: { building: 1 }, catastroPending: true, catastroStatus: 'pending' }))
      }
    }
    const geo = createGeoSystem(f.ctx)
    const seen: number[] = []
    geo.setSceneReportCallback((r) => {
      if (r.phase !== 'building') return
      seen.push(r.progress)
      if (r.progress > 0 && late) { const go = late; late = null; go() }
    })
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)
    await geo.settled()
    // The district ran to its end before anything began again.
    const again = seen.findIndex((p, i) => i > 0 && p < seen[i - 1])
    expect(again).toBeGreaterThan(1)
    expect(seen[again - 1]).toBe(1)
    expect(seen.filter((p, k) => k > 0 && p < seen[k - 1])).toHaveLength(1)
    expect((await geo.getOsmContext())?.features.map((x) => x.id)).toEqual(expect.arrayContaining(['w1', 'w2', 'g1', 'w3', 'g2']))
    geo.dispose()
  })

  // On a busy evening the full answer takes 40 s and more: the scene is drawn
  // from what answers at once, and completed when the rest arrives.
  it('draws the first city at once and completes it with the full answer', async () => {
    const f = makeFixture()
    const sent: Array<(extra: object, features: unknown[]) => void> = []
    const house = (id: string, north: number) => ({
      id, kind: 'building', height: { heightM: 12, minHeightM: 0, estimated: false }, style: { roofShape: 'flat', roofHeightM: 0 },
      ring: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ({ lat: 41.3871 + north + a * 1e-4, lon: 2.1734 + b * 1e-4 })),
    })
    const terminate = vi.fn()
    ;(globalThis as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent<unknown>) => void) | null = null
      onerror = null
      terminate = terminate
      postMessage(msg: { id: string }): void {
        const send = (extra: object, features: unknown[]): void => this.onmessage?.({
          data: { type: 'done', id: msg.id, features, counts: { building: features.length }, truncated: false, ...extra },
        } as MessageEvent<unknown>)
        sent.push(send)
        queueMicrotask(() => send({ cityPending: true, fallback: true }, [house('w1', 0)]))
      }
    }
    const geo = createGeoSystem(f.ctx)
    const reports: Array<{ thinCity?: boolean }> = []
    geo.setSceneReportCallback((r) => { reports.push(r) })
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    const first = await geo.setBuildings(true)
    expect(first).toMatchObject({ status: 'ready', fallback: true })
    expect(terminate).not.toHaveBeenCalled()

    sent[0]({ completes: true }, [house('w1', 0), house('w2', 0.001)])
    expect(terminate).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 0))
    expect((await geo.getOsmContext())?.features.map((x) => x.id)).toEqual(['w1', 'w2'])
    expect(sent).toHaveLength(1) // nobody was asked again
    expect(reports[reports.length - 1]?.thinCity).toBe(false)
    let meshes = 0
    f.scene.traverse((o) => { if (o.name === 'osm-buildings') meshes++ })
    expect(meshes).toBe(1)
    geo.dispose()
  })

  it('survives a map-mode cycle at the same site', async () => {
    const geo = createGeoSystem(makeFixture().ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setBuildings(true)
    geo.disable()

    await geo.enable(PLACEMENT, PROVIDER)
    const again = await geo.setBuildings(true)

    expect(again.status).toBe('ready')
    expect(FakeBuildingsWorker.built).toBe(1)
  })

  // The micro-relief slider is not a look — it DISPLACES the terrain mesh, and
  // `sampleGroundM` reads the displaced array. Anything already baked against
  // the old surface stays on it: buildings float or sink, roads leave the
  // ground, water levels detach. Exaggeration has always rebuilt for exactly
  // this reason; `detail` moves the same surface and did not.
  it('re-seats the layers when the micro-relief slider moves the ground', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setTerrain(true)
    // The fixture's model footprint is a bare bounding box at the placement;
    // this test is about the terrain, not about what the model replaces.
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)

    const buildings = (): THREE.Object3D | undefined => {
      let hit: THREE.Object3D | undefined
      f.scene.traverse((o) => { if (o.name === 'osm-buildings') hit = o })
      return hit
    }
    const LOOK = {
      sunAzimuth: 135, sunAltitude: 45, softness: 0.5,
      occlusion: 0, detail: 0, contourInterval: 0,
    }
    geo.setTerrainLook(LOOK)
    await geo.settled()
    const before = buildings()
    expect(before).toBeDefined()

    // A sun slider only repaints the hillshade. It must NOT pay for a rebuild.
    geo.setTerrainLook({ ...LOOK, sunAzimuth: 200 })
    await geo.settled()
    expect(buildings()).toBe(before)

    // `detail` moves the ground, so everything on it has to be re-derived —
    // once the slider settles, which `settled()` flushes.
    geo.setTerrainLook({ ...LOOK, sunAzimuth: 200, detail: 0.6 })
    await geo.settled()
    const after = buildings()
    expect(after).toBeDefined()
    expect(after).not.toBe(before)
    geo.dispose()
  })

  // Nothing may survive a terrain toggle holding the PREVIOUS ground's answer.
  // The vertical field, the ground resolver and every profile sampler are
  // derived from the terrain, so all three have to be thrown away with it —
  // and the toggle is a control the user can flip repeatedly and quickly.
  it('rebuilds the scene on every terrain toggle, in both directions', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)

    const buildings = (): THREE.Object3D | undefined => {
      let hit: THREE.Object3D | undefined
      f.scene.traverse((o) => { if (o.name === 'osm-buildings') hit = o })
      return hit
    }

    const seen: Array<THREE.Object3D | undefined> = [buildings()]
    for (const on of [true, false, true, false]) {
      await geo.setTerrain(on)
      await geo.settled()
      seen.push(buildings())
    }
    for (const o of seen) expect(o).toBeDefined()
    // Every toggle produced FRESH geometry — no step reused the mesh built
    // against the other ground.
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1])
    geo.dispose()
  })

  it('re-queries once the model moves out of the cached neighbourhood', async () => {
    const geo = createGeoSystem(makeFixture().ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setBuildings(true)
    expect(FakeBuildingsWorker.built).toBe(1)

    geo.disable()
    // ~1.5 km north — a different neighbourhood, so a different query.
    await geo.enable({ ...PLACEMENT, lat: PLACEMENT.lat + 0.015 }, PROVIDER)
    await geo.setBuildings(true)

    expect(FakeBuildingsWorker.built).toBe(2)
  })
})

// ── What the model is entitled to replace ─────────────────────────────────────
//
// The failure this block exists for, reported from the app: the Hotel Vela set
// loaded, the map came on, and the mapped mass on the same plot stood right
// through the model. Suppression was on, the policy was right and the geometry
// was right — it was reading ONE footprint, the active model's, and the active
// model of a federated delivery is whichever file finished loading last. That
// is routinely the MEP file, whose plan is a plant room, and a plan that small
// is correctly refused the right to delete the block around it.

describe('geo-system · a federated model is one building', () => {
  /**
   * A mapped block on the placement itself, ~110 x 83 m.
   *
   * Big on purpose: it has to be more than CONTAINMENT_AREA_RATIO times the
   * small footprint (so the small one cannot claim it) and less than that times
   * the large one (so the large one can). A ring the size of the plant room
   * would be suppressed by either and would prove nothing.
   */
  class FakePlotWorker {
    onmessage: ((e: MessageEvent<unknown>) => void) | null = null
    onerror: ((e: ErrorEvent) => void) | null = null
    postMessage(msg: { id: string }): void {
      queueMicrotask(() => {
        this.onmessage?.({
          data: {
            type: 'buildings',
            id: msg.id,
            features: [{
              id: 'w908035012',
              kind: 'building',
              name: 'Hotel Vela',
              ring: [
                { lat: PLACEMENT.lat - 0.0005, lon: PLACEMENT.lon - 0.0005 },
                { lat: PLACEMENT.lat + 0.0005, lon: PLACEMENT.lon - 0.0005 },
                { lat: PLACEMENT.lat + 0.0005, lon: PLACEMENT.lon + 0.0005 },
                { lat: PLACEMENT.lat - 0.0005, lon: PLACEMENT.lon + 0.0005 },
              ],
              height: { heightM: 98.8, minHeightM: 0, estimated: false },
              style: { roofShape: 'flat', roofHeightM: 0 },
            }],
            counts: { building: 1, water: 0, green: 0, tree: 0, bridge: 0 },
            truncated: false,
          },
        } as MessageEvent<unknown>)
      })
    }
    terminate(): void { /* no-op */ }
  }

  const originalWorker = globalThis.Worker
  beforeEach(() => { (globalThis as { Worker: unknown }).Worker = FakePlotWorker })
  afterEach(() => { (globalThis as { Worker: unknown }).Worker = originalWorker })

  /** Plan corners of a world-space box centred on the model origin. */
  const plan = (halfX: number, halfZ: number): Array<{ x: number; z: number }> => [
    { x: -halfX, z: -halfZ }, { x: halfX, z: -halfZ },
    { x: halfX, z: halfZ }, { x: -halfX, z: halfZ },
  ]

  const buildingsIn = (scene: THREE.Scene): THREE.Object3D | undefined => {
    let hit: THREE.Object3D | undefined
    scene.traverse((o) => { if (o.name === 'osm-buildings') hit = o })
    return hit
  }

  it('the services file alone cannot claim the plot — this was the bug', async () => {
    const f = makeFixture()
    // 10 x 10 m: a plant room and two risers, which is what an MEP model of a
    // hotel amounts to in plan. It is the ACTIVE model because it loaded last.
    f.ctx.getActiveModelFootprint = () => plan(5, 5)
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setBuildings(true)

    expect(buildingsIn(f.scene)).toBeDefined()
    geo.dispose()
  })

  it('reading every loaded model instead, the plot goes', async () => {
    const f = makeFixture()
    f.ctx.getActiveModelFootprint = () => plan(5, 5)
    // The same delivery, whole: services, structure and architecture. Only the
    // last of them is the size of the building, and one of them being right is
    // the whole point — createSuppressor ORs the list.
    f.ctx.getModelFootprints = () => [plan(5, 5), plan(38, 20), plan(41, 22)]
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setBuildings(true)

    expect(buildingsIn(f.scene)).toBeUndefined()
    geo.dispose()
  })

  it('falls back to the active model when the host cannot enumerate them', async () => {
    const f = makeFixture()
    f.ctx.getActiveModelFootprint = () => plan(41, 22)
    // A host that has the hook but nothing loaded must not read as "no models
    // anywhere" and silently disable suppression.
    f.ctx.getModelFootprints = () => []
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setBuildings(true)

    expect(buildingsIn(f.scene)).toBeUndefined()
    geo.dispose()
  })

  it('gives the plot back when every model is switched off', async () => {
    const f = makeFixture()
    f.ctx.getActiveModelFootprint = () => plan(41, 22)
    // The active model is still "the active one" when hidden: its box must not speak for it.
    f.ctx.getModelFootprints = () => []
    f.ctx.getModelFragments = () => [{ id: 'a', model: {} as never, object: Object.assign(new THREE.Object3D(), { visible: false }) }]
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    await geo.setBuildings(true)

    expect(buildingsIn(f.scene)).toBeDefined()
    geo.dispose()
  })

  // The escape hatch for everything the rule above cannot see. It is keyed on
  // the OSM id and nothing else, so putting one back is deleting a string.
  it('strikes out a named feature by hand, and puts it back', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    // Suppression OFF: the point is that the hand-picked set is independent of
    // it. A user comparing the model against the map has not asked for the
    // block they deliberately struck out to come back.
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)
    expect(buildingsIn(f.scene)).toBeDefined()

    geo.setHiddenFeatures(['w908035012'])
    await geo.settled()
    expect(buildingsIn(f.scene)).toBeUndefined()

    geo.setHiddenFeatures([])
    await geo.settled()
    expect(buildingsIn(f.scene)).toBeDefined()
    geo.dispose()
  })

  it('ignores an id that is not in the data rather than rebuilding for it', async () => {
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    await geo.setBuildings(true)

    const before = buildingsIn(f.scene)
    geo.setHiddenFeatures(['w-from-another-site'])
    await geo.settled()
    const after = buildingsIn(f.scene)
    expect(after).toBeDefined()
    // Rebuilt, not reused: the set genuinely changed, and geo-system cannot
    // know an id is absent without walking the features anyway.
    expect(after).not.toBe(before)

    // The same set twice must NOT rebuild — this is what keeps an unrelated
    // React render from re-extruding the neighbourhood.
    geo.setHiddenFeatures(['w-from-another-site'])
    await geo.settled()
    expect(buildingsIn(f.scene)).toBe(after)
    geo.dispose()
  })
})

// ── Scene build pipeline ────────────────────────────────────────────────────────
//
// The surroundings used to be rebuilt synchronously, in full, for every change:
// seconds of frozen tab on a dense district, repeated per slider step, and one
// throwing builder left the scene half torn down. These pin the replacement:
// coalesced, incremental for layer switches, isolated per layer, and never
// leaving a caller waiting after a teardown.

describe('geo-system · scene build pipeline', () => {
  class OneBuildingWorker {
    onmessage: ((e: MessageEvent<unknown>) => void) | null = null
    onerror: ((e: ErrorEvent) => void) | null = null
    postMessage(msg: { id: string }): void {
      queueMicrotask(() => {
        this.onmessage?.({
          data: {
            type: 'buildings',
            id: msg.id,
            features: [{
              id: 'w1',
              kind: 'building',
              ring: [
                { lat: 41.3871, lon: 2.1734 }, { lat: 41.3872, lon: 2.1734 },
                { lat: 41.3872, lon: 2.1735 }, { lat: 41.3871, lon: 2.1735 },
              ],
              height: { heightM: 12, minHeightM: 0, estimated: false },
              style: { roofShape: 'flat', roofHeightM: 0 },
            }],
            counts: { building: 1, water: 0, green: 0, tree: 0, bridge: 0 },
            truncated: false,
          },
        } as MessageEvent<unknown>)
      })
    }
    terminate(): void { /* no-op */ }
  }

  const originalWorker = globalThis.Worker
  beforeEach(() => {
    propsMock.explode = false
    ;(globalThis as { Worker: unknown }).Worker = OneBuildingWorker
  })
  afterEach(() => { (globalThis as { Worker: unknown }).Worker = originalWorker })

  const buildingsIn = (scene: THREE.Scene): THREE.Object3D | undefined => {
    let hit: THREE.Object3D | undefined
    scene.traverse((o) => { if (o.name === 'osm-buildings') hit = o })
    return hit
  }

  const ALL_ON: FeatureLayerVisibility = {
    building: true, water: true, green: true, sand: true, rock: true,
    tree: true, bridge: true, road: true, rail: true, pier: true,
    signal: false, furniture: true, barrier: true,
  }

  async function withNeighbourhood(f = makeFixture()) {
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    geo.setContextSuppression({ enabled: false })
    const outcome = await geo.setBuildings(true)
    expect(outcome.status).toBe('ready')
    return { f, geo }
  }

  it('coalesces settings changed together into one build', async () => {
    const { f, geo } = await withNeighbourhood()
    const builds: SceneReport[] = []
    geo.setSceneReportCallback((r) => { if (r.phase === 'ready') builds.push(r) })
    builds.length = 0 // the snapshot handed over on subscribe

    // What an SDK command or a preset does: several settings in one tick.
    geo.setContextTone('neutral')
    geo.setContextDetail('detailed')
    geo.setHiddenFeatures(['w-elsewhere'])
    await geo.settled()

    expect(builds).toHaveLength(1)
    expect(buildingsIn(f.scene)).toBeDefined()
    geo.dispose()
  })

  it('stands the first district up in one go where the far city drew it, and only then', async () => {
    fakeCells.cells = 4
    fakeCells.log.length = 0
    const f = makeFixture()
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    const seen: string[] = []
    geo.setSceneReportCallback((r) => { seen.push(`${r.phase}:${buildingsIn(f.scene) ? 'up' : 'not yet'}`) })
    try {
      expect((await geo.setBuildings(true)).status).toBe('ready')
      expect(fakeCells.log).toEqual(['hold', 'settled', 'release'])
      expect(seen.filter((s) => s.startsWith('building'))).not.toContain('building:up')
      expect(seen[seen.length - 1]).toBe('ready:up')
      // A later build replaces what stands: the cells have nothing to step aside from.
      geo.setContextTone('neutral')
      await geo.settled()
      expect(fakeCells.log).toHaveLength(3)
      expect(buildingsIn(f.scene)).toBeDefined()
    } finally { fakeCells.cells = 0; geo.dispose() }
  })

  it('draws the district with the programs that were compiled ahead', async () => {
    fakeCells.cells = 4
    ;(globalThis as { Worker: unknown }).Worker = class {
      onmessage: ((e: MessageEvent<unknown>) => void) | null = null
      postMessage(msg: { id: string }): void {
        const features = [{
          id: 'w2', kind: 'road', widthM: 6, height: { heightM: 0, minHeightM: 0, estimated: false },
          ring: [{ lat: 41.3868, lon: 2.1730 }, { lat: 41.3868, lon: 2.1740 }],
          style: { roofShape: 'flat', roofHeightM: 0, roadClass: 'vehicular' },
        }]
        queueMicrotask(() => this.onmessage?.({ data: { type: 'buildings', id: msg.id, features, counts: { building: 0, water: 0, green: 0, tree: 0, bridge: 0 }, truncated: false } } as MessageEvent<unknown>))
      }
      terminate(): void { /* no-op */ }
    }
    const f = makeFixture()
    const program = (m: THREE.Material): string => `${m.version}|${m.customProgramCacheKey()}`
    const compiled = new Map<THREE.Material, string>()
    Object.assign(f.ctx.renderer, {
      properties: { get: () => ({}) },
      compile: (root: THREE.Object3D) => {
        const all = new Set<THREE.Material>()
        root.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) all.add(m) })
        for (const m of all) compiled.set(m, program(m))
        return all
      },
    })
    const geo = createGeoSystem(f.ctx)
    await geo.enable(PLACEMENT, PROVIDER)
    // Streets as the simple look draws them: their glow is one of the patches.
    geo.setContextDetail('simple')
    try {
      expect((await geo.setBuildings(true)).status).toBe('ready')
      const changed: string[] = []
      let drawn = 0
      f.scene.traverse((o) => {
        for (const m of [(o as THREE.Mesh).material ?? []].flat()) {
          if (!compiled.has(m)) continue
          drawn++
          if (compiled.get(m) !== program(m)) changed.push(o.name)
        }
      })
      expect(drawn).toBeGreaterThan(0)
      expect(changed).toEqual([])
    } finally { fakeCells.cells = 0; geo.dispose() }
  })

  it('switches a layer off on the spot, without rebuilding the others', async () => {
    const { f, geo } = await withNeighbourhood()
    const mesh = buildingsIn(f.scene)
    expect(mesh).toBeDefined()

    geo.setFeatureLayers({ ...ALL_ON, tree: false })
    await geo.settled()
    expect(buildingsIn(f.scene)).toBe(mesh) // untouched, not re-extruded

    geo.setFeatureLayers({ ...ALL_ON, tree: false, building: false })
    expect(buildingsIn(f.scene)).toBeUndefined() // gone synchronously

    geo.setFeatureLayers({ ...ALL_ON, tree: false, building: true })
    await geo.settled()
    const back = buildingsIn(f.scene)
    expect(back).toBeDefined()
    expect(back).not.toBe(mesh)
    geo.dispose()
  })

  it('reports a layer that throws and keeps the rest of the scene standing', async () => {
    const { f, geo } = await withNeighbourhood()
    let last: SceneReport | null = null
    geo.setSceneReportCallback((r) => { last = r })

    propsMock.explode = true
    geo.setVehicles(true)
    await geo.settled()

    expect(last!.phase).toBe('ready')
    expect(last!.failed).toEqual(['scenery'])
    expect(buildingsIn(f.scene)).toBeDefined()

    // A retry that fails again must not take the map down either…
    await geo.rebuildScene()
    expect(buildingsIn(f.scene)).toBeDefined()
    expect(last!.failed).toEqual(['scenery'])

    // …and one that succeeds clears the failure.
    propsMock.explode = false
    await geo.rebuildScene()
    expect(last!.failed).toEqual([])
    geo.dispose()
  })

  it('releases anyone waiting on a build when map mode goes down', async () => {
    const { f, geo } = await withNeighbourhood()
    geo.setContextTone('neutral')
    const waiting = geo.settled()
    geo.disable()
    await waiting // resolves — a teardown must never strand a caller
    expect(buildingsIn(f.scene)).toBeUndefined()
    geo.dispose()
  })

  it('reports the triangles it drew and the budget they were held to', async () => {
    const { geo } = await withNeighbourhood()
    let last: SceneReport | null = null
    geo.setSceneReportCallback((r) => { last = r })
    expect(last!.triangles).toBeGreaterThan(0)
    expect(last!.layers.find((l) => l.key === 'building')?.status).toBe('ok')
    expect(Number.isFinite(last!.budget)).toBe(true)

    geo.setBudgetOverride(true)
    await geo.settled()
    expect(last!.budgetLifted).toBe(true)
    expect(last!.budget).toBe(Number.POSITIVE_INFINITY)
    geo.dispose()
  })

  it('halves the budget after a lost WebGL context', async () => {
    const f = makeFixture()
    const canvas = Object.assign(new EventTarget(), {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    })
    ;(f.ctx.renderer as unknown as { domElement: unknown }).domElement = canvas
    const { geo } = await withNeighbourhood(f)
    let last: SceneReport | null = null
    geo.setSceneReportCallback((r) => { last = r })
    const before = last!.budget

    canvas.dispatchEvent(new Event('webglcontextlost'))
    expect(last!.contextLosses).toBe(1)
    expect(last!.budget).toBe(before / 2)
    geo.dispose()
  })

  it('builds the city again only when the models stand after a lost WebGL context', async () => {
    const f = makeFixture()
    const canvas = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) })
    ;(f.ctx.renderer as unknown as { domElement: unknown }).domElement = canvas
    let stand = (): void => {}
    f.ctx.whenModelsStand = () => new Promise<void>((done) => { stand = done })
    const { geo } = await withNeighbourhood(f)
    const before = buildingsIn(f.scene)

    canvas.dispatchEvent(new Event('webglcontextlost'))
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    await new Promise((r) => setTimeout(r, 60)); await geo.settled()
    expect(buildingsIn(f.scene)).toBe(before)
    stand()
    await new Promise((r) => setTimeout(r, 60)); await geo.settled()
    expect(buildingsIn(f.scene)).toBeDefined()
    expect(buildingsIn(f.scene)).not.toBe(before)
    geo.dispose()
  })

  it('leaves room for a heavy model, says so, and takes it back with "load anyway"', async () => {
    const f = makeFixture()
    f.ctx.getModelLoads = () => [{ id: 'big', gpuBytes: 6e9, triangles: 40e6, tiles: 4000 }]
    f.ctx.getEngineBytes = () => 6e9
    const { geo } = await withNeighbourhood(f)
    let last: SceneReport | null = null
    geo.setSceneReportCallback((r) => { last = r })
    expect(last!.share).toMatchObject({ level: 3, why: 'model', reduced: ['area', 'detail', 'far'] })
    expect(fakeEngine.setCacheShare).toHaveBeenLastCalledWith(0.3)
    expect(buildingsIn(f.scene)).toBeDefined()     // lighter, never gone
    const held = last!.budget
    geo.setBudgetOverride(true)
    await geo.settled()
    expect(last!.budget).toBeGreaterThan(held)
    geo.dispose()
  })

  it('asks once for the strip of a long model, however the share stands when the city is shown again', async () => {
    const asked = vi.spyOn(globalThis.Worker.prototype as { postMessage: (m: { type: string; strip?: { polygon: string } }) => void }, 'postMessage')
    const f = makeFixture()
    f.ctx.getActiveModelFootprint = () => [{ x: -1300, z: -8 }, { x: 1300, z: -8 }, { x: 1300, z: 8 }, { x: -1300, z: 8 }]
    const canvas = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) })
    ;(f.ctx.renderer as unknown as { domElement: unknown }).domElement = canvas
    const { geo } = await withNeighbourhood(f)
    const queries = () => asked.mock.calls.map(([m]) => m).filter((m) => m.type === 'fetch-buildings')
    expect(queries()).toHaveLength(1)
    expect(queries()[0].strip?.polygon).toBeTruthy()
    const share = (): { level: number; area: { strip: boolean } } => geo.getShareStats!() as { level: number; area: { strip: boolean } }
    expect(share().area.strip).toBe(true)

    for (let i = 0; i < 3; i++) canvas.dispatchEvent(new Event('webglcontextlost')) // lighter: a narrower strip
    await geo.setBuildings(false)
    expect((await geo.setBuildings(true)).status).toBe('ready')
    expect(share().level).toBe(2)
    expect(queries()).toHaveLength(1)
    geo.dispose()
    asked.mockRestore()
  })
})
