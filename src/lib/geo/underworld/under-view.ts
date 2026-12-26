// ─── under-view ───────────────────────────────────────────────────────────────
// Going down under the street, being there, and coming back.
//
// The city is not faded: it is put out. Its own root is not drawn while somebody
// is below, and what is under the street hangs from a root of its own that lies
// exactly where the city's does. So no material of the map is touched, nothing
// has to be put back, and the view costs less than the street does.
//
// Between the two worlds falls a curtain (under-mesh): the city dims to the dark
// while the lines below come through it, then the curtain lifts on what is solid.
//
// Loaded and built the first time somebody goes down, never before.

import * as THREE from 'three'
import { latLonToNormalized } from '../geo-math'
import { groundFrameFor, type LayerMeshOptions } from '../osm-scene'
import { stationLevelSteps, stationPartsOf } from '../station-levels'
import { runSliced } from '../render-scheduler'
import { depthProfile, portalEnds, selectUnderground } from '../underground-layer'
import type { OsmFeature } from '../osm-features'
import type { Steps } from '../steps'
import type { TrainLayer, TrainPlace } from '../../trains/train-layer'
import { buildTrainScene, placeInMap, type GivenRails, type SolvedDepths, type TrainScene } from '../../trains/train-scene'
import { underHeights, underPlanSteps, type UnderPlan, type UnderStation } from './under-plan'
import { buildCurtain, buildDark, buildUnderMeshes, DARK, MAX_GLOWS, MAX_LAMPS, underUniforms, type UnderMeshes } from './under-mesh'
import { nameIn, type NameBook } from './names'
import { between, ease, roomFor, stationPose, trainPose, type P, type Pose } from './under-pose'

/** The city goes, then what is below comes into the light. */
const DIM_MS = 850, LIFT_MS = 500
const DOWN_MS = 3000, FLY_MS = 1500
/** How far the picture reaches past what is looked at. */
const REACH_M = 430

export interface UnderHost {
  scene: THREE.Scene
  renderer: THREE.WebGLRenderer
  camera(): THREE.Camera
  controls: { getPosition(o: THREE.Vector3): THREE.Vector3; getTarget(o: THREE.Vector3): THREE.Vector3; setLookAt(px: number, py: number, pz: number, tx: number, ty: number, tz: number, animate?: boolean): unknown }
  keyLight?: THREE.DirectionalLight
  cityRoot(): THREE.Group | null
  /** A model of somebody's that lies under the street: the place to go to, if there is one. */
  model(): { name?: string; box: THREE.Box3; groundY: number } | null
  /** Put the look of the street back: its lights, its sky, its haze. */
  relight(): void
  /** How bright the fill lights are, as a share of the viewer's own. */
  fill(k: number): void
  trains(): TrainLayer | null
}

export interface UnderInputs {
  features: ReadonlyArray<OsmFeature>
  /** What the trains run on: the same, and rails that a model has taken off the map. */
  railFeatures: ReadonlyArray<OsmFeature>
  opts: LayerMeshOptions
  given: ReadonlyArray<GivenRails>
  skip?(nx: number, ny: number): boolean
}

export type UnderPick = { kind: 'train'; id: string } | { kind: 'station'; id: string } | { kind: 'line'; line: number }

export interface UnderState {
  /** Being below, or on the way down. */
  on: boolean
  ready: boolean
  /** Nothing is mapped under the ground here. */
  empty: boolean
  stations: ReadonlyArray<Pick<UnderStation, 'id' | 'name' | 'levels' | 'lines'>>
  lines: ReadonlyArray<{ name: string; colour: string | null; css: string }>
  /** The station the floors on show belong to; null is the user's own model. */
  focus: string | null
  model: { name?: string; depthM: number } | null
  /** Index in the focus's levels, or 'street', or null for all of it. */
  floor: number | 'street' | null
  line: number | null
  pick: UnderPick | null
  following: string | null
}

export interface UnderLabel { id: string; kind: 'station' | 'street' | 'exit' | 'train'; text: string; sub?: string; /** As written there, when `text` is a translation. */ local?: string; colour?: string; x: number; y: number; /** 0 far, 1 near. */ near: number }

export interface UnderView {
  readonly root: THREE.Group
  enter(): void
  leave(): void
  /** New ground, new mapped data or another model: what is below is built again. */
  build(i: UnderInputs): Promise<void>
  /** The heights that trains must run at to be in the tunnels drawn. */
  depths(): SolvedDepths | null
  /** Every frame. True while the city must be drawn as well. */
  update(now: number): boolean
  /** Something moves here by itself. */
  busy(): boolean
  /** Below, or on the way there or back. */
  active(): boolean
  state(): UnderState
  onChange(cb: (() => void) | null): void
  setFloor(f: UnderState['floor']): void
  setLine(i: number | null): void
  /** Look at a height of the scene: a storey of the user's own model. */
  toHeight(y: number): void
  select(p: UnderPick | null): void
  flyTo(p: UnderPick): void
  follow(id: string | null): void
  /** What is under the pointer, canvas pixels. */
  pickAt(x: number, y: number, reachPx: number): UnderPick | null
  /** With its rails' depth under the street, and when its source spoke last. */
  train(id: string): (TrainPlace & { depthM: number; answerAt: number }) | null
  station(id: string): UnderStation | null
  /** The street over what is looked at, scene height. */
  streetY(): number | null
  /** Back to the user's own model. */
  home(): void
  labels(width: number, height: number): UnderLabel[]
  setClock(ms: number | null): void
  /** A name of the map in the reader's language, where it has one, and as it is written there. */
  name(local: string): { main: string; local?: string }
  setLanguage(l: string): void
  dispose(): void
}

const css = (t: readonly number[]): string => `#${new THREE.Color(t[0], t[1], t[2]).getHexString()}`
const still = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function* solving(i: UnderInputs, scene: { value: TrainScene | null; depths: SolvedDepths | null; ground: ((x: number, y: number) => number) | null }): Steps<UnderPlan> {
  const mapped = stationPartsOf(i.railFeatures), model = yield* stationLevelSteps(mapped)
  yield
  const frame = groundFrameFor(i.opts), mToN = frame.mToN, origin = latLonToNormalized(i.opts.anchorLat, i.opts.anchorLon ?? 0)
  const toLocal = (p: { lat: number; lon: number }): { x: number; y: number } => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - origin.nx) / mToN, y: (n.ny - origin.ny) / mToN } }
  const groundM = (x: number, y: number): number => frame.groundZ(origin.nx + x * mToN, origin.ny + y * mToN) / mToN
  const depths: SolvedDepths = { parts: model.parts, zAt: underHeights(model, toLocal, groundM) }
  yield
  const rails = buildTrainScene(i.railFeatures, i.opts, true, i.given, depths)
  scene.value = rails; scene.depths = depths; scene.ground = groundM
  yield
  const ways = selectUnderground(i.features).filter((w) => w.system === 'road'), portals = portalEnds(ways)
  const roadTunnels = ways.map((w) => {
    const pts = w.points.map(toLocal), s = [0]
    for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y))
    const d = depthProfile(w, s, portals)
    return { widthM: w.widthM, pts: pts.map((p, k) => ({ ...p, z: groundM(p.x, p.y) - d[k] })) }
  })
  const buildings: Array<Array<{ x: number; y: number }>> = [], streets: Array<{ pts: Array<{ x: number; y: number }>; widthM: number; name?: string }> = []
  for (const f of i.features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'building' && !f.isBuildingPart && f.ring.length > 2) buildings.push(f.ring.map(toLocal))
    else if (f.kind === 'road' && f.functional !== 'pedestrian' && f.widthM && f.vertical?.structure !== 'tunnel' && f.vertical?.structure !== 'bridge') streets.push({ pts: f.ring.map(toLocal), widthM: f.widthM, name: f.name })
  }
  yield
  const skip = i.skip
  return yield* underPlanSteps({ model, tracks: rails.tracks, toLocal, groundM, ...(skip ? { skip: (x: number, y: number) => skip(origin.nx + x * mToN, origin.ny + y * mToN) } : {}), streets, buildings, roadTunnels, places: mapped.flatMap((p) => (p.kind === 'station' && p.name && p.points[0] ? [{ name: p.name, ...(p.operator ? { operator: p.operator } : {}), ...toLocal(p.points[0]) }] : [])), operators: i.railFeatures.find((f) => f.style?.operators)?.style.operators })
}

export function createUnderView(host: UnderHost): UnderView {
  const root = new THREE.Group(), content = new THREE.Group(), uniforms = underUniforms(), curtain = buildCurtain()
  root.name = 'underworld-root'; root.matrixAutoUpdate = false; root.visible = false
  root.add(content)
  let dark: THREE.DataTexture | null = null
  let plan: UnderPlan | null = null, meshes: UnderMeshes | null = null, rails: TrainScene | null = null, depths: SolvedDepths | null = null
  let ground: ((x: number, y: number) => number) | null = null
  let run = 0, told: (() => void) | null = null, held: number | null = null, clock = 0
  /** Below at 1, at the street at 0, and since when it goes there. */
  let way: { to: 0 | 1; at: number } | null = null, below = false, wanted = false
  let saved: { background: THREE.Scene['background']; environment: number; exposure: number; fog: { color: THREE.Color; near: number; far: number } | null; key: { intensity: number; color: THREE.Color; shadow: number } | null } | null = null
  let above: Pose | null = null, flight: { a: Pose; b: Pose; at: number; ms: number; /** What it flies to, if that moves: where it was at the start. */ with?: { id: string; from: THREE.Vector3 } } | null = null
  let state: UnderState = { on: false, ready: false, empty: false, stations: [], lines: [], focus: null, model: null, floor: null, line: null, pick: null, following: null }
  let trail: THREE.Vector3 | null = null, floorAt = 0, lookedAt = 0
  let book: NameBook = {}, lang = 'en'
  const v = new THREE.Vector3(), w = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3()

  const say = (next: Partial<UnderState>): void => { state = { ...state, ...next }; told?.() }
  const world = (p: { x: number; y: number; z: number }, out = new THREE.Vector3()): THREE.Vector3 => content.localToWorld(out.set(p.x, p.y, p.z))
  const poseNow = (): Pose => ({ eye: { ...host.controls.getPosition(eye) }, aim: { ...host.controls.getTarget(aim) } })
  const look = (p: Pose): void => { void host.controls.setLookAt(p.eye.x, p.eye.y, p.eye.z, p.aim.x, p.aim.y, p.aim.z, false) }
  const now = (): number => held ?? performance.now()
  const fly = (b: Pose, ms: number, moving?: { id: string; from: THREE.Vector3 }): void => {
    if (still() && held === null) { flight = null; look(b); return }
    flight = { a: poseNow(), b, at: now(), ms, ...(moving ? { with: moving } : {}) }
  }
  const middle = (t: TrainPlace): THREE.Vector3 => world(t.cars[Math.min(1, t.cars.length - 1)])
  const moved = (p: Pose, d: THREE.Vector3): Pose => ({ eye: { x: p.eye.x + d.x, y: p.eye.y + d.y, z: p.eye.z + d.z }, aim: { x: p.aim.x + d.x, y: p.aim.y + d.y, z: p.aim.z + d.z } })
  const stop = (): void => { flight = null; if (state.following) say({ following: null }); trail = null }
  // A hand on the map takes over from any move of ours.
  const canvas = host.renderer.domElement
  const onWheel = (): void => { flight = null }
  const onDown = (): void => { flight = null }

  function place(): void {
    const city = host.cityRoot()
    if (!city) return
    city.updateWorldMatrix(true, false)
    root.matrix.copy(city.matrixWorld); root.matrixWorldNeedsUpdate = true
    if (rails) placeInMap(content, rails)
    root.updateMatrixWorld(true)
  }

  const stationOf = (id: string | null): UnderStation | null => plan?.stations.find((s) => s.id === id) ?? null
  /** The next floor up from the platforms, if there is one before the street. */
  const ceilingOf = (s: UnderStation): { ceilingM?: number } => {
    const deep = s.streetZ - s.at.z, over = s.levels.map((l) => deep - l.depthM).filter((d) => d > 1.5 && d < deep - 1)
    return over.length ? { ceilingM: Math.min(...over) } : {}
  }
  function poseOf(s: UnderStation): Pose {
    const at = world(s.at), end = world({ x: s.at.x + s.along.x, y: s.at.y + s.along.y, z: s.at.z }), street = world({ ...s.at, z: s.streetZ })
    return stationPose({ at, streetY: street.y, along: { x: end.x - at.x, z: end.z - at.z }, halfLengthM: s.halfLengthM, from: host.controls.getPosition(v).clone(), ...ceilingOf(s) })
  }
  function modelPose(): Pose | null {
    const m = host.model()
    if (!m) return null
    const c = m.box.getCenter(new THREE.Vector3()), size = m.box.getSize(new THREE.Vector3())
    return stationPose({ at: { x: c.x, y: m.box.min.y + 1.5, z: c.z }, streetY: m.groundY, along: size.x > size.z ? { x: 1, z: 0 } : { x: 0, z: 1 }, halfLengthM: Math.max(size.x, size.z) / 2 + 12, from: host.controls.getPosition(v).clone() })
  }
  /** The station with platforms nearest to what is looked at, a named one before one without. */
  function nearest(): UnderStation | null {
    const t = host.controls.getTarget(aim).clone()
    let best: UnderStation | null = null, d = Infinity
    for (const s of plan?.stations ?? []) { const p = world(s.at, w), m = Math.hypot(p.x - t.x, p.z - t.z) + (s.name ? 0 : 80); if (m < d) { d = m; best = s } }
    return best
  }

  /** The rule goes with whoever moves on to another station, unless something there is chosen. */
  function here(): void {
    if (state.floor !== null || state.pick || state.line !== null || state.following || (state.model && state.focus === null)) return
    const s = nearest(), had = stationOf(state.focus)
    if (!s || s === had) return
    const t = host.controls.getTarget(aim), off = (q: UnderStation): number => { const p = world(q.at, w); return Math.hypot(p.x - t.x, p.z - t.z) }
    if (!had || off(s) < off(had) * 0.75) say({ focus: s.id })
  }

  function goDown(): void {
    if (!plan) return
    const own = modelPose(), s = own ? null : nearest(), m = host.model()
    say({ focus: s?.id ?? null, model: m ? { ...(m.name ? { name: m.name } : {}), depthM: m.groundY - m.box.min.y } : null, floor: null })
    // Whoever is below already, or looks from somewhere of their own, is left there.
    const from = poseNow(), street = m?.groundY ?? (s ? world({ ...s.at, z: s.streetZ }, w).y : from.aim.y)
    if (from.eye.y < street - 2) return
    above = from
    const to = own ?? (s ? poseOf(s) : null)
    if (to) fly(to, DOWN_MS)
  }

  function lights(on: boolean): void {
    const { scene, renderer, keyLight: key } = host, fog = scene.fog instanceof THREE.Fog ? scene.fog : null
    if (!on) {
      if (!saved) return
      const s = saved
      saved = null
      scene.background = s.background; scene.environmentIntensity = s.environment; renderer.toneMappingExposure = s.exposure
      if (fog && s.fog) { fog.color.copy(s.fog.color); fog.near = s.fog.near; fog.far = s.fog.far }
      if (key && s.key) { key.intensity = s.key.intensity; key.color.copy(s.key.color); key.shadow.intensity = s.key.shadow }
      host.relight()
      return
    }
    dark ??= buildDark()
    // Asked again every frame: a look, a rebuilt sky or a loaded model may set any of it meanwhile.
    saved ??= {
      background: scene.background, environment: scene.environmentIntensity, exposure: renderer.toneMappingExposure,
      fog: fog ? { color: fog.color.clone(), near: fog.near, far: fog.far } : null,
      key: key ? { intensity: key.intensity, color: key.color.clone(), shadow: key.shadow.intensity } : null,
    }
    if (scene.background !== dark) { saved.background = scene.background; scene.background = dark }
    scene.environmentIntensity = 0.5
    renderer.toneMappingExposure = 1.05
    host.fill(0.95)
    if (key) { key.intensity = 1.5; key.color.setRGB(0.94, 0.97, 1); key.shadow.intensity = 0 }
  }

  function haze(): void {
    const streetY = api.streetY()
    if (streetY !== null) { const e = host.controls.getPosition(eye), d = Math.max(1, e.distanceTo(host.controls.getTarget(aim))); uniforms.uAbove.value = Math.max(0, Math.min(1, ((e.y - streetY) / d - 0.08) / 0.3)) }
    const d = host.controls.getPosition(eye).distanceTo(host.controls.getTarget(aim)), fog = host.scene.fog
    uniforms.uNear.value = d * 0.75; uniforms.uFar.value = REACH_M + d * 0.35
    if (below && fog instanceof THREE.Fog) { fog.color.set(DARK.level); fog.near = d + 60; fog.far = d + REACH_M * 2.1 }
  }

  /** The light of the trains on the walls of their tunnels: those nearest to the eye. */
  function glows(): void {
    const all: Array<{ p: { x: number; y: number; z: number }; d: number }> = []
    const e = content.worldToLocal(host.controls.getTarget(v))
    for (const t of host.trains()?.places() ?? []) for (let i = 0; i < t.cars.length; i += 3) { const p = t.cars[Math.min(i + 1, t.cars.length - 1)]; all.push({ p, d: Math.hypot(p.x - e.x, p.y - e.y) }) }
    all.sort((a, b) => a.d - b.d)
    uniforms.uGlow.value.forEach((g, i) => { const a = all[i]; if (i < MAX_GLOWS && a) g.set(a.p.x, a.p.y, a.p.z + 2, 1); else g.w = 0 })
    const cars: Array<{ x: number; y: number; z: number; k: number }> = [], mine = state.line === null ? null : plan?.lines[state.line]?.name
    for (const t of host.trains()?.places() ?? []) for (const c of t.cars) cars.push({ x: c.x, y: c.y, z: c.z + 1.8, k: mine === null || mine === t.line ? 1 : 0.2 })
    meshes?.setLights(cars)
    const at = [...(plan?.stations ?? [])].map((s) => ({ s, d: Math.hypot(s.at.x - e.x, s.at.y - e.y) })).sort((a, b) => a.d - b.d)
    uniforms.uLamps.value.forEach((g, i) => { const a = i < MAX_LAMPS ? at[i] : undefined; if (a) g.set(a.s.at.x, a.s.at.y, a.s.at.z + 3, a.s.halfLengthM * 0.75 + 18); else g.set(0, 0, -1e6, 1) })
    const f = stationOf(state.focus)
    if (f) uniforms.uFocus.value.set(f.at.x, f.at.y, f.at.z, f.halfLengthM + 45); else uniforms.uFocus.value.w = 0
  }

  const project = (p: THREE.Vector3, width: number, height: number): { x: number; y: number; far: number } | null => {
    const cam = host.camera(), d = w.copy(p).applyMatrix4(cam.matrixWorldInverse).z
    if (d > -0.5) return null
    p.project(cam)
    if (Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return null
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height, far: -d }
  }

  const api: UnderView = {
    root,
    enter() {
      if (wanted) return
      wanted = true
      host.scene.add(root, curtain.mesh)
      canvas.addEventListener('pointerdown', onDown, { passive: true }); canvas.addEventListener('wheel', onWheel, { passive: true })
      place()
      way = { to: 1, at: now() }
      say({ on: true })
      if (plan) goDown()
    },
    leave() {
      if (!wanted) return
      wanted = false
      const back = above
      above = null
      say({ on: false, following: null, pick: null, line: null, floor: null })
      uniforms.uLine.value = -1; trail = null
      way = { to: 0, at: now() }
      // Back to where one stood: straight up through the street.
      if (back) { const h = poseNow(); if (h.eye.y < back.eye.y) fly(back, still() ? 0 : DOWN_MS * 0.7) }
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('wheel', onWheel)
    },
    async build(i) {
      const mine = ++run, got = { value: null as TrainScene | null, depths: null as SolvedDepths | null, ground: null as typeof ground }
      const made = await runSliced(solving(i, got), { alive: () => mine === run })
      if (made === undefined || mine !== run || !wanted) return
      const first = !plan
      meshes?.dispose()
      book = i.railFeatures.find((f) => f.style?.names)?.style.names ?? {}
      plan = made; rails = got.value; depths = got.depths; ground = got.ground
      meshes = buildUnderMeshes(plan, uniforms)
      content.add(meshes.group)
      // The numbers are on the card's side now.
      for (const s of [plan.solid, plan.glass, plan.edges]) for (const k of ['pos', 'nor', 'col', 'meta', 'a'] as const) s[k] = []
      place()
      const kept = stationOf(state.focus)
      say({
        ready: true, empty: plan.runs.length === 0 && plan.stations.length === 0 && !host.model(),
        stations: plan.stations.map(({ id, name, levels, lines }) => ({ id, ...(name ? { name } : {}), levels, lines })),
        lines: plan.lines.map((l) => ({ name: l.name, colour: l.colour, css: css(l.tone) })),
      })
      if (first || (!kept && !state.model)) goDown()
    },
    depths: () => depths,
    update(at) {
      clock = held ?? at
      if (!way && !below) return true
      place()
      let city = !below
      if (way) {
        const t = clock - way.at, quick = still() && held === null, dim = quick ? 1 : DIM_MS, lift = quick ? 1 : LIFT_MS
        if (way.to === 1) {
          // Not before there is something to see: a dark screen is not a view.
          if (!plan && !below) { way.at = clock; curtain.set(0) }
          else if (t < dim) { const k = ease(t / dim); curtain.set(k); uniforms.uShow.value = k; root.visible = true }
          else {
            // One slow frame, or no motion asked for, steps over the dimming altogether.
            root.visible = true
            if (!below) { below = true; city = false }
            curtain.set(1 - ease((t - dim) / lift)); uniforms.uShow.value = 1
            if (t >= dim + lift) { way = null; curtain.set(0) }
          }
        } else if (below && t < lift) { const k = ease(t / lift); curtain.set(k); uniforms.uShow.value = 1 - k * 0.4 }
        else {
          if (below) { below = false; lights(false); city = true }
          const k = ease((t - lift) / dim)
          curtain.set(1 - k); uniforms.uShow.value = 0.6 * (1 - k)
          if (t >= dim + lift) { way = null; curtain.set(0); root.visible = false; root.removeFromParent(); curtain.mesh.removeFromParent() }
        }
      }
      if (below) lights(true)
      if (flight) {
        const k = flight.ms > 0 ? (clock - flight.at) / flight.ms : 1, t = flight.with ? api.train(flight.with.id) : null, m = t ? middle(t) : null
        // A train goes on while one flies to it: the end of the way goes with it.
        look(between(flight.a, m && flight.with ? moved(flight.b, m.clone().sub(flight.with.from)) : flight.b, k))
        trail = m
        if (k >= 1) flight = null
      } else if (state.following) {
        const t = api.train(state.following)
        if (!t) say({ following: null })
        else {
          const m = middle(t)
          if (trail) look(moved(poseNow(), m.clone().sub(trail)))
          trail = m
        }
      }
      if (below && !flight && performance.now() - lookedAt > 300) { lookedAt = performance.now(); here() }
      haze(); glows()
      const goal = state.floor === null || state.floor === 'street' ? 0 : 1
      uniforms.uFloorOn.value += (goal - uniforms.uFloorOn.value) * (still() || held !== null ? 1 : 0.18)
      if (Math.abs(goal - uniforms.uFloorOn.value) < 0.01) uniforms.uFloorOn.value = goal
      uniforms.uFloor.value = floorAt
      uniforms.uStreet.value = state.floor === 'street' ? 2.4 : 1
      return city || !below
    },
    busy: () => way !== null || flight !== null || (below && (uniforms.uFloorOn.value % 1 !== 0 || state.following !== null)),
    active: () => way !== null || below,
    state: () => state,
    onChange(cb) { told = cb },
    setFloor(f) {
      const s = stationOf(state.focus), l = typeof f === 'number' ? s?.levels[f] : undefined
      if (l) floorAt = l.z
      say({ floor: f })
      if (!s || f === null) return
      const p = poseNow(), y = world({ ...s.at, z: l ? l.z : s.streetZ }, w).y, lift = y + (l ? 1.6 : 0) - p.aim.y, at = world(s.at)
      // Down or up by as much as the floors lie apart, the way one looks unchanged; back to the station when it was left.
      const far = Math.hypot(p.aim.x - at.x, p.aim.z - at.z) > 160, b = far ? poseOf(s) : p
      const dy = far ? y + 1.6 - b.aim.y : lift
      fly({ eye: { ...b.eye, y: b.eye.y + dy + (l ? 0 : 10) }, aim: { ...b.aim, y: b.aim.y + dy } }, 800)
    },
    setLine(i) { uniforms.uLine.value = i ?? -1; say({ line: i }) },
    select(p) {
      say({ pick: p })
      if (p?.kind === 'line') api.setLine(p.line)
      if (p?.kind === 'station') say({ focus: p.id, floor: null })
    },
    flyTo(p) {
      stop()
      if (p.kind === 'station') { const s = stationOf(p.id); if (s) { say({ focus: s.id, floor: null }); fly(poseOf(s), FLY_MS) } }
      if (p.kind === 'train') { const b = beside(p.id); if (b) fly(b, FLY_MS) }
    },
    follow(id) {
      stop()
      if (!id) return
      const b = beside(id), t = api.train(id)
      if (!b || !t) return
      say({ following: id })
      trail = middle(t)
      fly(b, FLY_MS, { id, from: trail })
    },
    pickAt(x, y, reach) {
      const width = canvas.clientWidth, height = canvas.clientHeight, near = (pts: ReadonlyArray<P>): number => {
        let d = Infinity, had: { x: number; y: number } | null = null
        for (const p of pts) {
          const q = project(world(p), width, height)
          if (q) {
            if (had) { const dx = q.x - had.x, dy = q.y - had.y, l = dx * dx + dy * dy, k = l > 0 ? Math.max(0, Math.min(1, ((x - had.x) * dx + (y - had.y) * dy) / l)) : 0; d = Math.min(d, Math.hypot(had.x + dx * k - x, had.y + dy * k - y)) }
            d = Math.min(d, Math.hypot(q.x - x, q.y - y))
          }
          had = q
        }
        return d
      }
      let best: UnderPick | null = null, d = 16 + reach
      for (const t of host.trains()?.places() ?? []) { const m = near(t.cars.map((c) => ({ ...c, z: c.z + 2 }))); if (m < d) { d = m; best = { kind: 'train', id: t.id } } }
      if (best) return best
      d = 22 + reach
      for (const s of plan?.stations ?? []) { const a = s.along, l = s.halfLengthM * 0.8, m = near([-1, 0, 1].map((k) => ({ x: s.at.x + a.x * l * k, y: s.at.y + a.y * l * k, z: s.at.z }))); if (m < d) { d = m; best = { kind: 'station', id: s.id } } }
      if (best) return best
      d = 9 + reach
      for (const r of plan?.runs ?? []) if (r.line >= 0) { const m = near(r.pts); if (m < d) { d = m; best = { kind: 'line', line: r.line } } }
      return best
    },
    toHeight(y) { const p = poseNow(), dy = y + 1.6 - p.aim.y; fly({ eye: { ...p.eye, y: p.eye.y + dy }, aim: { ...p.aim, y: p.aim.y + dy } }, 800) },
    train(id) {
      const layer = host.trains(), t = layer?.places().find((x) => x.id === id), c = t?.cars[0]
      return layer && t && c ? { ...t, depthM: ground ? ground(c.x, c.y) - c.z : 0, answerAt: layer.status().answerAt } : null
    },
    station: (id) => stationOf(id),
    streetY() { const s = stationOf(state.focus); return s ? world({ ...s.at, z: s.streetZ }).y : host.model()?.groundY ?? null },
    home() { const p = modelPose(); if (!p) return; stop(); say({ focus: null, floor: null, pick: null }); fly(p, FLY_MS) },
    labels(width, height) {
      if (!plan || !below) return []
      const out: Array<UnderLabel & { rank: number; far: number }> = [], reach = uniforms.uNear.value + uniforms.uFar.value * 0.75
      const add = (id: string, kind: UnderLabel['kind'], text: string, p: P, rank: number, more: Partial<UnderLabel> = {}): void => {
        const q = project(world(p), width, height)
        const n = nameIn(book, text, lang)
        if (q && q.far < reach) out.push({ id, kind, text: n.main, ...(n.local && kind === 'station' ? { local: n.local } : {}), x: q.x, y: q.y, rank: rank + q.far / 10_000, far: q.far, near: 1 - Math.min(1, q.far / reach), ...more })
      }
      for (const s of plan.stations) if (s.name) {
        const low = [...s.levels].reverse().find((l) => l.platform)
        add(`s${s.id}`, 'station', s.name, { ...s.at, z: s.at.z + 6.5 }, s.id === state.focus ? 0 : 1, low ? { sub: `\u2248 ${Math.round(low.depthM)} m` } : {})
      }
      for (const t of host.trains()?.places() ?? []) if (t.stop && !/^\d+$/.test(t.stop) && (state.line === null || plan.lines[state.line]?.name === t.line)) add(`t${t.id}`, 'train', t.stop, { ...t.cars[Math.floor(t.cars.length / 2)], z: t.cars[0].z + 5 }, 2, { ...(t.colour ? { colour: t.colour } : {}), sub: t.standing ? '' : '\u2192' })
      const f = stationOf(state.focus)
      if (f?.name) for (let d = 10; d <= f.streetZ - f.at.z + 3; d += 10) { const r = f.halfLengthM + 28; add(`d${d}`, 'street', `\u2212${d} m`, { x: f.at.x + f.along.x * r, y: f.at.y + f.along.y * r, z: f.streetZ - d }, 2.5) }
      plan.streets.forEach((s, i) => add(`r${i}`, 'street', s.name, s.at, 3 + i / 100))
      plan.exits.forEach((s, i) => { if (!plan!.stations.some((q) => q.name && nameIn(book, q.name, lang).main === nameIn(book, s.name, lang).main)) add(`e${i}`, 'exit', s.name, { ...s.at, z: s.at.z + 3 }, 4) })
      const sized = out.map((l) => ({ id: l.id, x: l.x, y: l.y, rank: l.rank, w: 26 + [...l.text, ...(l.local ? ` ${l.local}` : '')].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 12.5 : 6.6), 0) + (l.sub ? 46 : 0), h: 26 }))
      const kept = roomFor(sized)
      let many = 0
      return out.filter((l) => kept.has(l.id)).sort((a, b) => a.rank - b.rank).filter((l) => l.kind === 'station' || l.kind === 'train' || ++many <= 9)
    },
    name: (local) => nameIn(book, local, lang),
    setLanguage(l) { if (l !== lang) { lang = l; say({}) } },
    setClock(ms) {
      // Moves under way keep their place when the clock changes hands.
      const other = (held === null) !== (ms === null), was = now()
      held = ms
      const by = other ? now() - was : 0
      if (way) way.at += by
      if (flight) flight.at += by
    },
    dispose() {
      run++
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('wheel', onWheel)
      if (saved) lights(false)
      meshes?.dispose(); curtain.dispose(); root.removeFromParent(); dark?.dispose()
      plan = null; meshes = null; way = null; below = false; wanted = false; told = null
    },
  }

  function beside(id: string): Pose | null {
    const t = api.train(id)
    if (!t) return null
    const at = world(t.cars[Math.min(1, t.cars.length - 1)]), tail = world(t.cars[t.cars.length - 1])
    const ahead = t.cars.length > 1 ? { x: at.x - tail.x, z: at.z - tail.z } : { x: 1, z: 0 }
    return trainPose({ at, ahead, from: host.controls.getPosition(v).clone() })
  }

  return api
}
