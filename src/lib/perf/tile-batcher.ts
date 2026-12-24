// ─── Fewer drawing orders for a big model ─────────────────────────────────────
// The engine sends a model as hundreds of small tiles, each its own drawing
// order. In a real 454 MB bridge half of them hold 60 triangles or fewer: the
// GPU is idle while the processor prepares orders. Small opaque tiles that share
// a material are drawn together here, from one merged mesh.
//
// The tiles stay in the model as they are: hidden from the camera only (layers),
// with their data. Whatever the engine changes on one (colour, hiding, detail)
// takes it out of its batch in the same task, so the picture is always the one
// the engine asked for; it is grouped again later. docs/DEVICE_PERFORMANCE.md.

import * as THREE from 'three'

/** A tile above this is worth its own order. */
const MAX_TILE_VERTICES = 6000
/** Keeps 16-bit indices, and a batch small enough to be culled and rebuilt. */
const MAX_BATCH_VERTICES = 65_535
/** Segments in one batch of lines. */
const MAX_BATCH_SEGMENTS = 60_000
/** With fewer waiting, a material is grouped only once tiles stop arriving. */
const EAGER_TILES = 24
const QUIET_MS = 250

interface LineParts { data: Float32Array; filter: Uint8Array }

interface Entry {
  tile: THREE.Mesh
  parent: THREE.Object3D
  key: string
  signature: string
  bytes: number
  /** Vertices, or segments for lines. */
  size: number
  lines: boolean
  layers: number
  batch: Batch | null
}

interface Batch {
  mesh: THREE.Mesh
  key: string
  entries: Map<Entry, { start: number; count: number }>
  built: number
  live: number
}

export interface TileBatcher {
  /**
   * A tile arrived or changed. `shown` says which parts it draws, when its index
   * was rewritten (tile-ranges.ts) and its ranges no longer tell.
   */
  sync(tile: THREE.Mesh, shown?: string | null): void
  /** A tile is about to go. */
  remove(tile: THREE.Mesh): void
  /** Group what waits, for about `budgetMs`. True when the scene changed. */
  step(now: number, budgetMs: number): boolean
  /** Every tile draws itself again. */
  dispose(): void
  stats(): { batches: number; batched: number; waiting: number; keptBytes: number }
}

const isLines = (g: THREE.BufferGeometry): boolean => (g as { isLODGeometry?: boolean }).isLODGeometry === true

const lineParts = (g: THREE.BufferGeometry): LineParts | null => {
  const first = g.getAttribute('itemFirst') as THREE.InterleavedBufferAttribute | undefined
  const filter = g.getAttribute('itemFilter') as THREE.BufferAttribute | undefined
  const data = first?.data?.array as Float32Array | undefined
  return data && filter?.array ? { data, filter: filter.array as Uint8Array } : null
}

const lineFilter = (g: THREE.BufferGeometry): Uint8Array | undefined =>
  (g.getAttribute('itemFilter') as THREE.BufferAttribute | undefined)?.array as Uint8Array | undefined

/** The parts of a surface tile that are drawn, or null if any is highlighted. */
function drawnRanges(g: THREE.BufferGeometry): { start: number; count: number }[] | null {
  const total = g.index?.count ?? 0
  const out: { start: number; count: number }[] = []
  for (const { start, count, materialIndex } of g.groups) {
    if (materialIndex) return null
    const n = Math.min(count, total - start)
    if (n > 0) out.push({ start, count: n })
  }
  return out
}

/** What a tile draws right now, or null when it has to draw itself. */
function describe(tile: THREE.Mesh): { signature: string; size: number; bytes: number; lines: boolean } | null {
  const g = tile.geometry
  const materials = tile.material
  if (!Array.isArray(materials) || !materials[0] || !tile.visible || !tile.parent) return null
  const m = materials[0]
  // Transparent surfaces are drawn back to front, tile by tile.
  if (m.transparent || m.opacity < 1 || !m.visible || !m.depthTest || !m.depthWrite) return null
  if (isLines(g)) {
    const p = lineParts(g)
    if (!p) return null
    let hash = 0x811c9dc5, shown = 0
    for (const v of p.filter) {
      if (v > 1) return null
      shown += v
      hash = Math.imul(hash ^ v, 0x01000193)
    }
    return shown ? { signature: `l${hash >>> 0}:${shown}`, size: p.filter.length, bytes: p.data.byteLength, lines: true } : null
  }
  if (materials.length > 1 && g.groups.some((x) => x.materialIndex)) return null
  const index = g.index?.array, position = g.getAttribute('position') as THREE.BufferAttribute | undefined
  if (!index || !position?.array || position.count > MAX_TILE_VERTICES) return null
  const ranges = drawnRanges(g)
  if (!ranges?.length) return null
  let bytes = index.byteLength
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
    if (!a.array) return null
    bytes += a.array.byteLength
  }
  return { signature: ranges.map((r) => `${r.start}+${r.count}`).join(), size: position.count, bytes, lines: false }
}

/** The engine drops a tile's arrays once the GPU has them; a small tile keeps its own. */
function keepArrays(g: THREE.BufferGeometry): void {
  const nothing = (): void => {}
  if (isLines(g)) {
    const first = g.getAttribute('itemFirst') as THREE.InterleavedBufferAttribute | undefined
    if (first?.data) first.data.onUploadCallback = nothing
    return
  }
  if (g.index) g.index.onUploadCallback = nothing
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) a.onUploadCallback = nothing
}

export function createTileBatcher(opts: { maxKeptBytes: number }): TileBatcher {
  const entries = new Map<THREE.Mesh, Entry>()
  const waiting = new Map<string, Set<Entry>>()
  const batches = new Map<string, Set<Batch>>()
  let kept = 0
  let lastArrival = 0
  let dirty = false

  const wait = (e: Entry): void => {
    let set = waiting.get(e.key)
    if (!set) waiting.set(e.key, set = new Set())
    set.add(e)
    lastArrival = performance.now()
  }

  /** Line tiles with no segment to show, and the layers they had. */
  const hiddenLines = new Map<THREE.Mesh, number>()

  const showAlone = (e: Entry): void => { e.tile.layers.mask = e.layers }

  function discard(b: Batch): void {
    b.mesh.parent?.remove(b.mesh)
    b.mesh.geometry.dispose()
    const set = batches.get(b.key)
    set?.delete(b)
    if (set && !set.size) batches.delete(b.key)
    dirty = true
  }

  /** Take one tile out of its batch: its part of the batch stops being drawn. */
  function leave(e: Entry): void {
    const b = e.batch
    if (!b) return
    const part = b.entries.get(e)!
    const g = b.mesh.geometry
    if (e.lines) {
      const f = g.getAttribute('itemFilter') as THREE.InstancedBufferAttribute
      ;(f.array as Uint8Array).fill(0, part.start, part.start + part.count)
      f.addUpdateRange(part.start, part.count)
      f.needsUpdate = true
    } else {
      const index = g.index!
      ;(index.array as Uint16Array).fill(0, part.start, part.start + part.count)
      index.addUpdateRange(part.start, part.count)
      index.needsUpdate = true
    }
    b.entries.delete(e)
    b.live -= part.count
    e.batch = null
    showAlone(e)
    dirty = true
    // Mostly holes: the rest is grouped again.
    if (!b.entries.size || b.live < b.built / 2) {
      for (const rest of b.entries.keys()) { rest.batch = null; showAlone(rest); wait(rest) }
      discard(b)
    }
  }

  function forget(e: Entry): void {
    leave(e)
    waiting.get(e.key)?.delete(e)
    entries.delete(e.tile)
    kept -= e.bytes
  }

  function sync(tile: THREE.Mesh, shown?: string | null): void {
    if (isLines(tile.geometry)) {
      // Lines with nothing to show were still drawn, every segment of them.
      const empty = lineFilter(tile.geometry)?.every((x) => x === 0) ?? false
      if (empty) {
        const e = entries.get(tile)
        if (e) forget(e)
        if (!hiddenLines.has(tile)) { hiddenLines.set(tile, tile.layers.mask); tile.layers.mask = 0; dirty = true }
        return
      }
      const mask = hiddenLines.get(tile)
      if (mask !== undefined) { tile.layers.mask = mask; hiddenLines.delete(tile); dirty = true }
    }
    const now = describe(tile)
    if (now && shown) now.signature = shown
    const old = entries.get(tile)
    if (!now) { if (old) forget(old); return }
    const key = `${tile.parent!.uuid}|${(tile.material as THREE.Material[])[0].uuid}|${now.lines ? 'l' : Object.keys(tile.geometry.attributes).sort().join()}`
    if (old) {
      if (old.key === key && old.signature === now.signature) return
      forget(old)
    }
    if (kept + now.bytes > opts.maxKeptBytes) return
    keepArrays(tile.geometry)
    kept += now.bytes
    const e: Entry = { tile, parent: tile.parent!, key, ...now, layers: tile.layers.mask, batch: null }
    entries.set(tile, e)
    wait(e)
  }

  const toFirst = new THREE.Matrix4()
  const rel = new THREE.Matrix4()
  const v = new THREE.Vector3()

  function mergeLines(list: Entry[], parts: Batch['entries']): THREE.BufferGeometry {
    const total = list.reduce((n, e) => n + e.size, 0)
    const data = new Float32Array(total * 6), filter = new Uint8Array(total)
    const box = new THREE.Box3()
    let at = 0
    for (const e of list) {
      const p = lineParts(e.tile.geometry)!
      rel.multiplyMatrices(toFirst, e.tile.matrix)
      for (let i = 0; i < p.data.length; i += 3) {
        v.fromArray(p.data, i).applyMatrix4(rel).toArray(data, at * 6 + i)
        box.expandByPoint(v)
      }
      filter.set(p.filter, at)
      parts.set(e, { start: at, count: e.size })
      at += e.size
    }
    const like = list[0].tile.geometry
    const g = new THREE.InstancedBufferGeometry()
    // Own copies: the engine shares these two between all its line tiles, and
    // disposing of a geometry frees them for every other one.
    g.setIndex(like.index!.clone())
    g.setAttribute('position', like.getAttribute('position').clone())
    const buffer = new THREE.InstancedInterleavedBuffer(data, 6, 1)
    g.setAttribute('itemFirst', new THREE.InterleavedBufferAttribute(buffer, 3, 0))
    g.setAttribute('itemLast', new THREE.InterleavedBufferAttribute(buffer, 3, 3))
    g.setAttribute('itemFilter', new THREE.InstancedBufferAttribute(filter, 1))
    g.boundingBox = box
    return g
  }

  function mergeSurfaces(list: Entry[], parts: Batch['entries']): THREE.BufferGeometry {
    const like = list[0].tile.geometry
    const vertices = list.reduce((n, e) => n + e.size, 0)
    const ranges = list.map((e) => drawnRanges(e.tile.geometry)!)
    const index = new Uint16Array(ranges.flat().reduce((n, r) => n + r.count, 0))
    const g = new THREE.BufferGeometry()
    const box = new THREE.Box3()
    for (const [name, a] of Object.entries(like.attributes) as [string, THREE.BufferAttribute][]) {
      const Kind = a.array.constructor as new (n: number) => Float32Array
      g.setAttribute(name, new THREE.BufferAttribute(new Kind(vertices * a.itemSize), a.itemSize, a.normalized))
    }
    let vertex = 0, at = 0
    list.forEach((e, k) => {
      const from = e.tile.geometry
      for (const [name, a] of Object.entries(from.attributes) as [string, THREE.BufferAttribute][]) {
        const to = (g.getAttribute(name) as THREE.BufferAttribute).array as Float32Array
        if (name === 'position') {
          rel.multiplyMatrices(toFirst, e.tile.matrix)
          const src = a.array as Float32Array
          for (let i = 0; i < src.length; i += 3) {
            v.fromArray(src, i).applyMatrix4(rel).toArray(to, vertex * 3 + i)
            box.expandByPoint(v)
          }
        } else to.set(a.array as Float32Array, vertex * a.itemSize)
      }
      const src = from.index!.array, start = at
      for (const r of ranges[k]) for (let i = 0; i < r.count; i++) index[at++] = src[r.start + i] + vertex
      parts.set(e, { start, count: at - start })
      vertex += e.size
    })
    g.setIndex(new THREE.BufferAttribute(index, 1))
    g.boundingBox = box
    return g
  }

  /** Normals are copied, so tiles may only differ by where they are. */
  const onlyMoved = (a: THREE.Matrix4, b: THREE.Matrix4): boolean => {
    for (let i = 0; i < 12; i++) if (a.elements[i] !== b.elements[i]) return false
    return true
  }

  function build(list: Entry[]): void {
    const first = list[0].tile
    toFirst.copy(first.matrix).invert()
    const parts: Batch['entries'] = new Map()
    const g = list[0].lines ? mergeLines(list, parts) : mergeSurfaces(list, parts)
    g.boundingSphere = g.boundingBox!.getBoundingSphere(new THREE.Sphere())
    const material = (first.material as THREE.Material[])[0]
    const mesh = new THREE.Mesh(g, material)
    mesh.name = 'tile-batch'
    mesh.userData.tileBatch = true
    mesh.matrixAutoUpdate = false
    mesh.matrix.copy(first.matrix)
    mesh.matrixWorldNeedsUpdate = true
    mesh.layers.mask = list[0].layers
    mesh.renderOrder = first.renderOrder
    const lodSize = (material as { lodSize?: THREE.Vector2 }).lodSize
    if (lodSize) mesh.onBeforeRender = (renderer) => { renderer.getSize(lodSize) }   // line width, as the engine does
    // The photo look turns shadows on and off tile by tile: follow the tiles.
    const flag = (name: 'castShadow' | 'receiveShadow'): void => {
      Object.defineProperty(mesh, name, { get: () => (parts.keys().next().value?.tile ?? first)[name], set: () => {}, configurable: true })
    }
    flag('castShadow'); flag('receiveShadow')
    let built = 0
    for (const p of parts.values()) built += p.count
    const b: Batch = { mesh, key: list[0].key, entries: parts, built, live: built }
    for (const e of list) {
      e.batch = b
      e.tile.layers.mask = 0
      if (!e.lines) e.tile.geometry.dispose()   // its copy on the GPU; the arrays stay
    }
    let set = batches.get(b.key)
    if (!set) batches.set(b.key, set = new Set())
    set.add(b)
    list[0].parent.add(mesh)
    dirty = true
  }

  const regrouped = new Set<string>()
  /** Small leftovers of one material become one batch again, once per quiet spell. */
  function regroup(): void {
    const since = lastArrival
    for (const [key, set] of batches) {
      if (regrouped.has(key)) continue
      regrouped.add(key)
      const small = [...set].filter((b) => {
        let n = 0
        for (const e of b.entries.keys()) n += e.size
        return n < MAX_BATCH_VERTICES / 3
      })
      if (small.length < 4) continue
      for (const b of small) {
        for (const e of b.entries.keys()) { e.batch = null; showAlone(e); wait(e) }
        discard(b)
      }
      break
    }
    lastArrival = since
  }

  function step(now: number, budgetMs: number): boolean {
    const until = performance.now() + budgetMs
    const quiet = now - lastArrival > QUIET_MS
    if (quiet) regroup(); else regrouped.clear()
    for (const [key, set] of waiting) {
      if (!set.size) { waiting.delete(key); continue }
      if (set.size < EAGER_TILES && !quiet) continue
      if (set.size < 2) continue
      const pool = [...set]
      const limit = pool[0].lines ? MAX_BATCH_SEGMENTS : MAX_BATCH_VERTICES
      const list: Entry[] = []
      let size = 0
      for (const e of pool) {
        if (size + e.size > limit || !onlyMoved(e.tile.matrix, pool[0].tile.matrix)) continue
        list.push(e); size += e.size
      }
      for (const e of list) set.delete(e)
      if (list.length > 1) build(list)
      if (performance.now() > until) break
    }
    const changed = dirty
    dirty = false
    return changed
  }

  return {
    sync,
    remove(tile) { hiddenLines.delete(tile); const e = entries.get(tile); if (e) forget(e) },
    step,
    dispose() {
      for (const set of [...batches.values()]) for (const b of [...set]) {
        for (const e of b.entries.keys()) { e.batch = null; showAlone(e) }
        discard(b)
      }
      for (const [tile, mask] of hiddenLines) tile.layers.mask = mask
      hiddenLines.clear(); entries.clear(); waiting.clear(); kept = 0
    },
    stats() {
      let n = 0, batched = 0, left = 0
      for (const set of batches.values()) for (const b of set) { n++; batched += b.entries.size }
      for (const set of waiting.values()) left += set.size
      return { batches: n, batched, waiting: left, keptBytes: kept }
    },
  }
}
