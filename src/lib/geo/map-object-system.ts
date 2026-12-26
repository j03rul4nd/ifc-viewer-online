// ─── map-object-system ────────────────────────────────────────────────────────
// Using the things of the map: press one, see it outlined, know its measures,
// how far it stands from the model, what lies under it.
//
// geo-system owns the scene; this reads it through `host` and draws only its own
// overlay. The index is written the first time it is asked for and again after a
// rebuild, a slice at a time: a map nobody presses never pays for it.

import * as THREE from 'three'
import type { OsmFeature, LatLonPoint } from './osm-features'
import type { ProvenanceSource } from './provenance'
import type { GroundFrame } from './ground-frame'
import type { SolvedProfile } from './vertical-network'
import { runSliced } from './render-scheduler'
import { rayToGround } from '../camera-travel'
import { Dots, Fill, Label, Segments, Stroke } from '../measure/overlay'
import { castFeature, featureTrianglesOf } from './district-pick'
import type { Ray6 } from './building-hulls'
import {
  castObjects, lineOf, quadsOf, mapObjectIndexSteps, near, overBox, postSize, stackAt, type MapObjectIndex, type PlanRay,
} from './map-object-index'
import { describeObject, isEstimate, nearestLevel, typeOf, type FactBasis, type MapObjectInfo } from './map-object-info'
import { builtThing } from './map-object-built'
import { planGap, type Shape } from './map-object-distance'
import { surroundingsGeoJson, type SurroundingsGeoJson } from './map-object-export'
import { normalizedToLatLon } from './geo-math'

export interface ModelVolume { id: string; ring: ReadonlyArray<{ x: number; z: number }>; low: number; high: number }

/** What the scene is made of now. `key` changes when any of it does. */
export interface ObjectScene {
  key: unknown
  features: ReadonlyArray<OsmFeature>
  sources: readonly ProvenanceSource[]
  frame: GroundFrame
  profiles: ReadonlyMap<string, SolvedProfile> | null
  at: { lat: number; lon: number }
}
export interface ObjectHost {
  scene: THREE.Scene
  canvas: HTMLCanvasElement
  camera(): THREE.PerspectiveCamera | THREE.OrthographicCamera
  root(): THREE.Group | null
  read(): ObjectScene | null
  /** Meshes with a building to every face (district-pick). */
  buildingRoots(): THREE.Object3D[]
  shown(f: OsmFeature): boolean
  /** The ground is lifted or see-through. */
  under(): boolean
  models(): ModelVolume[]
  redraw?(): void
}

export interface StackEntry { id: string; type: string; name?: string; carried?: string; /** Metres over the ground there. */ overM: number }
export interface ModelGap {
  modelId: string
  /** Border to border over the ground; 0 when one stands on the other. */
  horizontalM: number
  /** The model's lowest point over the level of this thing (its surface, or the ground of a building). */
  lowM: number
  /** The model's highest point over the top of this thing, for what has a top. */
  highM?: number
  /** What the level of the thing is worth. */
  basis: FactBasis
  /** What its border is worth: half a usual width is not measured. */
  flatBasis: FactBasis
}
export interface ObjectSelection { info: MapObjectInfo; feature: OsmFeature; stack: StackEntry[]; gap: ModelGap | null }

export interface SnapCandidate { point: THREE.Vector3; kind: 'vertex' | 'midpoint' | 'edge'; edge: [THREE.Vector3, THREE.Vector3] | null }

export interface MapObjects {
  /** What is under a client-space point, or null. `reachPx`: how far around it still counts, for a finger. */
  pick(clientX: number, clientY: number, reachPx?: number): Promise<ObjectSelection | null>
  select(id: string): Promise<ObjectSelection | null>
  /** From the keyboard: the next thing around the selected one, near to far; −1 goes back. */
  step(by: 1 | -1): Promise<ObjectSelection | null>
  clear(): void
  selectedId(): string | null
  /** Outline and distance follow the map after a rebuild or a move. */
  refresh(): void
  /** Show or hide the line to the model. */
  showGap(on: boolean): void
  /** World box of the selected thing, for the camera. */
  box(id?: string): THREE.Box3 | null
  snapsNear(p: THREE.Vector3, reachM: number): SnapCandidate[]
  geojson(radiusM: number, around?: string | null): SurroundingsGeoJson | null
  /** Milliseconds of the last index and the last pick. */
  timings(): { indexMs: number; worstSliceMs: number; pickMs: number; features: number; boxes: number }
  dispose(): void
}

const COLOR = 0x22b8ff
const GAP_COLOR = 0xffb224
/** A click asks for things up to here; keyboard steps too. */
const AROUND_M = 90

export function createMapObjects(host: ObjectHost): MapObjects {
  let index: MapObjectIndex | null = null
  let scene: ObjectScene | null = null
  let writing: { key: unknown; done: Promise<MapObjectIndex | null> } | null = null
  let disposed = false
  let selected: { id: string; at?: { x: number; y: number } } | null = null
  let visited: string[] = []
  let gapShown = true
  let serial = 0
  const times = { indexMs: 0, worstSliceMs: 0, pickMs: 0, features: 0, boxes: 0 }

  // ── The overlay ────────────────────────────────────────────────────────────
  const overlay = new THREE.Group()
  overlay.name = 'map-object-selection'
  const outline = new Segments({ color: COLOR, width: 3 })
  const fill = new Fill(COLOR, 0.2)
  const gapLine = new Stroke({ color: GAP_COLOR, width: 2.5 })
  const gapDots = new Dots(GAP_COLOR, 9)
  const flatLabel = new Label('distance'), upLabel = new Label('distance', {}, { sub: true })
  for (const o of [outline.object, fill.object, gapLine.object, gapDots.object, flatLabel.object, upLabel.object]) {
    o.traverse((c) => { c.raycast = () => {} })
    overlay.add(o)
  }

  function putOn(): void {
    overlay.add(flatLabel.object, upLabel.object)
    if (!overlay.parent) host.scene.add(overlay)
  }
  /** A label is an element of the page: it goes when it is taken out itself, not with its group. */
  function takeOff(): void {
    overlay.remove(flatLabel.object, upLabel.object)
    overlay.removeFromParent()
  }

  async function ready(): Promise<MapObjectIndex | null> {
    const now = host.read()
    if (!now || disposed) return null
    if (index && scene?.key === now.key) { scene = now; return index }
    if (writing && writing.key === now.key) return writing.done
    const started = performance.now()
    let sliceFrom = started, worst = 0
    const done = runSliced(mapObjectIndexSteps(now), {
      budgetMs: 8,
      alive: () => { worst = Math.max(worst, performance.now() - sliceFrom); sliceFrom = performance.now(); return !disposed && host.read()?.key === now.key },
    }).then((made) => {
      if (!made) return null
      index = made; scene = now
      Object.assign(times, { indexMs: performance.now() - started, worstSliceMs: worst, features: made.features.length, boxes: made.owner.length })
      return made
    }).finally(() => { if (writing?.key === now.key) writing = null })
    writing = { key: now.key, done }
    return done
  }

  // ── The index's metres and the world ───────────────────────────────────────
  const toWorld = new THREE.Matrix4(), toPlan = new THREE.Matrix4()
  function aim(ix: MapObjectIndex): boolean {
    const root = host.root()
    if (!root) return false
    root.updateWorldMatrix(true, false)
    toWorld.copy(root.matrixWorld)
      .multiply(new THREE.Matrix4().makeTranslation(ix.origin.nx, ix.origin.ny, 0))
      .multiply(new THREE.Matrix4().makeScale(ix.mToN, ix.mToN, ix.mToN))
    toPlan.copy(toWorld).invert()
    return true
  }
  const world = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(toWorld)

  function rayAt(clientX: number, clientY: number): { ray: THREE.Ray; plan: PlanRay; pixel: number } | null {
    const r = host.canvas.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const camera = host.camera(), caster = new THREE.Raycaster()
    camera.updateMatrixWorld()
    caster.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), camera)
    const o = caster.ray.origin.clone().applyMatrix4(toPlan)
    const d = caster.ray.origin.clone().add(caster.ray.direction).applyMatrix4(toPlan).sub(o)
    const fov = (camera as THREE.PerspectiveCamera).fov
    const pixel = fov ? (2 * Math.tan((fov * Math.PI) / 360)) / r.height : 0
    return { ray: caster.ray, plan: { x: o.x, y: o.y, z: o.z, dx: d.x, dy: d.y, dz: d.z }, pixel }
  }

  function buildingAt(ray: THREE.Ray): { id: string; t: number } | null {
    const within = (o: THREE.Object3D): Ray6 => {
      o.updateWorldMatrix(true, false)
      const inverse = o.matrixWorld.clone().invert()
      const a = ray.origin.clone().applyMatrix4(inverse), b = ray.origin.clone().add(ray.direction).applyMatrix4(inverse).sub(a)
      return { x: a.x, y: a.y, z: a.z, dx: b.x, dy: b.y, dz: b.z }
    }
    let best: { id: string; t: number } | null = null
    for (const root of host.buildingRoots()) {
      const hit = castFeature(root, within, best?.t)
      if (hit) best = hit
    }
    return best
  }

  // ── What is said of a thing ────────────────────────────────────────────────
  function tell(ix: MapObjectIndex, sc: ObjectScene, i: number, at?: { x: number; y: number }): ObjectSelection {
    const info = describeObject({ index: ix, frame: sc.frame, profiles: sc.profiles, sources: sc.sources }, i, at)
    const p = at ?? middleOf(ix, i)
    const g = ix.groundZ(p.x, p.y)
    const stack = stackAt(ix, p.x, p.y).filter((s) => s.feature !== i && worthListing(ix.features[s.feature])).slice(0, 6).map(({ feature, z }): StackEntry => {
      const f = ix.features[feature], structure = f.vertical?.structure
      return { id: f.id, type: typeOf(f), name: f.name, overM: z - g, ...(structure && structure !== 'ground' && structure !== 'floating' ? { carried: structure } : {}) }
    })
    const gap = gapOf(ix, sc, i, info)
    draw(ix, i)
    drawGap(ix, gap)
    putOn()
    host.redraw?.()
    return { info, feature: ix.features[i], stack, gap: gap?.told ?? null }
  }
  const worthListing = (f: OsmFeature): boolean => f.kind !== 'green' && f.kind !== 'tree' && f.kind !== 'furniture'

  function middleOf(ix: MapObjectIndex, i: number): { x: number; y: number } {
    const area = ix.areas.get(i)
    if (area) return area.ring.reduce((m, p) => ({ x: m.x + p.x / area.ring.length, y: m.y + p.y / area.ring.length }), { x: 0, y: 0 })
    const { line } = lineOf(ix, i)
    const a = line[(line.length - 1) >> 1] ?? { x: 0, y: 0 }, b = line[line.length >> 1] ?? a
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  function shapeOf(ix: MapObjectIndex, i: number): Shape {
    const area = ix.areas.get(i)
    if (area) return { pts: area.ring, closed: true, half: 0 }
    const { line, half } = lineOf(ix, i), f = ix.features[i]
    if (f.point) { const p = middleOf(ix, i); return { pts: [p], closed: false, half: f.kind === 'tree' ? 0 : Math.min(half, 0.3) } }
    return { pts: line, closed: false, half }
  }

  interface Gap { told: ModelGap; a: THREE.Vector3; corner: THREE.Vector3; b: THREE.Vector3 }
  function gapOf(ix: MapObjectIndex, sc: ObjectScene, i: number, info: MapObjectInfo): Gap | null {
    const whole = shapeOf(ix, i)
    if (ix.features[i].isSea || whole.pts.length > 4000) return null
    // Not the line with its half width around it: that would reach round the end of a street, ten metres too near.
    const parts: Shape[] = whole.closed || ix.features[i].point ? [whole] : quadsOf(ix, i).map((pts) => ({ pts, closed: true, half: 0 }))
    let best: { v: ModelVolume; gapM: number; from: { x: number; y: number }; to: { x: number; y: number } } | null = null
    for (const v of host.models()) {
      const ring = v.ring.map((p) => { const q = new THREE.Vector3(p.x, 0, p.z).applyMatrix4(toPlan); return { x: q.x, y: q.y } })
      for (const part of parts) {
        const g = planGap(part, { pts: ring, closed: true, half: 0 })
        if (g && (!best || g.gapM < best.gapM)) best = { v, ...g }
        if (g?.gapM === 0) break
      }
    }
    if (!best) return null
    const f = ix.features[i], { v, from, to } = best
    const onDeck = info.carried === 'bridge' || info.carried === 'tunnel' || info.carried === 'trench'
    const area = ix.areas.get(i)
    const level = f.kind !== 'building' && area?.top != null ? area.top : f.point || f.kind === 'building' ? ix.groundZ(from.x, from.y)
      : nearestLevel(ix, i, from)?.z ?? ix.groundZ(from.x, from.y)
    const a = world(from.x, from.y, level), far = world(to.x, to.y, level), low = v.low - a.y
    const height = info.facts.find((x) => x.key === 'height'), width = info.facts.find((x) => x.key === 'width')
    const told: ModelGap = {
      modelId: v.id, horizontalM: best.gapM, lowM: low,
      ...(height && (f.kind === 'building' || f.kind === 'barrier' || f.point) ? { highM: v.high - (a.y + height.value) } : {}),
      flatBasis: (width && isEstimate(width.basis)) || (builtThing(f)?.form === 'line') ? 'typical' : 'shape',
      basis: onDeck || f.kind === 'pier' || (area?.top != null && f.kind !== 'building') ? 'solved' : sc.frame.hasTerrain ? 'relief' : 'typical',
    }
    return { told, a, corner: far, b: new THREE.Vector3(far.x, v.low, far.z) }
  }

  const metres = (m: number): string => `${Math.abs(m) < 100 ? m.toFixed(1) : Math.round(m)} m`
  function drawGap(ix: MapObjectIndex | null, gap: Gap | null): void {
    const on = !!ix && !!gap && gapShown && gap.told.horizontalM > 0.05
    for (const o of [gapLine.object, gapDots.object, flatLabel.object, upLabel.object]) o.visible = false
    if (!on || !gap) return
    const rise = Math.abs(gap.told.lowM) > 0.3
    gapLine.setPoints(rise ? [gap.a, gap.corner, gap.b] : [gap.a, gap.corner])
    gapDots.setPoints(rise ? [gap.a, gap.b] : [gap.a, gap.corner])
    flatLabel.setText(`${isEstimate(gap.told.flatBasis) ? '≈ ' : ''}${metres(gap.told.horizontalM)}`)
    flatLabel.setPosition(gap.a.clone().lerp(gap.corner, 0.5))
    if (rise) {
      // An estimated level is written as one, on the drawing too.
      upLabel.setText(`${gap.told.basis === 'relief' ? '' : '≈ '}${gap.told.lowM > 0 ? '+' : '−'}${metres(Math.abs(gap.told.lowM))}`)
      upLabel.setPosition(gap.corner.clone().lerp(gap.b, 0.5))
    }
  }

  // ── The outline ────────────────────────────────────────────────────────────
  function draw(ix: MapObjectIndex, i: number): void {
    const f = ix.features[i], segs: THREE.Vector3[] = [], fills: THREE.Vector3[] = [], tris: number[] = []
    const join = (a: THREE.Vector3, b: THREE.Vector3): void => { segs.push(a, b) }
    const area = ix.areas.get(i)
    if (area) {
      const ringAt = (r: ReadonlyArray<{ x: number; y: number }>, z: (x: number, y: number) => number): THREE.Vector3[] => r.map((p) => world(p.x, p.y, z(p.x, p.y)))
      const loop = (r: THREE.Vector3[]): void => { r.forEach((p, j) => join(p, r[(j + 1) % r.length])) }
      const building = f.kind === 'building'
      const top = building ? null : area.top
      const base = (x: number, y: number): number => (top ?? ix.groundZ(x, y)) + 0.15
      const rings = [area.ring, ...area.holes]
      if (building) {
        // The roof edge at one level, as it is drawn: from the mesh, not from the tags.
        const soup = host.buildingRoots().map((r) => featureTrianglesOf(r, f.id)).find(Boolean) ?? null
        let high = -Infinity
        if (soup) {
          for (let k = 1; k < soup.length; k += 3) high = Math.max(high, soup[k])
          // The walls go on under a slope so that no gap shows; the tint, seen through the ground, must not.
          const foot = Math.min(...ringAt(area.ring, base).map((p) => p.y))
          if (soup.length < 900_000) for (let k = 0; k < soup.length; k += 3) { fills.push(new THREE.Vector3(soup[k], Math.max(foot, soup[k + 1]), soup[k + 2])); tris.push(tris.length) }
        }
        for (const r of rings) {
          const low = ringAt(r, base), up = low.map((p) => new THREE.Vector3(p.x, Number.isFinite(high) ? high : p.y + f.height.heightM, p.z))
          loop(low); loop(up)
          r.forEach((p, j) => {
            // An upright at a real corner only: a mapped curve has a hundred points.
            const q = r[(j + r.length - 1) % r.length], n = r[(j + 1) % r.length]
            const turn = Math.abs(Math.atan2((p.x - q.x) * (n.y - p.y) - (p.y - q.y) * (n.x - p.x), (p.x - q.x) * (n.x - p.x) + (p.y - q.y) * (n.y - p.y)))
            if (turn > 0.35) join(low[j], up[j])
          })
        }
      } else {
        for (const r of rings) loop(ringAt(r, base))
        if (area.ring.length < 3000) {
          const all = [area.ring, ...area.holes].map((r) => r.map((p) => new THREE.Vector2(p.x, p.y)))
          const faces = THREE.ShapeUtils.triangulateShape(all[0], all.slice(1))
          for (const p of all.flat()) fills.push(world(p.x, p.y, base(p.x, p.y)))
          for (const t of faces) tris.push(...t)
        }
      }
    } else if (f.point) {
      const p = middleOf(ix, i), z = ix.groundZ(p.x, p.y), { h, r } = postSize(f), n = 20
      const ring = (at: number, reach: number): THREE.Vector3[] => Array.from({ length: n }, (_, k) => world(p.x + Math.cos((k / n) * 2 * Math.PI) * reach, p.y + Math.sin((k / n) * 2 * Math.PI) * reach, z + at))
      const reach = Math.max(0.5, r), low = ring(0.1, reach), up = ring(h, reach)
      low.forEach((q, k) => { join(q, low[(k + 1) % n]); join(up[k], up[(k + 1) % n]); if (k % 5 === 0) join(q, up[k]) })
    } else {
      const { line, half } = lineOf(ix, i)
      const wall = f.kind === 'barrier' || !!builtThing(f), high = wall ? ix.boxes[ix.first[i] * 10 + 9] : 0.25
      const left: THREE.Vector3[] = [], right: THREE.Vector3[] = []
      line.forEach((p, j) => {
        const q = line[Math.max(0, j - 1)], n = line[Math.min(line.length - 1, j + 1)], len = Math.hypot(n.x - q.x, n.y - q.y) || 1
        const ux = -(n.y - q.y) / len, uy = (n.x - q.x) / len
        left.push(world(p.x + ux * half, p.y + uy * half, p.z + high)); right.push(world(p.x - ux * half, p.y - uy * half, p.z + (f.kind === 'barrier' ? 0.1 : high)))
      })
      for (let j = 1; j < line.length; j++) {
        join(left[j - 1], left[j]); join(right[j - 1], right[j])
        const k = fills.length
        fills.push(left[j - 1], right[j - 1], right[j], left[j]); tris.push(k, k + 1, k + 2, k, k + 2, k + 3)
      }
      if (line.length > 1) { join(left[0], right[0]); join(left[left.length - 1], right[right.length - 1]) }
    }
    outline.setSegments(segs)
    fill.setPolygon(fills, tris)
    // A whole building seen through itself doubles every wall: lighter.
    fill.setOpacity(f.kind === 'building' ? 0.1 : 0.24)
  }

  function clear(): void {
    selected = null; visited = []; serial++
    takeOff()
    host.redraw?.()
  }

  async function show(id: string, at?: { x: number; y: number }): Promise<ObjectSelection | null> {
    const run = ++serial
    const ix = await ready()
    if (run !== serial) return null
    const i = ix?.byId.get(id)
    if (!ix || i === undefined || !scene || !aim(ix)) return null
    selected = { id, at }
    return tell(ix, scene, i, at)
  }

  /** What one pixel shows. */
  function at(ix: MapObjectIndex, clientX: number, clientY: number): { i: number; p: { x: number; y: number } } | null {
    const r = rayAt(clientX, clientY)
    if (!r) return null
    const g = rayToGround({ x: r.plan.x, y: r.plan.z, z: r.plan.y }, { x: r.plan.dx, y: r.plan.dz, z: r.plan.dy }, 12_000, (x, y) => ix.groundZ(x, y))
    const ground = g ? Math.hypot(g.x - r.plan.x, g.z - r.plan.y, g.y - r.plan.z) / Math.hypot(r.plan.dx, r.plan.dy, r.plan.dz) : Infinity
    const wall = buildingAt(r.ray)
    const under = host.under()
    const building = wall && (under || wall.t <= ground + 3) ? wall : null
    const thing = castObjects(ix, r.plan, { pixel: r.pixel, ground, within: building?.t, shown: host.shown, under })
    return thing ? { i: thing.feature, p: thing.point } : building && ix.byId.has(building.id)
      ? { i: ix.byId.get(building.id)!, p: { x: r.plan.x + r.plan.dx * building.t, y: r.plan.y + r.plan.dy * building.t } } : null
  }

  return {
    async pick(clientX, clientY, reachPx = 0) {
      const run = ++serial
      const ix = await ready()
      if (run !== serial || !ix || !scene || !aim(ix)) return null
      const t0 = performance.now()
      let chosen = at(ix, clientX, clientY)
      // A fingertip covers what it aims at: when its middle meets nothing, what its edge touches is meant.
      for (let k = 0; !chosen && reachPx > 0 && k < 6; k++) chosen = at(ix, clientX + Math.sin((k * Math.PI) / 3) * reachPx, clientY + Math.cos((k * Math.PI) / 3) * reachPx)
      times.pickMs = performance.now() - t0
      if (!chosen) return null
      const where = { x: chosen.p.x, y: chosen.p.y }
      selected = { id: ix.features[chosen.i].id, at: where }; visited = [selected.id]
      return tell(ix, scene, chosen.i, where)
    },
    async select(id) { visited = [...visited.filter((v) => v !== id), id]; return show(id, selected?.at) },
    async step(by) {
      const ix = await ready()
      if (!ix || !aim(ix)) return null
      if (by < 0) {
        if (visited.length < 2) return null
        visited.pop()
        return show(visited[visited.length - 1])
      }
      const from = selected && ix.byId.has(selected.id) ? middleOf(ix, ix.byId.get(selected.id)!) : { x: 0, y: 0 }
      const been = new Set(visited)
      let best: { id: string; d: number } | null = null
      for (const i of near(ix, from.x, from.y, AROUND_M)) {
        const f = ix.features[i]
        if (been.has(f.id) || !host.shown(f) || f.kind === 'tree' || f.vertical?.structure === 'tunnel') continue
        const d = planGap(shapeOf(ix, i), { pts: [from], closed: false, half: 0 })?.gapM ?? Infinity
        // Buildings and streets come before the lamp beside them.
        const cost = d + (f.point || f.kind === 'barrier' || f.style.crossing ? 25 : 0)
        if (!best || cost < best.d) best = { id: f.id, d: cost }
      }
      if (!best) return null
      visited.push(best.id)
      return show(best.id)
    },
    clear,
    selectedId: () => selected?.id ?? null,
    refresh() {
      if (!selected) return
      const { id, at } = selected
      void show(id, at).then((s) => { if (!s && selected?.id === id && index && !index.byId.has(id)) takeOff() })
    },
    showGap(on) { gapShown = on; if (selected) void show(selected.id, selected.at) },
    box(id = selected?.id) {
      const i = id === undefined ? undefined : index?.byId.get(id)
      if (!index || i === undefined || !aim(index)) return null
      const out = new THREE.Box3(), area = index.areas.get(i), f = index.features[i]
      const add = (x: number, y: number, z: number): void => { out.expandByPoint(world(x, y, z)) }
      if (area) for (const p of area.ring) { const g = area.top ?? index.groundZ(p.x, p.y); add(p.x, p.y, g); if (f.kind === 'building') add(p.x, p.y, g - f.height.heightM) }
      else for (const p of lineOf(index, i).line) add(p.x, p.y, p.z)
      if (f.point) out.expandByPoint(out.max.clone().setY(out.max.y + postSize(f).h))
      return out.isEmpty() ? null : out
    },
    snapsNear(p, reachM) {
      // Never written for a pointer that moves: asked for once, and answered when it is there.
      const now = host.read()
      if (!index || scene?.key !== now?.key) { void ready(); return [] }
      if (!aim(index)) return []
      const ix = index, q = p.clone().applyMatrix4(toPlan), out: SnapCandidate[] = []
      const close = (a: THREE.Vector3): boolean => a.distanceTo(p) <= reachM
      const corner = (a: THREE.Vector3): void => { if (close(a)) out.push({ point: a, kind: 'vertex', edge: null }) }
      const along = (a: THREE.Vector3, b: THREE.Vector3): void => {
        const mid = a.clone().lerp(b, 0.5)
        if (close(mid)) out.push({ point: mid, kind: 'midpoint', edge: [a, b] })
        const on = new THREE.Line3(a, b).closestPointToPoint(p, true, new THREE.Vector3())
        if (close(on)) out.push({ point: on, kind: 'edge', edge: [a, b] })
      }
      for (const i of near(ix, q.x, q.y, 1)) {
        const f = ix.features[i], area = ix.areas.get(i)
        if (!host.shown(f) || f.kind === 'tree' || f.kind === 'green' || f.vertical?.structure === 'tunnel') continue
        if (area) {
          if (f.kind === 'building') continue // its own mesh has better corners than its outline
          const r = area.ring.map((c) => world(c.x, c.y, area.top ?? ix.groundZ(c.x, c.y)))
          r.forEach((a, j) => { corner(a); along(a, r[(j + 1) % r.length]) })
          continue
        }
        if (f.point) { const m = middleOf(ix, i); corner(world(m.x, m.y, ix.groundZ(m.x, m.y))); continue }
        for (let b = ix.first[i]; b < ix.first[i + 1]; b++) {
          const k = b * 10, B = ix.boxes, len = B[k + 5], half = B[k + 7]
          const near2 = Math.hypot(q.x - B[k] - B[k + 3] * len / 2, q.y - B[k + 1] - B[k + 4] * len / 2)
          if (near2 > len / 2 + half + reachM) continue
          if (!overBox(ix, b, q.x, q.y) && near2 > len / 2 + reachM) continue
          for (const side of f.kind === 'barrier' ? [0] : [0, 1, -1]) {
            const ox = -B[k + 4] * half * side, oy = B[k + 3] * half * side
            along(world(B[k] + ox, B[k + 1] + oy, B[k + 2]), world(B[k] + B[k + 3] * len + ox, B[k + 1] + B[k + 4] * len + oy, B[k + 2] + B[k + 6] * len))
          }
        }
      }
      return out
    },
    geojson(radiusM, around) {
      const now = host.read()
      if (!now) return null
      let centre = now.at
      const i = around ? index?.byId.get(around) : undefined
      if (index && i !== undefined) {
        const m = middleOf(index, i)
        centre = normalizedToLatLon(index.origin.nx + m.x * index.mToN, index.origin.ny + m.y * index.mToN)
      }
      return surroundingsGeoJson(now.features, now.sources, centre as LatLonPoint, radiusM)
    },
    timings: () => ({ ...times }),
    dispose() {
      disposed = true; clear(); index = null; scene = null
      for (const o of [outline, fill, gapLine, gapDots, flatLabel, upLabel]) o.dispose()
    },
  }
}
