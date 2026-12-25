// ─── undrawn-elements ─────────────────────────────────────────────────────────
// What the converter leaves out of the 3D although the file gives it a shape,
// so the load can say so instead of leaving a silent gap. Two reasons:
//
//   unsupported — web-ifc or the converter makes nothing of the shape
//   misplaced   — web-ifc would put it in the wrong place (linear-placement-check),
//                 so it is kept out of the 3D; it stays in the tree
//
// An element without a shape in the file is neither: RULE_NO_GEOMETRY reports it.
//
// IfcImporter opens its own IfcAPI and offers no way in, so this listens on the
// class while one conversion runs. The model is already open and the streaming
// already happens: the only extra work is on the elements that came out empty.

import { IfcAPI, type FlatMesh } from 'web-ifc'
import type { UndrawnElements } from '../types'
import { misreadPlacementCheck } from './linear-placement-check'
import { drawableElementTypes, shapeReader } from './validator-no-geometry'

type StreamMeshes = IfcAPI['StreamMeshes']

const OBJECT_PLACEMENT = 5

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
  const drawn = new Set<number>()
  const misplaced = new Set<number>()
  const emptyGeometry = new Set<number>()
  let source: IfcAPI | null = null
  let isMisread: ((placementId: number) => boolean) | null = null
  let out: UndrawnElements | null = null
  let done = false

  proto.GetGeometry = function (this: IfcAPI, modelId, geometryId) {
    const g = original.GetGeometry.call(this, modelId, geometryId)
    if (!done && g.GetIndexDataSize() === 0) emptyGeometry.add(geometryId)
    return g
  }

  proto.StreamMeshes = function (this: IfcAPI, modelId, ids, onMesh) {
    if (done) return original.StreamMeshes.call(this, modelId, ids, onMesh)
    if (!source) {
      source = this
      isMisread = misreadPlacementCheck(this, modelId)
    }
    let kept: number[] = ids as number[]
    if (isMisread) {
      kept = []
      for (const id of ids as number[]) {
        const placement = this.GetRawLineData(modelId, id)?.arguments?.[OBJECT_PLACEMENT] as { type?: number; value?: number } | null
        if (placement?.type === 5 && typeof placement.value === 'number' && isMisread(placement.value)) misplaced.add(id)
        else kept.push(id)
      }
      if (kept.length === 0) return
    }
    original.StreamMeshes.call(this, modelId, kept, (mesh: FlatMesh, index: number, total: number) => {
      onMesh(mesh, index, total)
      // After the importer has asked for the geometry, so an empty one is known.
      for (let i = 0; i < mesh.geometries.size(); i++) {
        if (!emptyGeometry.has(mesh.geometries.get(i).geometryExpressID)) { drawn.add(mesh.expressID); break }
      }
    })
  } as StreamMeshes

  // The importer disposes of the API it streamed with as soon as the geometry
  // is over: the last moment the model is open.
  proto.Dispose = function (this: IfcAPI) {
    if (!done) {
      done = true
      try { out = collect(this, 0) } catch { /* the notice is a courtesy: never fail a load for it */ }
    }
    original.Dispose.call(this)
  }

  function collect(api: IfcAPI, modelId: number): UndrawnElements | null {
    const hasShape = shapeReader(api, modelId)
    const shaped = (id: number): boolean => { try { return hasShape(id) } catch { return false } }
    const unsupported: number[] = []
    for (const type of drawableElementTypes()) {
      const ids = api.GetLineIDsWithType(modelId, type)
      for (let i = 0; i < ids.size(); i++) {
        const id = ids.get(i)
        if (!drawn.has(id) && !misplaced.has(id) && shaped(id)) unsupported.push(id)
      }
    }
    const left = [...misplaced].filter(shaped)
    return unsupported.length + left.length > 0 ? { unsupported, misplaced: left } : null
  }

  return {
    result: () => out,
    stop: () => { done = true; Object.assign(proto, original) },
  }
}
