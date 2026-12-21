// ─── site-report/roof-collect ─────────────────────────────────────────────────
// Roofs of the loaded models, through the fragments geometry API (main thread):
// every IfcRoof, plus roof-like slabs (the slabs whose upward faces sit at the
// top of the model, within 1.5 m). Each element's upward triangles are binned
// by normal into planes, expressed in east/north/up with the map's north.

import * as THREE from 'three'
import type { FragmentsGeometrySource } from '../geo/footprint/scene-adapter'
import { mergeRoofsByGuid, type RoofInput, type RoofPlane } from './roof-sun'

export interface RoofSourceModel {
  model: FragmentsGeometrySource
  object: THREE.Object3D
  /** localId → GUID / name (from the spatial tree). */
  ids: Map<number, { guid: string; name: string; /** Parent element (IfcRoof → its slabs) when this item is a part. */ assembly?: number }>
}

interface Raw { cls: string; localId: number; planes: Map<string, RoofPlane & { y: number }>; topY: number; ids: RoofSourceModel['ids'] }

/**
 * `east`/`north`: unit scene vectors (XZ) of the map's east and north at the site.
 */
export async function collectRoofs(models: RoofSourceModel[], east: THREE.Vector3, north: THREE.Vector3, maxRoofs = 60): Promise<RoofInput[]> {
  const raws: Raw[] = []
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3()
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  for (const src of models) {
    let byCat: Record<string, number[]> = {}
    try { byCat = await src.model.getItemsOfCategories([/^IFCROOF$/i, /^IFCSLAB$/i]) } catch { continue }
    src.object.updateMatrixWorld(true)
    for (const [cat, ids] of Object.entries(byCat)) {
      for (let i = 0; i < ids.length; i += 100) {
        const batch = ids.slice(i, i + 100)
        let geo: Awaited<ReturnType<FragmentsGeometrySource['getItemsGeometry']>> = []
        try { geo = await src.model.getItemsGeometry(batch) } catch { continue }
        batch.forEach((localId, j) => {
          const raw: Raw = { cls: cat.toUpperCase(), localId, planes: new Map(), topY: -Infinity, ids: src.ids }
          for (const p of geo[j] ?? []) {
            const pos = p?.positions
            if (!pos || pos.length < 9) continue
            m.copy(p.transform ?? new THREE.Matrix4()).premultiply(src.object.matrixWorld)
            nm.getNormalMatrix(m)
            const idx = p.indices
            const count = idx ? idx.length : pos.length / 3
            for (let k = 0; k + 2 < count; k += 3) {
              const i0 = idx ? idx[k] : k, i1 = idx ? idx[k + 1] : k + 1, i2 = idx ? idx[k + 2] : k + 2
              a.set(pos[i0 * 3], pos[i0 * 3 + 1], pos[i0 * 3 + 2]).applyMatrix4(m)
              b.set(pos[i1 * 3], pos[i1 * 3 + 1], pos[i1 * 3 + 2]).applyMatrix4(m)
              c.set(pos[i2 * 3], pos[i2 * 3 + 1], pos[i2 * 3 + 2]).applyMatrix4(m)
              n.subVectors(b, a).cross(c.clone().sub(a))
              const area = n.length() / 2
              if (area < 1e-4) continue
              n.normalize()
              if (n.y < 0.2) continue
              const e = n.dot(east), no = n.dot(north), u = n.y
              const key = `${Math.round(e * 20)},${Math.round(no * 20)},${Math.round(u * 20)}`
              const pl = raw.planes.get(key)
              const y = (a.y + b.y + c.y) / 3
              if (pl) { pl.areaM2 += area; pl.y = Math.max(pl.y, y) } else raw.planes.set(key, { e, n: no, u, areaM2: area, y })
              if (y > raw.topY) raw.topY = y
            }
          }
          if (raw.planes.size) raws.push(raw)
        })
        await new Promise((r) => setTimeout(r, 0))
      }
    }
  }
  const roofs = raws.filter((r) => r.cls === 'IFCROOF')
  const slabs = raws.filter((r) => r.cls === 'IFCSLAB')
  const top = Math.max(-Infinity, ...raws.map((r) => r.topY))
  const roofLike = slabs.filter((r) => r.topY >= top - 1.5)
  // A slab that is a part of an IfcRoof counts as that roof, not as a roof of its own.
  const roofIds = new Set(roofs.map((r) => String(r.localId)))
  const partOfRoof = (r: Raw): number | null => { const a = r.ids.get(r.localId)?.assembly; return a !== undefined && roofIds.has(String(a)) ? a : null }
  const picked = [...roofs, ...slabs.filter((r) => partOfRoof(r) !== null),
    ...(roofs.length ? roofLike.filter((r) => r.topY >= top - 0.5) : roofLike).filter((r) => partOfRoof(r) === null)]
  const list = picked.map((r) => {
    const own = partOfRoof(r) ?? r.localId
    const info = r.ids.get(own)
    return {
      guid: info?.guid ?? `local:${own}`, name: info?.name ?? '', ifcClass: own === r.localId ? r.cls : 'IFCROOF',
      planes: [...r.planes.values()].map(({ e, n: no, u, areaM2 }) => { const l = Math.hypot(e, no, u) || 1; return { e: e / l, n: no / l, u: u / l, areaM2 } }),
    }
  })
  return mergeRoofsByGuid(list).slice(0, maxRoofs)
}
