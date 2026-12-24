// ─── One drawing order per colour, not per piece ──────────────────────────────
// Of each tile the engine shows only the elements that matter from here, as a
// list of ranges, and every range is a drawing order: up to 39 for one tile in a
// real bridge, and many more with a model coloured by type. Here the ranges of
// one colour are written one after another at the start of the tile's index, so
// each colour is one order. Same triangles, same sequence, same picture.
// Line tiles with nothing to show, which were still drawn, are skipped.
// docs/DEVICE_PERFORMANCE.md.

import * as THREE from 'three'

type IndexArray = Uint16Array | Uint32Array

interface Kept {
  /** The tile's index as the engine made it. */
  source: IndexArray
  signature: string
  groups: { start: number; count: number; materialIndex: number }[]
  /** Its index holds joined ranges, not the source. */
  joined: boolean
}

export interface TileRanges {
  /**
   * After the engine set what a tile shows, in the same task: nothing is drawn
   * in between. Past its memory a tile stays as the engine left it.
   */
  sync(tile: THREE.Mesh): void
  remove(tile: THREE.Mesh): void
  stats(): { tiles: number; joined: number; hiddenLines: number; keptBytes: number }
}

export function createTileRanges(opts: { maxKeptBytes: number }): TileRanges {
  const tiles = new Map<THREE.Mesh, Kept>()
  /** Line tiles with no segment to show, and the layers they had. */
  const hiddenLines = new Map<THREE.Mesh, number>()
  let keptBytes = 0

  function follow(tile: THREE.Mesh): Kept | null {
    const known = tiles.get(tile)
    if (known) return known
    const index = tile.geometry.index
    const source = index?.array as IndexArray | undefined
    // Twice: once joined, both copies are needed.
    if (!index || !source || keptBytes + source.byteLength * 2 > opts.maxKeptBytes) return null
    index.onUploadCallback = () => {}   // the engine drops the array here
    const kept: Kept = { source, signature: '', groups: [], joined: false }
    keptBytes += source.byteLength * 2
    tiles.set(tile, kept)
    return kept
  }

  function syncLines(tile: THREE.Mesh): void {
    const filter = (tile.geometry.getAttribute('itemFilter') as THREE.BufferAttribute | undefined)?.array as Uint8Array | undefined
    const empty = filter?.every((x) => x === 0) ?? false
    const before = hiddenLines.get(tile)
    if (empty && before === undefined) {
      hiddenLines.set(tile, tile.layers.mask)
      tile.layers.mask = 0   // not `visible`: that belongs to the app
    } else if (!empty && before !== undefined) {
      tile.layers.mask = before
      hiddenLines.delete(tile)
    }
  }

  function sync(tile: THREE.Mesh): void {
    const g = tile.geometry
    if ((g as { isLODGeometry?: boolean }).isLODGeometry) { syncLines(tile); return }
    if (!Array.isArray(tile.material)) return
    const kept = follow(tile)
    if (!kept) return
    const { source } = kept
    const materials = tile.material
    // Ranges of each material, in the engine's order.
    const byMaterial = new Map<THREE.Material, { index: number; ranges: { start: number; count: number }[] }>()
    let total = 0
    let signature = ''
    for (const { start, count, materialIndex = 0 } of g.groups) {
      const n = Math.min(count, source.length - start)
      const material = materials[materialIndex]
      if (n <= 0 || !material) continue
      let m = byMaterial.get(material)
      if (!m) byMaterial.set(material, m = { index: materialIndex, ranges: [] })
      m.ranges.push({ start, count: n })
      total += n
      signature += `${start}+${n}:${m.index},`
    }
    if (signature !== kept.signature || !kept.groups.length) {
      kept.signature = signature
      kept.groups = []
      const pieces = [...byMaterial.values()]
      const index = g.index!
      // Overlapping ranges can add up to more than the index holds: leave those.
      const join = total <= source.length && (kept.joined || pieces.some((p) => p.ranges.length > 1))
      if (join) {
        // A new array, never the source: the engine's order is needed next time.
        if (index.array === source) index.array = new (source.constructor as new (n: number) => IndexArray)(source.length)
        const out = index.array as IndexArray
        let at = 0
        for (const p of pieces) {
          const start = at
          for (const r of p.ranges) { out.set(source.subarray(r.start, r.start + r.count), at); at += r.count }
          kept.groups.push({ start, count: at - start, materialIndex: p.index })
        }
        index.clearUpdateRanges()
        index.addUpdateRange(0, at)
        index.needsUpdate = true
        kept.joined = true
      } else {
        if (kept.joined) {
          index.array = source
          index.clearUpdateRanges()
          index.needsUpdate = true
          kept.joined = false
        }
        for (const p of pieces) for (const r of p.ranges) kept.groups.push({ ...r, materialIndex: p.index })
      }
    }
    g.clearGroups()
    for (const x of kept.groups) g.addGroup(x.start, x.count, x.materialIndex)
  }

  return {
    sync,
    remove(tile) {
      hiddenLines.delete(tile)
      const kept = tiles.get(tile)
      if (!kept) return
      keptBytes -= kept.source.byteLength * 2
      tiles.delete(tile)
    },
    stats() {
      let joined = 0
      for (const k of tiles.values()) if (k.joined) joined++
      return { tiles: tiles.size, joined, hiddenLines: hiddenLines.size, keptBytes }
    },
  }
}
