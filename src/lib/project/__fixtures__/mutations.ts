// E-PROJECT P4 fixtures: mutations of REAL summaries (hotel-vela A/S/M) that should each
// trigger one cross-model check. Inputs are never modified; every helper returns copies.

import type { ContextSummaryV2 } from '../../context/types'
import type { ProjectModelInput } from '../types'

type S = ContextSummaryV2
const with_ = (x: ProjectModelInput, f: (s: S) => S): ProjectModelInput => ({ modelId: x.modelId, summary: f(structuredClone(x.summary)) })
const byRole = (set: ProjectModelInput[], role: string) => {
  const m = set.find((x) => x.summary.modelKey.iso19650?.role === role)
  if (!m) throw new Error(`no ${role} model`)
  return m
}
const replace = (set: ProjectModelInput[], next: ProjectModelInput) => set.map((x) => (x.modelId === next.modelId ? next : x))

/** X-01: one storey of the A model raised by 0.5 m. */
export function shiftStorey(set: ProjectModelInput[], deltaM = 0.5): ProjectModelInput[] {
  return replace(set, with_(byRole(set, 'A'), (s) => {
    const i = Math.floor(s.storeys.length / 2)
    s.storeys[i] = { ...s.storeys[i], elev: s.storeys[i].elev + deltaM }
    return s
  }))
}

/** X-02: the M model's map conversion moved 12 m east and rotated 1°. */
export function changeGeoref(set: ProjectModelInput[]): ProjectModelInput[] {
  return replace(set, with_(byRole(set, 'M'), (s) => {
    s.georef = { ...s.georef, eastings: (s.georef.eastings ?? 0) + 12, rotationDeg: (s.georef.rotationDeg ?? 0) + 1 }
    return s
  }))
}

/** X-03: the M model's placements exported 2 km away (internal vs shared origin). */
export function shiftOrigin(set: ProjectModelInput[]): ProjectModelInput[] {
  return replace(set, with_(byRole(set, 'M'), (s) => {
    const b = s.placement.bboxM
    if (b) s.placement.bboxM = [b[0] + 2000, b[1] + 2000, b[2], b[3] + 2000, b[4] + 2000, b[5]]
    return s
  }))
}

/** X-04: an S column copied (same GlobalId, same placement) into the A model. */
export function duplicateGuid(set: ProjectModelInput[]): ProjectModelInput[] {
  const col = byRole(set, 'S').summary.dupKeys.find((k) => k.c === 'IfcColumn')
  if (!col) throw new Error('no column key')
  return replace(set, with_(byRole(set, 'A'), (s) => {
    s.dupKeys = [...s.dupKeys, { ...col }]
    s.classCounts = { ...s.classCounts, IfcColumn: (s.classCounts.IfcColumn ?? 0) + 1 }
    return s
  }))
}

/** X-05: IfcColumn authored in the architecture model. */
export function columnInArchitecture(set: ProjectModelInput[], n = 12): ProjectModelInput[] {
  return replace(set, with_(byRole(set, 'A'), (s) => {
    s.classCounts = { ...s.classCounts, IfcColumn: n }
    return s
  }))
}

/** X-06: the structural model removed from the federation. */
export function dropStructure(set: ProjectModelInput[]): ProjectModelInput[] {
  const s = byRole(set, 'S')
  return set.filter((x) => x !== s)
}

/** X-07: the A model paired with an unrelated project (different GUID, code, name, site). */
export function unrelatedProject(set: ProjectModelInput[], other: ProjectModelInput): ProjectModelInput[] {
  const o = with_(other, (s) => {
    s.modelKey = { ...s.modelKey, projectGuid: '0000000000000000000000', projectName: 'Warehouse Zaragoza', iso19650: { ...s.modelKey.iso19650, project: 'ZAR' } }
    return s
  })
  return [byRole(set, 'A'), { ...o, modelId: `${o.modelId}-unrelated` }]
}
