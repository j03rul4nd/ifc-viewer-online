// From what is known of each photo to the places that they are taken from.

import { cameraSaid, fieldOf } from '../../../../../lib/evidence/facts'
import type { P3, Pose } from '../../../../../lib/evidence/camera'
import { cameraOf, EYE_M } from '../../../../../lib/evidence/beside'
import { viewpointsOf, type Stood, type Viewpoint } from '../../../../../lib/evidence/same-place/viewpoints'
import { between, layBy, wayBy, wayByThree, type Laid, type Way } from '../../../../../lib/evidence/same-place/over'
import { toDay, dayOf, nearest } from '../../../../../lib/evidence/same-place/ways'
import { overId, saidOver, type OverSaid } from '../../../../../lib/evidence/same-place/said'
import { valueOf, type Row } from '../../../../../lib/evidence/rows'
import { isWhole } from '../../../../../lib/evidence/sphere'
import type { Known } from '../PhotoPage'

/** The ones with a place and a level. The pictures of a walk have their own page. */
export const stoodOf = (known: Iterable<Known>, walked: { has: (id: string) => boolean }): Stood[] => [...known].flatMap((k): Stood[] => (!k.where || !k.floor || walked.has(k.p.id) ? [] : [{ id: k.p.id, level: k.floor.value.key, at: k.where.value, margin: k.where.margin, when: k.when?.value ?? null, look: isWhole(k.p) ? null : k.look?.value ?? null, ...(isWhole(k.p) ? { around: true as const } : {}) }]))
export interface Places { list: Viewpoint[]; /** Of a photo. Null: it is alone there, or nowhere. */ of: (id: string) => Viewpoint | null }
export function placesOf(all: readonly Stood[]): Places { const list = viewpointsOf(all).filter((v) => v.list.length > 1), by = new Map(list.flatMap((v) => v.list.map((s) => [s.id, v] as const))); return { list, of: (id) => by.get(id) ?? null } }

/** The photo that was seen is not here any more: the one that takes its place. `was`: the place as it was with it. */
export function insteadOf(was: Viewpoint, id: string, now: Places): string | null {
  const v = was.list.map((s) => now.of(s.id)).find((x) => !!x) ?? null, gone = was.list.find((s) => s.id === id); if (!v) return null
  if (!gone) return v.last
  const same = toDay(v.list, gone, dayOf(gone)); if (same.at === 'photo') return same.id
  return same.next?.id ?? same.prev?.id ?? (gone.look !== null ? nearest(v.list, gone.look)?.id : null) ?? v.last
}

/** Where its camera was, when somebody laid it over the model. */
const poseOf = (k: Known | undefined): Pose | null => (k && cameraSaid(k.p)?.value) ?? null
export type Over = { by: 'three'; m: number[] } | { by: 'cameras'; a: Pose; b: Pose; laid: Laid }
/** How `b` goes over `a`. Three points that somebody pressed on these two win: they were pressed for it. */
export function overOf(a: string, b: string, known: ReadonlyMap<string, Known>, rows: ReadonlyMap<string, Row>): Over | null {
  const r = rows.get(overId(a, b)), m = r && r.kind === 'over' ? saidOver(valueOf(r as Row<'over'>) as Partial<OverSaid> | null, a) : null
  if (m) return { by: 'three', m }
  const p = poseOf(known.get(a)), q = poseOf(known.get(b)); if (!p || !q) return null
  const at = (id: string): P3[] => cameraSaid(known.get(id)!.p)!.value.pairs.map((x) => x.at), laid = layBy(p, q, [...at(a), ...at(b)])
  return laid && { by: 'cameras', a: p, b: q, laid }
}
export const wayOf = (o: Over | null, shapes: [number, number], stage: { w: number; h: number }): Way | null => (!o ? null : o.by === 'three' ? wayByThree(o.m, shapes[0], shapes[1], stage) : between(o.b, o.a, o.laid.flat) ? wayBy({ ...o.a, shape: shapes[0] }, { ...o.b, shape: shapes[1] }, o.laid.flat, stage) : null)

/** The photo as something that stands in the model. Null: it is not known where it looks, or how high its level is. `sure`: its corners say it. */
export function standOf(k: Known): { pose: Pose; sure: boolean } | null {
  const c = cameraSaid(k.p); if (c) return { pose: c.value, sure: true }
  if (!k.where || !k.look || !k.floor || k.floor.value.unknown || isWhole(k.p)) return null
  const f = fieldOf(k.p), see = cameraOf(k.where.value, k.look.value, f, k.floor.value, k.p.read.drone?.pitch ?? 0), tilt = k.p.read.drone?.pitch ?? 0
  return { pose: { eye: [see.eye[0], -see.eye[2], k.floor.value.z + EYE_M], look: k.look.value, tilt, roll: 0, field: f.h, shape: Math.tan((f.h * Math.PI) / 360) / Math.tan((f.v * Math.PI) / 360) }, sure: false }
}
