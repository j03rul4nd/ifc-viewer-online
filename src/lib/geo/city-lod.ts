// ─── city-lod ─────────────────────────────────────────────────────────────────
// The far city as a set of cells that follow the camera: asks city-cells which
// ones the view needs, has a worker build them, keeps them as meshes and lets
// them go when the view has moved on or the budget is spent.
// See city-cells.ts for the rules and where the data comes from.
//
// Memory (WP1): a mesh keeps no geometry on the CPU once it is on the GPU (forty
// bytes a building stay, to know what the cursor is on: building-hulls) — every
// attribute array is dropped on upload, positions included; the worker has
// seated each building on the ground and packed the positions to 16 bits.
// So a new ground (the relief arrived, the exaggeration changed) rebuilds the
// meshes instead of moving their vertices, the old ones staying until the new
// ones replace them; and a restored WebGL context rebuilds everything
// (`contextRestored`), since three has nothing left to upload again.

import * as THREE from 'three'
import { createUnlitFacadeMaterial } from './facade-shader'
import {
  cellsInRange, admitCells, planUnits, fadeLevel, FADE_LEVELS, CELL_Z, CELL_DATA_Z,
  type CellLod, type CityUnit, type CityView,
} from './city-cells'
import type { ContextTone } from './building-mesh'
import type { CellAttribute, CellGround, CellRequest, CellResponse, ExcludeBox, OwnedStreet } from '../../workers/city-cells.worker'
import { castHulls, enterHull, wrapHulls, type Ray6 } from './building-hulls'
import type { GroundSamples } from './ground-samples'
import { createStreetPalette } from './city-street-material'
import type { StreetDetail } from './city-streets'
import { isNetOffline } from './net-gate'

/** Cells being built at once. One worker: more would only queue behind it. */
const MAX_IN_FLIGHT = 2
/** Built cells that may wait to be put on screen before more are asked for. */
const MAX_WAITING = 2
/** The plan is re-read this often; a camera does not cross a cell in less. */
const PLAN_EVERY_MS = 200
/** A cell out of the plan this long is unloaded. */
const UNLOAD_AFTER_MS = 2_500
/** A cell that failed to build is not asked for again for this long. */
const RETRY_AFTER_MS = 30_000

export interface CityLodStats {
  /** Meshes held (a far tile is one, for four cells). */
  cells: number
  mid: number
  far: number
  /** Of `far`, how many are whole z14 tiles. */
  farTiles: number
  triangles: number
  /** Of `triangles`, the streets'. */
  streetTriangles: number
  buildings: number
  inFlight: number
  /** Vertex + index bytes on the GPU. Nothing is kept on the CPU. */
  bytes: number
  /** Meshes the current plan asks for. */
  wanted: number
  lastError: string | null
}

export interface CityLodGround {
  /** Identity of the ground: a new object means every cell is rebuilt. */
  key: unknown
  /** The relief as data, for the worker; null = the flat map. */
  samples(): GroundSamples | null
}

export interface CityLod {
  /** Parent under the geo root: cells are in its normalized planar space. */
  readonly group: THREE.Group
  /** OpenMapTiles URL template, or null to draw nothing. */
  setSource(template: string | null): void
  /**
   * The full-detail district's box(es); their buildings are left out of the
   * cells. Only the cells a changed box touches are built again, and each stays
   * up until then.
   */
  setExclude(box: CellRequest['exclude']): void
  setTone(tone: ContextTone): void
  /**
   * Where a ray, in the group's own space, meets a building: how many times
   * `d` along it, or Infinity. Against each building's hull (building-hulls).
   */
  cast(ray: Ray6): number
  /**
   * The streets under the cells' buildings: how much of them (city-streets),
   * lit like the detailed district or plain like the simple one, and whether
   * they are on screen at all.
   */
  setStreets(opts: { detail: StreetDetail; lit: boolean; visible: boolean }): void
  /** Do the cells seed trees in parks and woods? Not where the ground paints them (forest-shader). */
  setTrees(on: boolean): void
  /** The district's ways that run past its boxes. A new array means they changed. */
  setOwnedStreets(ways: OwnedStreet[]): void
  /** The look's light on plain streets (map-look streetTint). */
  readonly streetTint: THREE.Color
  /** Triangles the planner may spend (city-cells cityAdmitTriangles). */
  setBudget(triangles: number): void
  /**
   * Per frame (cheap: it re-plans a few times a second). null = draw nothing.
   */
  update(view: CityView | null, ground: CityLodGround | null, anchor: { lat: number; lon: number }): void
  /** Buildings are appearing: draw every frame. */
  changing(): boolean
  /**
   * From here until release() what comes back from the worker waits: the cells
   * on screen stay as they are while the ones that replace them are built.
   */
  hold(): void
  /** Everything the present boxes and ground ask for is built, or `capMs` has passed. */
  settled(capMs: number): Promise<void>
  /** Put up all that waited, in this same frame. */
  release(): void
  /** The WebGL context came back: three has no arrays to re-upload, rebuild. */
  contextRestored(): void
  stats(): CityLodStats
  dispose(): void
}

interface Unit {
  key: string
  lod: CellLod
  tile: boolean
  /** Cell keys it draws. */
  cells: string[]
  /** null = built, and there is nothing there (sea, a park). */
  mesh: THREE.Mesh | null
  streets: THREE.Mesh | null
  streetTriangles: number
  /** Its buildings' hulls, local to `origin`, and the one around them all. */
  hulls: Float32Array
  around: Float32Array
  origin: { x: number; y: number }
  triangles: number
  buildings: number
  bytes: number
  /** The ground it was seated on. */
  groundKey: unknown
  /** The district's boxes it was built around. */
  cut: string
  /** When its mesh appeared, for the fade-in; null = not fading. */
  bornAt: number | null
  lastWanted: number
}

/** A mesh's geometry from what the worker packed; its arrays live on the GPU only. */
function geometryOf(attributes: readonly CellAttribute[], index: Uint16Array | Uint32Array | null, sphere: readonly number[]): { geometry: THREE.BufferGeometry; bytes: number } {
  const geometry = new THREE.BufferGeometry()
  let bytes = 0
  for (const a of attributes) {
    const attr = new THREE.BufferAttribute(a.array, a.itemSize, a.normalized)
    bytes += a.array.byteLength
    attr.onUpload(dropOnUpload)
    geometry.setAttribute(a.name, attr)
  }
  if (index) {
    bytes += index.byteLength
    geometry.setIndex(new THREE.BufferAttribute(index, 1).onUpload(dropOnUpload))
  }
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(sphere[0], sphere[1], sphere[2]), sphere[3])
  return { geometry, bytes }
}

/** Drop a buffer's CPU copy once three has it on the GPU. */
function dropOnUpload(this: THREE.BufferAttribute): void {
  ;(this as unknown as { array: unknown }).array = null
}

/**
 * The same unlit facade, dissolved in through a screen-door pattern: no
 * transparency, so no sorting and no depth trouble. A few shared materials,
 * one per step of the fade; a mesh steps through them and then goes back to
 * the opaque one, whose shader has no `discard` and so keeps early depth.
 */
function createFadeMaterial(level: number): THREE.MeshBasicMaterial {
  const m = createUnlitFacadeMaterial()
  m.name = `facade-unlit-fade-${level}`
  const base = m.onBeforeCompile
  const uCellFade = { value: (level + 1) / (FADE_LEVELS + 1) }
  m.customProgramCacheKey = () => 'facade-unlit-look-fade'
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer)
    const token = '#include <clipping_planes_fragment>'
    if (!shader.fragmentShader.includes(token)) throw new Error('city-lod: three no longer emits <clipping_planes_fragment>')
    shader.uniforms.uCellFade = uCellFade
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCellFade;')
      .replace(token, /* glsl */ `${token}
        {
          // Interleaved gradient noise: an even, fine screen-door.
          float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (n >= uCellFade) discard;
        }`)
  }
  return m
}

export function createCityLod(): CityLod {
  const group = new THREE.Group()
  group.name = 'city-cells'
  const material = createUnlitFacadeMaterial()
  const streetGroup = new THREE.Group()
  streetGroup.name = 'city-streets'
  group.add(streetGroup)
  const palette = createStreetPalette()
  const fadeMaterials = Array.from({ length: FADE_LEVELS }, (_, i) => createFadeMaterial(i))

  const units = new Map<string, Unit>()
  const inFlight = new Map<string, { id: number; lod: CellLod }>()
  const failedUntil = new Map<string, number>()
  /** What a cell cost at a level the last time it was built — kept for good. */
  const known = new Map<string, number>()
  let worker: Worker | null = null
  let nextId = 1
  interface Asked { unit: CityUnit; generation: number; groundKey: unknown; cut: string }
  const pending = new Map<number, Asked>()
  /** Cells back from the worker, not on screen yet: one goes up per frame. */
  const arrived: Array<{ msg: CellResponse; asked: Asked }> = []

  let template: string | null = null
  let exclude: ExcludeBox[] = []
  let owned: OwnedStreet[] = []
  /** Each owned way's box, as `exclude`. */
  let ownedBoxes: ExcludeBox[] = []
  let ownedVersion = 0
  let streetDetail: StreetDetail = 'none'
  let streetsLit = false
  let trees = true
  /** Per unit key, which boxes touch it; emptied when they change. */
  const cuts = new Map<string, string>()
  let tone: ContextTone = 'natural'
  let budget = 0
  let generation = 0
  let lastPlan = -Infinity
  /** The latest plan, by unit key. */
  let plan = new Map<string, CityUnit>()
  let lastError: string | null = null
  let ground: CityLodGround | null = null
  /** What the worker has been told to stand the cells on. */
  let told: { key: unknown; version: number } | null = null
  let anchor = { lat: 0, lon: 0 }
  let disposed = false
  let held: Array<{ msg: CellResponse; asked: Asked }> | null = null

  function ensureWorker(): Worker {
    if (worker) return worker
    worker = new Worker(new URL('../../workers/city-cells.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<CellResponse>) => onReply(e.data)
    return worker
  }

  /** The streets' materials at a step of the fade, on the mesh and on what it lays over the district. */
  function paintStreets(streets: THREE.Mesh, level: number | null): void {
    const materials = palette.get(streetsLit, level)
    streets.traverse((o) => { (o as THREE.Mesh).material = materials })
  }

  function disposeUnit(unit: Unit): void {
    if (unit.mesh) {
      group.remove(unit.mesh)
      unit.mesh.geometry.dispose()
    }
    if (unit.streets) {
      streetGroup.remove(unit.streets)
      unit.streets.traverse((o) => (o as THREE.Mesh).geometry.dispose())
    }
    units.delete(unit.key)
  }

  /** Everything built so far is for a state that no longer holds. */
  function reset(): void {
    generation++
    for (const unit of [...units.values()]) disposeUnit(unit)
    inFlight.clear()
    pending.clear()
    arrived.length = 0
    if (held) held = []
    failedUntil.clear()
    plan = new Map()
    lastPlan = -Infinity
  }

  /** The district's boxes that reach a unit's buildings, as a key to compare. */
  function cutOf(u: CityUnit): string {
    let cut = cuts.get(u.key)
    if (cut === undefined) {
      const size = 1 / 2 ** (u.tile ? CELL_DATA_Z : CELL_Z)
      // Buildings hang over the edge of the cell their middle is in.
      const pad = 0.25 / 2 ** CELL_Z
      const x0 = u.x * size - 0.5 - pad, x1 = x0 + size + 2 * pad
      const y1 = 0.5 - u.y * size + pad, y0 = y1 - size - 2 * pad
      const touches = (b: ExcludeBox): boolean => b.minNx < x1 && b.maxNx > x0 && b.minNy < y1 && b.maxNy > y0
      cut = JSON.stringify(exclude.filter(touches))
      if (streetDetail !== 'none' && ownedBoxes.some(touches)) cut += `|${ownedVersion}`
      if (!trees) cut += '|bare'
      cuts.set(u.key, cut)
    }
    return cut
  }

  function overlaps(a: readonly string[], b: readonly string[]): boolean {
    for (const k of a) if (b.includes(k)) return true
    return false
  }

  /** A unit has arrived: let go of what it now draws instead. */
  function retireUnder(unit: Unit): void {
    for (const other of [...units.values()]) {
      if (other === unit || !overlaps(other.cells, unit.cells)) continue
      if (unit.tile || !other.tile) { disposeUnit(other); continue }
      // A far tile splitting into cells: keep it until every cell of it that
      // the plan still draws has a mesh of its own, or it would leave holes.
      const done = other.cells.every((c) => !planDrawsCell(c) || (units.get(c)?.lod != null))
      if (done) disposeUnit(other)
    }
  }

  function drawnElsewhere(cell: string, except: Unit): boolean {
    for (const u of units.values()) if (u !== except && u.cells.includes(cell)) return true
    return false
  }

  function planDrawsCell(cell: string): boolean {
    if (plan.has(cell)) return true
    for (const u of plan.values()) if (u.tile && u.cells.includes(cell)) return true
    return false
  }

  function onReply(msg: CellResponse): void {
    const asked = pending.get(msg.id)
    pending.delete(msg.id)
    if (asked && !disposed && asked.generation === generation) arrived.push({ msg, asked })
  }

  /** One reply as a mesh. */
  function place(msg: CellResponse, p: Asked): void {
    const key = p.unit.key
    if (inFlight.get(key)?.id === msg.id) inFlight.delete(key)
    if (msg.type === 'error') {
      lastError = msg.message
      failedUntil.set(key, performance.now() + RETRY_AFTER_MS)
      return
    }
    if (p.unit.tile && msg.quarters) {
      p.unit.cells.forEach((c, i) => known.set(`${c}|far`, msg.quarters![i] ?? 0))
    } else {
      known.set(`${key}|${p.unit.lod}`, msg.triangles)
    }
    const unit: Unit = {
      key, lod: p.unit.lod, tile: p.unit.tile, cells: p.unit.cells, mesh: null,
      streets: null, streetTriangles: msg.streets?.triangles ?? 0,
      hulls: new Float32Array(0), around: new Float32Array(0), origin: { x: 0, y: 0 },
      triangles: msg.triangles, buildings: msg.buildings, bytes: 0, groundKey: p.groundKey, cut: p.cut,
      bornAt: null, lastWanted: performance.now(),
    }
    if (msg.place) {
      const { origin, centre, scale, sphere, hulls } = msg.place
      const { geometry, bytes } = geometryOf(msg.attributes, msg.index, sphere)
      unit.bytes += bytes
      unit.hulls = hulls
      unit.around = wrapHulls(hulls)
      unit.origin = origin
      const mesh = new THREE.Mesh(geometry, material)
      mesh.name = `city-cell ${key} ${p.unit.lod}`
      mesh.position.set(origin.x + centre[0], origin.y + centre[1], centre[2])
      mesh.scale.setScalar(scale)
      // With the district's buildings: above the tiles and the ground layers.
      mesh.renderOrder = 5
      // Not a pick target: these are scenery, and the CPU copy is gone anyway.
      mesh.raycast = () => {}
      unit.mesh = mesh
      group.add(mesh)
    }
    if (msg.streets) {
      const { attributes, index, flat, over, at, scale, sphere } = msg.streets
      const { geometry, bytes } = geometryOf(attributes, index, sphere)
      unit.bytes += bytes
      geometry.addGroup(0, flat, 0)
      if (over > flat) geometry.addGroup(flat, over - flat, 1)
      const mesh = new THREE.Mesh(geometry, palette.get(streetsLit, null))
      mesh.name = `city-streets ${key} ${p.unit.lod}`
      mesh.position.set(at[0], at[1], at[2])
      mesh.scale.setScalar(scale)
      // Over the relief, the greens and the water, under the district's own roads (4).
      mesh.renderOrder = 3.9
      mesh.raycast = () => {}
      if (index.length > over) {
        // The same buffers again, for the part that goes over the district's roads.
        const g = new THREE.BufferGeometry()
        for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a)
        g.setIndex(geometry.index)
        g.addGroup(over, index.length - over, 0)
        g.boundingSphere = geometry.boundingSphere
        const top = new THREE.Mesh(g, mesh.material)
        top.name = `city-streets-over ${key}`
        top.renderOrder = 4.02
        top.raycast = () => {}
        mesh.add(top)
      }
      unit.streets = mesh
      streetGroup.add(mesh)
    }
    // A first appearance dissolves in; a replacement (new level, new ground)
    // takes its predecessor's place at once.
    const replacing = [...units.values()].some((o) => (o.mesh || o.streets) && overlaps(o.cells, unit.cells))
    if (!replacing && (unit.mesh || unit.streets)) {
      unit.bornAt = performance.now()
      if (unit.mesh) unit.mesh.material = fadeMaterials[0]
      if (unit.streets) paintStreets(unit.streets, 0)
    }
    const prev = units.get(key)
    if (prev) { unit.lastWanted = prev.lastWanted; disposeUnit(prev) }
    units.set(key, unit)
    retireUnder(unit)
  }

  /** Before a cell is asked for: the ground it stands on, when the worker has another. */
  function tellGround(): void {
    const samples = ground?.samples() ?? null
    const now = { key: ground?.key ?? null, version: samples?.version ?? 0 }
    if (told && told.key === now.key && told.version === now.version) return
    told = now
    ensureWorker().postMessage({ type: 'ground', samples } satisfies CellGround)
  }

  function request(u: CityUnit): void {
    if (!template) return
    const id = nextId++
    inFlight.set(u.key, { id, lod: u.lod })
    pending.set(id, { unit: u, generation, groundKey: ground?.key ?? null, cut: cutOf(u) })
    tellGround()
    const msg: CellRequest = {
      type: 'build-cell', id, template, x: u.x, y: u.y, tile: u.tile, lod: u.lod,
      anchorLat: anchor.lat, anchorLon: anchor.lon, contextTone: tone, exclude: exclude.length > 0 ? exclude : null, noTrees: !trees,
      streets: u.lod === 'far' && streetDetail === 'full' ? 'majors' : streetDetail,
      owned: owned.length > 0 && cutOf(u).includes('|') ? owned : null,
    }
    ensureWorker().postMessage({ ...msg, offline: isNetOffline() })
  }

  /** What the plan draws around boxes or on a ground that no longer hold. */
  function stale(w: CityUnit): boolean {
    const unit = units.get(w.key)
    return !unit || unit.lod !== w.lod || unit.groundKey !== (ground?.key ?? null) || unit.cut !== cutOf(w)
  }

  /** Step the meshes that are dissolving in. Every frame, a handful at most. */
  function fade(now: number): void {
    for (const unit of units.values()) {
      if (unit.bornAt === null) continue
      const level = fadeLevel(now - unit.bornAt)
      if (unit.mesh) unit.mesh.material = level === null ? material : fadeMaterials[level]
      if (unit.streets) paintStreets(unit.streets, level)
      if (level === null) unit.bornAt = null
    }
  }

  return {
    group,

    setSource(next) {
      if (next === template) return
      template = next
      reset()
    },

    setExclude(box) {
      // Compared by value: the caller builds fresh boxes every frame.
      const next = box ? [box].flat() : []
      if (JSON.stringify(next) === JSON.stringify(exclude)) return
      exclude = next
      cuts.clear()
      lastPlan = -Infinity
    },

    setTone(next) {
      if (next === tone) return
      tone = next
      reset()
    },

    setStreets({ detail, lit, visible }) {
      streetGroup.visible = visible
      if (lit !== streetsLit) {
        streetsLit = lit
        for (const u of units.values()) if (u.streets && u.bornAt === null) paintStreets(u.streets, null)
      }
      if (detail === streetDetail) return
      streetDetail = detail
      reset()
    },

    setTrees(on) {
      if (on === trees) return
      trees = on
      cuts.clear()
      lastPlan = -Infinity
    },

    setOwnedStreets(ways) {
      if (ways === owned || (ways.length === 0 && owned.length === 0)) return
      owned = ways
      ownedVersion++
      ownedBoxes = ways.map((w) => {
        const b = { minNx: Infinity, maxNx: -Infinity, minNy: Infinity, maxNy: -Infinity }
        for (let i = 0; i < w.pts.length; i += 2) {
          b.minNx = Math.min(b.minNx, w.pts[i]); b.maxNx = Math.max(b.maxNx, w.pts[i])
          b.minNy = Math.min(b.minNy, w.pts[i + 1]); b.maxNy = Math.max(b.maxNy, w.pts[i + 1])
        }
        return b
      })
      cuts.clear()
      lastPlan = -Infinity
    },

    streetTint: palette.tint,

    setBudget(triangles) { budget = triangles },

    cast(ray) {
      let best = Infinity
      for (const u of units.values()) {
        if (!u.mesh) continue
        const r = { ...ray, x: ray.x - u.origin.x, y: ray.y - u.origin.y }
        if (enterHull(u.around, 0, r) < best) best = Math.min(best, castHulls(u.hulls, r, best))
      }
      return best
    },

    update(view, nextGround, nextAnchor) {
      if (disposed) return
      if (nextAnchor.lat !== anchor.lat || nextAnchor.lon !== anchor.lon) {
        // The scale every cell was built with has changed.
        anchor = { ...nextAnchor }
        reset()
      }
      ground = nextGround
      const now = performance.now()
      fade(now)
      if (held) held.push(...arrived.splice(0))
      const next = arrived.shift()
      if (next) place(next.msg, next.asked)
      if (now - lastPlan < PLAN_EVERY_MS) return
      lastPlan = now

      const current = new Map<string, CellLod>()
      for (const u of units.values()) for (const c of u.cells) current.set(c, u.lod)
      const admitted = view && template && budget > 0
        ? admitCells(cellsInRange(view, current), budget, (key, lod) => known.get(`${key}|${lod}`))
        : []
      const wanted = planUnits(admitted)
      plan = new Map(wanted.map((u) => [u.key, u]))
      for (const w of wanted) {
        const unit = units.get(w.key)
        if (unit) unit.lastWanted = now
        if (!stale(w)) continue
        // Built already, waiting for release().
        if (held?.some((h) => h.asked.unit.key === w.key && h.asked.unit.lod === w.lod && h.asked.cut === cutOf(w))) continue
        const flying = inFlight.get(w.key)
        if (flying && flying.lod === w.lod) continue
        if (pending.size >= MAX_IN_FLIGHT || inFlight.size >= MAX_IN_FLIGHT + MAX_WAITING + (held?.length ?? 0)) continue
        if ((failedUntil.get(w.key) ?? 0) > now) continue
        request(w)
      }
      for (const unit of [...units.values()]) {
        if (now - unit.lastWanted <= UNLOAD_AFTER_MS) continue
        // Its replacement (the other level) has not arrived: unloading now
        // would open a hole for the time the worker takes. retireUnder lets
        // it go the moment the new mesh is up.
        if ((unit.mesh || unit.streets) && unit.cells.some((c) => planDrawsCell(c) && !drawnElsewhere(c, unit))) continue
        disposeUnit(unit)
      }
    },

    changing() {
      if (arrived.length > 0) return true
      for (const u of units.values()) if (u.bornAt !== null) return true
      return false
    },

    hold() { held ??= [] },

    async settled(capMs) {
      const until = performance.now() + capMs
      // One plan with the new boxes must have run before the answer means anything.
      const asked = lastPlan
      while (!disposed && held && performance.now() < until) {
        await new Promise((r) => setTimeout(r, 30))
        const ready = [...plan.values()].every((w) => !stale(w) || (failedUntil.get(w.key) ?? 0) > performance.now()
          || held?.some((h) => h.asked.unit.key === w.key && h.asked.cut === cutOf(w)))
        if (lastPlan > Math.max(asked, 0) && ready) return
      }
    },

    release() {
      const waiting = held ?? []
      held = null
      for (const h of waiting) if (h.asked.generation === generation) place(h.msg, h.asked)
    },

    contextRestored() { reset() },

    stats() {
      let mid = 0, far = 0, farTiles = 0, triangles = 0, bytes = 0, buildings = 0, streetTriangles = 0
      for (const u of units.values()) {
        if (u.lod === 'mid') mid++; else far++
        if (u.tile) farTiles++
        triangles += u.triangles
        streetTriangles += u.streetTriangles
        bytes += u.bytes
        buildings += u.buildings
      }
      return {
        cells: units.size, mid, far, farTiles, triangles, streetTriangles, buildings, inFlight: inFlight.size, bytes,
        wanted: plan.size, lastError,
      }
    },

    dispose() {
      disposed = true
      reset()
      worker?.terminate()
      worker = null
      material.dispose()
      palette.dispose()
      for (const m of fadeMaterials) m.dispose()
      group.removeFromParent()
    },
  }
}
