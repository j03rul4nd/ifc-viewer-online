// ─── undrawn-elements ─────────────────────────────────────────────────────────
// What the converter leaves out of the 3D although the file gives it a shape,
// so the load can say so instead of leaving a silent gap. Two reasons:
//
//   unsupported — web-ifc or the converter makes nothing of the shape
//   misplaced   — web-ifc would put it in the wrong place (linear-placement-check)
//                 or it is over 100 km from the origin, where the converter drops
//                 it; it stays in the tree
//
// An element without a shape in the file is neither: RULE_NO_GEOMETRY reports it.
//
// IfcImporter opens its own IfcAPI and offers no way in, so this listens on the
// class while one conversion runs. The model is already open and the streaming
// already happens class by class: each class is checked as it ends, so nothing is
// kept but the ids to report, and only elements that came out empty are read.

import { IfcAPI, IFCPROXY, IFCREFERENT, type FlatMesh } from 'web-ifc'
import type { UndrawnElements } from '../types'
import { misreadPlacementCheck } from './linear-placement-check'
import { drawableElementTypes, shapeReader } from './validator-no-geometry'
import { FAR_COORDINATE_THRESHOLD } from '../lib/ifc-far-coordinates'

type StreamMeshes = IfcAPI['StreamMeshes']

const OBJECT_PLACEMENT = 5
/** The converter's own limit; past it an element is skipped. */
const TOO_FAR = FAR_COORDINATE_THRESHOLD

let counted: Set<number> | null = null
/** Classes whose shape is missed when it is not there; openings and the like are not. */
const isCounted = (type: number): boolean =>
  (counted ??= new Set([...drawableElementTypes({ fasteners: true }), IFCPROXY, IFCREFERENT])).has(type)

export interface UndrawnWatch {
  /** Elements left out, or null when there are none. Call once the import is over. */
  result(): UndrawnElements | null
  /** Put web-ifc back as it was. */
  stop(): void
}

/** Watch the next IfcImporter run. Only one conversion may run meanwhile. */
export function watchUndrawn(): UndrawnWatch {
  const proto = IfcAPI.prototype
  const original = { StreamMeshes: proto.StreamMeshes, GetGeometry: proto.GetGeometry, Dispose: proto.Dispose }
  const unsupported: number[] = []
  const misplaced: number[] = []
  const emptyGeometry = new Set<number>()
  let started = false
  let done = false
  let isMisread: ((placementId: number) => boolean) | null = null
  let hasShape: ((id: number) => boolean) | null = null

  proto.GetGeometry = function (this: IfcAPI, modelId, geometryId) {
    const g = original.GetGeometry.call(this, modelId, geometryId)
    if (!done && g.GetIndexDataSize() === 0) emptyGeometry.add(geometryId)
    return g
  }

  // The importer calls this once per class.
  proto.StreamMeshes = function (this: IfcAPI, modelId, ids, onMesh) {
    const all = ids as number[]
    if (done || all.length === 0) return original.StreamMeshes.call(this, modelId, ids, onMesh)
    if (!started) {
      started = true
      isMisread = misreadPlacementCheck(this, modelId)
      hasShape = shapeReader(this, modelId)
    }
    const shaped = (id: number): boolean => { try { return hasShape?.(id) ?? false } catch { return false } }

    let kept = all
    if (isMisread) {
      kept = []
      for (const id of all) {
        const placement = this.GetRawLineData(modelId, id)?.arguments?.[OBJECT_PLACEMENT] as { type?: number; value?: number } | null
        if (placement?.type === 5 && typeof placement.value === 'number' && isMisread(placement.value)) {
          if (shaped(id)) misplaced.push(id)
        } else kept.push(id)
      }
      if (kept.length === 0) return
    }

    const drawn = new Set<number>()
    original.StreamMeshes.call(this, modelId, kept, (mesh: FlatMesh, index: number, total: number) => {
      onMesh(mesh, index, total)
      const n = mesh.geometries.size()
      if (n === 0) return
      const at = mesh.geometries.get(0).flatTransformation
      if (at[12] > TOO_FAR || at[13] > TOO_FAR || at[14] > TOO_FAR) {
        misplaced.push(mesh.expressID)
        drawn.add(mesh.expressID)
        return
      }
      // After the importer has asked for the geometry, so an empty one is known.
      for (let i = 0; i < n; i++) {
        if (!emptyGeometry.has(mesh.geometries.get(i).geometryExpressID)) { drawn.add(mesh.expressID); break }
      }
    })
    if (drawn.size === kept.length) return
    try {
      if (!isCounted(this.GetLineType(modelId, kept[0]) as number)) return
      for (const id of kept) if (!drawn.has(id) && shaped(id)) unsupported.push(id)
    } catch { /* the notice is a courtesy: never fail a load for it */ }
  } as StreamMeshes

  const finish = (): void => {
    // Both hold web-ifc and its whole memory, no longer needed.
    done = true
    isMisread = hasShape = null
    emptyGeometry.clear()
  }

  // The importer disposes of the API it streamed with as soon as the geometry
  // is over, and goes on for a while without it.
  proto.Dispose = function (this: IfcAPI) {
    finish()
    original.Dispose.call(this)
  }

  return {
    result: () => (unsupported.length + misplaced.length > 0 ? { unsupported, misplaced } : null),
    stop: () => { finish(); Object.assign(proto, original) },
  }
}
