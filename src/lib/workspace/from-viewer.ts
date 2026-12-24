// ─── The set of the viewer, on its way to a project ──────────────────────────
// Viewer and workspace are one page: the files go from hand to hand, in memory,
// and are not chosen again. Where each model was, and how the set looked, is
// written once the versions exist. After a reload there is nothing here.

import type { FederationManifestV1, RefId } from '../federation-manifest'
import type { Placing } from '../evidence/fit'
import { positionId, positionsOf, sameMove, type Position } from '../evidence/positions'
import { placesOf, tellRows, type Row, type Telling } from '../evidence/rows'
import { isRigid, measureOf, placingIn, thenIn, viewsIn, type Drawn } from '../evidence/together'
import { reconcile } from '../federation-reconcile'

export interface Brought {
  name: string
  manifest: FederationManifestV1
  files: Array<{ ref: RefId; file: File }>
  /** Where each one goes, in metres of the one that measures. */
  places: ReadonlyMap<RefId, Placing>
  measure: RefId | null
  /** Were stretched or leaning: they go where their file says, and it is told. */
  odd: RefId[]
  /** The file of the set says that they were moved, and not from where, or it was said of another version of the file. */
  lost?: RefId[]
}
let held: Brought | null = null
export const bring = (b: Brought): void => { held = b }
export const takeBrought = (): Brought | null => { const b = held; held = null; return b }

export interface Landed { projectId: string; deliveryId: string; stream: string }
/** What is said of a project once its files are in it. Null when nothing of the set came to it. `had`: the disciplines that were in it before. Those are not moved: it is asked, because somebody may have been trying something in the viewer. */
export function sayingOf(b: Brought, projectId: string, got: ReadonlyMap<RefId, Landed>, rows: readonly Row[], had: ReadonlySet<string> = new Set()): Telling[] | null {
  // Two versions of one discipline were open: the last one is the one that is seen.
  const last = new Map([...got].filter(([, l]) => l.projectId === projectId).map(([r, l]) => [l.stream, r])), here = [...got].filter(([r, l]) => l.projectId === projectId && last.get(l.stream) === r), of = Object.fromEntries(here.map(([r, l]) => [r, l.stream]))
  if (!here.length) return null
  const base = b.measure !== null && got.get(b.measure)?.projectId === projectId ? positionsOf(rows).get(got.get(b.measure)!.stream) ?? null : null
  const now = positionsOf(rows), all = here.flatMap(([r, l]): Position[] => {
    // The project had that one somewhere else already: the others go with it.
    const p = r === b.measure ? null : thenIn(b.places.get(r) ?? null, base)
    return p && !b.odd.includes(r) ? [{ stream: l.stream, from: l.deliveryId, why: 'viewer', dx: p.dx, dy: p.dy, dz: p.dz, turnDeg: p.turnDeg, pivot: p.pivot }] : []
  })
  const moves = all.filter((p) => !had.has(p.stream)).map((p): Telling<'position'> => ({ id: positionId(p.stream), kind: 'position', set: p })), asked = all.filter((p) => had.has(p.stream) && !sameMove(p, now.get(p.stream)))
  const models = b.manifest.models.filter((m) => of[m.refId] !== undefined), those = (l: readonly RefId[] = []): string[] => here.filter(([r]) => l.includes(r)).map(([, x]) => x.stream), odd = those(b.odd), lost = those(b.lost)
  return [...moves, { id: `lk:${b.manifest.id}`, kind: 'look', set: { name: b.name, manifest: { ...b.manifest, models }, of, ...(odd.length ? { odd } : {}), ...(lost.length ? { lost } : {}), ...(asked.length ? { asked } : {}) } }]
}
/** `had`: `project|discipline` of all there was before the set came. */
export async function land(b: Brought, got: ReadonlyMap<RefId, Landed>, by: string, had: ReadonlySet<string>): Promise<boolean> {
  let ok = true
  for (const pid of new Set([...got.values()].map((l) => l.projectId))) { const said = sayingOf(b, pid, got, (await placesOf(pid)).rows, new Set([...got.values()].flatMap((l) => (l.projectId === pid && had.has(`${pid}|${l.stream}`) ? [l.stream] : [])))); if (said && (await tellRows(pid, by, 'person', said)) === null) ok = false }
  return ok
}

// ── The same set, from its file (.ifcfed.json) and its models ────────────────

export const isSetName = (name: string): boolean => /\.ifcfed\.json$/i.test(name)
export interface SetFile { file: File; sha256?: string }
/** Which of the models of the set are here. */
export const whoIsHere = (m: FederationManifestV1, files: readonly SetFile[]): ReturnType<typeof reconcile>['refs'] => reconcile(m, files.map((f) => ({ name: f.file.name, size: f.file.size, sha256: f.sha256 }))).refs
/** What the set says, for the files that are here. A model that is not in the set comes along, where its own file says. */
export function broughtOf(m: FederationManifestV1, files: readonly SetFile[]): Brought {
  const { refs, unassigned } = reconcile(m, files.map((f) => ({ name: f.file.name, size: f.file.size, sha256: f.sha256 }))), here = refs.filter((r) => r.fileIndex !== undefined)
  const ref = (id: RefId): FederationManifestV1['models'][number] => m.models.find((x) => x.refId === id)!, zero = { x: 0, y: 0, z: 0 }
  // The name alone does not say that it is the file that somebody moved: with the same name there may be another version.
  const its = new Set(here.filter((r) => (ref(r.refId).sha256 ? r.matchedBy === 'sha256' : r.matchedBy === 'name+size')).map((r) => r.refId))
  const drawn = m.models.filter((x) => !x.parked).map((x): Drawn => ({ id: x.refId, c: x.coordination ?? zero, bytes: x.size, t: { position: zero, rotation: zero, scale: 1, ...x.transform } })), told = drawn.every((d) => ref(d.id).coordination)
  const measure = measureOf(drawn), alike = drawn.every((d) => JSON.stringify(d.t) === JSON.stringify(drawn[0].t)), places = new Map<RefId, Placing>(), lost: RefId[] = [], odd = drawn.filter((d) => !isRigid(d)).map((d) => d.id)
  // The one that measures may not be here yet: the others are still where they were between them.
  const mine = !!measure && (its.has(measure.id) || !here.some((r) => r.refId === measure.id))
  if (measure && !alike) for (const d of drawn) { const p = placingIn(measure, d); if (p) { if (told && its.has(d.id) && mine) places.set(d.id, p); else lost.push(d.id) } }
  return {
    name: m.name, manifest: { ...m, presentation: { ...m.presentation, views: measure && told ? viewsIn(measure, m.presentation.views) : m.presentation.views } }, places, measure: measure?.id ?? null, odd, ...(lost.length ? { lost } : {}),
    files: [...here.map((r) => ({ ref: r.refId, file: files[r.fileIndex!].file })), ...unassigned.map((i) => ({ ref: `more${i}`, file: files[i].file }))],
  }
}
/** What the file of the set needs to be told in metres of a project: the print of each model, and what it was drawn with. */
export async function markSet(m: FederationManifestV1, of: (i: number) => { bytes?: ArrayBuffer | Uint8Array; c: { x: number; y: number; z: number } | null } | null): Promise<FederationManifestV1> {
  const models = await Promise.all(m.models.map(async (x, i) => {
    const o = of(i); if (!o || x.parked) return x
    const hash = o.bytes?.byteLength ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', o.bytes as BufferSource))].map((b) => b.toString(16).padStart(2, '0')).join('') : undefined
    return { ...x, ...(hash ? { sha256: hash } : {}), coordination: o.c ? { x: o.c.x, y: o.c.y, z: o.c.z } : { x: 0, y: 0, z: 0 } }
  }))
  return { ...m, models }
}
