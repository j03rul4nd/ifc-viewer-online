// What somebody did with a version since it is here. While there is nothing, it
// can be taken out and nobody is left speaking of a version that is not there.

import { evidenceOf, mapOf } from '../../evidence/store'
import { placesOf } from '../../evidence/rows'
import { logOf } from '../decide/log'
import { liveOf } from '../decide/line'
import { takenIn, lookKey } from '../round-send/copied'

export type BuiltOn =
  /** Something was decided in its review. */
  | 'decided'
  /** Something was said to be built on it. */
  | 'built'
  /** It was given to somebody to look at. */
  | 'asked'
  /** A photo, a document, a view or a place speaks of it. */
  | 'tied'
  /** Somebody was told about it. */
  | 'sent'
  /** This browser does not let us read it. */
  | 'unknown'

type Rows = ReadonlyArray<{ kind?: string; said: ReadonlyArray<{ undone?: string }> }>
const names = (rows: Rows, id: string): boolean => rows.some((r) => { const said = r.said.filter((s) => !s.undone); return said.length > 0 && JSON.stringify({ ...r, said }).includes(id) })
/** Null: nobody has done anything with it. */
export async function builtOn(projectId: string, deliveryId: string): Promise<BuiltOn | null> {
  const [log, places, e, map] = await Promise.all([logOf(projectId), placesOf(projectId), evidenceOf(projectId), mapOf(projectId)])
  if (!log.ok || !places.ok || !e.ok) return 'unknown'
  if (liveOf(log.lines).some((d) => d.deliveryId === deliveryId)) return 'decided'
  // What is worked out by itself when a version goes is not somebody's word; and to say which one you prefer is not to work on it.
  const rows = places.rows.filter((r) => r.kind !== 'gone' && r.kind !== 'opinion'), of = (...k: string[]): Rows => rows.filter((r) => k.includes(r.kind))
  if (names(of('built'), deliveryId)) return 'built'
  if (names(of('handover', 'ask'), deliveryId)) return 'asked'
  if (names(rows, deliveryId) || names([...e.proofs, ...e.papers], deliveryId) || JSON.stringify([map, e.notes]).includes(deliveryId)) return 'tied'
  return Object.keys(takenIn(deliveryId)).length || Object.keys(takenIn(lookKey(deliveryId))).length ? 'sent' : null
}
