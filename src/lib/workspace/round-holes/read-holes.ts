// ─── The holes of a file ─────────────────────────────────────────────────────
// They are not things and never clash; they are read to be able to say of a pipe
// whether somebody left a hole for it. An asking for one ("provision for void")
// is a question, not a thing either.

import { IFCRELCOVERSBLDGELEMENTS, IFCRELFILLSELEMENT, IFCRELVOIDSELEMENT, type IfcAPI } from 'web-ifc'
import type { VoidInfo, Voids } from './types'

type Line = Record<string, unknown>
const value = (v: unknown): unknown => (v as { value?: unknown } | null | undefined)?.value
const ref = (v: unknown): number => Number(value(v) ?? 0), text = (v: unknown): string => String(value(v) ?? '')

/** IFC4 says it in its kind; IFC2x3 and most programs, in the text of its type. */
export const isAsking = (l: Line): boolean => /PROVISION_?\s*FOR_?\s*(VOID|SPACE|OPENING)/i.test(`${text(l.PredefinedType)} ${text(l.ObjectType)}`)

export function trianglesOf(api: IfcAPI, m: number, id: number): { origin: [number, number, number]; tris: Float32Array } | null {
  let mesh: ReturnType<IfcAPI['GetFlatMesh']>
  try { mesh = api.GetFlatMesh(m, id) } catch { return null }
  const out: number[] = []; let origin: [number, number, number] | null = null
  for (let k = 0; k < mesh.geometries.size(); k++) {
    const pg = mesh.geometries.get(k), M = pg.flatTransformation
    try {
      const gg = api.GetGeometry(m, pg.geometryExpressID), v = api.GetVertexArray(gg.GetVertexData(), gg.GetVertexDataSize()), i = api.GetIndexArray(gg.GetIndexData(), gg.GetIndexDataSize())
      for (let t = 0; t < i.length; t++) {
        const q = i[t] * 6, x = v[q], y = v[q + 1], z = v[q + 2]
        const X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14]
        origin ??= [X, Y, Z]; out.push(X - origin[0], Y - origin[1], Z - origin[2])
      }
      gg.delete()
    } catch { /* that piece has no shape */ }
  }
  return origin && out.length ? { origin, tris: Float32Array.from(out) } : null
}

/** `at`: index of each element of the file, by its number in it. `asked`: the ones that ask, that are not among the elements. */
export function readVoids(api: IfcAPI, m: number, at: ReadonlyMap<number, number>, asked: readonly number[], classOf: (id: number) => string): Voids {
  const line = (id: number): Line => { try { return (api.GetLine(m, id) ?? {}) as Line } catch { return {} } }
  const each = (type: number, f: (l: Line) => void): void => { try { const ids = api.GetLineIDsWithType(m, type); for (let i = 0; i < ids.size(); i++) f(line(ids.get(i))) } catch { /* the file has none */ } }
  const filled = new Set<number>(), list: VoidInfo[] = [], shapes: Array<{ origin: [number, number, number]; tris: Float32Array }> = [], covers: Voids['covers'] = []
  each(IFCRELFILLSELEMENT, (l) => filled.add(ref(l.RelatingOpeningElement)))
  const add = (id: number, host: number): void => {
    const s = trianglesOf(api, m, id); if (!s) return
    const l = line(id); shapes.push(s); list.push({ g: text(l.GlobalId), n: text(l.Name), c: classOf(id), host, filled: filled.has(id), asked: host < 0 })
  }
  each(IFCRELVOIDSELEMENT, (l) => { const host = at.get(ref(l.RelatingBuildingElement)); if (host !== undefined) add(ref(l.RelatedOpeningElement), host) })
  for (const id of asked) add(id, -1)
  each(IFCRELCOVERSBLDGELEMENTS, (l) => { const on = at.get(ref(l.RelatingBuildingElement)); for (const c of Array.isArray(l.RelatedCoverings) ? l.RelatedCoverings : []) { const k = at.get(ref(c)); if (on !== undefined && k !== undefined) covers.push([k, on]) } })
  const positions = new Float32Array(shapes.reduce((n, s) => n + s.tris.length, 0)), offsets = new Uint32Array(shapes.length + 1), origins = new Float64Array(shapes.length * 3)
  let w = 0
  shapes.forEach((s, i) => { offsets[i] = w; positions.set(s.tris, w); w += s.tris.length; origins.set(s.origin, i * 3) })
  offsets[shapes.length] = w
  return { list, positions, offsets, origins, covers }
}
