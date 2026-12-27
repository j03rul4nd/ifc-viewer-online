// web-ifc gives a shape the number of its item in the file, also after cutting
// the openings of an element out of it. Two walls that share one shape in the
// file, one with a hole and one without, get the same number with different
// triangles: whoever keeps shapes by that number gives one the hole of the
// other. The shape of these elements is read for each one, and never kept.

import { IFCRELAGGREGATES, IFCRELVOIDSELEMENT, type IfcAPI } from 'web-ifc'

type Ref = { value?: number } | null | undefined

/** The elements that something is cut out of, and their parts. */
export function cutElements(api: IfcAPI, model: number): ReadonlySet<number> {
  const cut = new Set<number>()
  const each = (type: number, take: (line: Record<string, unknown>) => void): void => {
    try {
      const l = api.GetLineIDsWithType(model, type)
      for (let i = 0; i < l.size(); i++) { try { take(api.GetLine(model, l.get(i)) as Record<string, unknown>) } catch { /* one line that is not read */ } }
    } catch { /* a schema without it */ }
  }
  each(IFCRELVOIDSELEMENT, (r) => { const id = (r.RelatingBuildingElement as Ref)?.value; if (id) cut.add(id) })
  if (cut.size) each(IFCRELAGGREGATES, (r) => { if (cut.has((r.RelatingObject as Ref)?.value ?? 0)) for (const o of (r.RelatedObjects as Ref[] | undefined) ?? []) if (o?.value) cut.add(o.value) })
  return cut
}
