// ─── The set of the viewer, on its way to a project ──────────────────────────
// Viewer and workspace are one page: the files go from hand to hand, in memory,
// and are not chosen again. Where each model was, and how the set looked, is
// written once the versions exist. After a reload there is nothing here.

import type { FederationManifestV1, RefId } from '../federation-manifest'
import type { Placing } from '../evidence/fit'
import { positionId, positionsOf } from '../evidence/positions'
import { placesOf, tellRows, type Row, type Telling } from '../evidence/rows'
import { thenIn } from '../evidence/together'

export interface Brought {
  name: string
  manifest: FederationManifestV1
  files: Array<{ ref: RefId; file: File }>
  /** Where each one goes, in metres of the one that measures. */
  places: ReadonlyMap<RefId, Placing>
  measure: RefId | null
  /** Were stretched or leaning: they go where their file says, and it is told. */
  odd: RefId[]
}
let held: Brought | null = null
export const bring = (b: Brought): void => { held = b }
export const takeBrought = (): Brought | null => { const b = held; held = null; return b }

export interface Landed { projectId: string; deliveryId: string; stream: string }
/** What is said of a project once its files are in it. Null when nothing of the set came to it. */
export function sayingOf(b: Brought, projectId: string, got: ReadonlyMap<RefId, Landed>, rows: readonly Row[]): Telling[] | null {
  // Two versions of one discipline were open: the last one is the one that is seen.
  const last = new Map([...got].filter(([, l]) => l.projectId === projectId).map(([r, l]) => [l.stream, r])), here = [...got].filter(([r, l]) => l.projectId === projectId && last.get(l.stream) === r), of = Object.fromEntries(here.map(([r, l]) => [r, l.stream]))
  if (!here.length) return null
  const base = b.measure !== null && got.get(b.measure)?.projectId === projectId ? positionsOf(rows).get(got.get(b.measure)!.stream) ?? null : null
  const moves = here.flatMap(([r, l]): Telling<'position'>[] => {
    // The project had that one somewhere else already: the others go with it.
    const p = r === b.measure ? null : thenIn(b.places.get(r) ?? null, base)
    return p && !b.odd.includes(r) ? [{ id: positionId(l.stream), kind: 'position', set: { stream: l.stream, from: l.deliveryId, why: 'viewer', dx: p.dx, dy: p.dy, dz: p.dz, turnDeg: p.turnDeg, pivot: p.pivot } }] : []
  })
  const models = b.manifest.models.filter((m) => of[m.refId] !== undefined), odd = here.filter(([r]) => b.odd.includes(r)).map(([, l]) => l.stream)
  return [...moves, { id: `lk:${b.manifest.id}`, kind: 'look', set: { name: b.name, manifest: { ...b.manifest, models }, of, ...(odd.length ? { odd } : {}) } }]
}
export async function land(b: Brought, got: ReadonlyMap<RefId, Landed>, by: string): Promise<boolean> {
  let ok = true
  for (const pid of new Set([...got.values()].map((l) => l.projectId))) { const said = sayingOf(b, pid, got, (await placesOf(pid)).rows); if (said && (await tellRows(pid, by, 'person', said)) === null) ok = false }
  return ok
}
