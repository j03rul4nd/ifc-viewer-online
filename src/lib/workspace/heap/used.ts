// What came in a heap and somebody has used since: undoing does not take it
// away. "Used" is that something says its name: a link, a plan on a floor, an
// issue, a decision, something said to be built.

import { evidenceOf, mapOf } from '../../evidence/store'
import { placesOf } from '../../evidence/rows'
import { decisionsOf } from '../decide/log'
import { allIssues } from '../issues/store'
import type { Issue } from '../issues/model'

const live = (rows: ReadonlyArray<{ said: ReadonlyArray<{ undone?: string }> }>): string => JSON.stringify(rows.map((r) => ({ ...r, said: r.said.filter((s) => !s.undone) })).filter((r) => r.said.length))

/** Null: it cannot be known, and then nothing is taken away. */
export async function usedOf(projectId: string, ids: readonly string[]): Promise<Set<string> | null> {
  const [e, map, places, issues] = await Promise.all([evidenceOf(projectId), mapOf(projectId), placesOf(projectId), allIssues()]); if (!e.ok || !places.ok) return null
  const all = [...e.proofs, ...e.papers], touched = new Set(all.filter((p) => p.said.some((s) => !s.undone)).map((p) => p.id))
  const links = JSON.stringify(all.flatMap((p) => p.said.filter((s) => !s.undone).map((s) => s.value))), rest = [links, JSON.stringify(map), live(places.rows), JSON.stringify(e.notes), JSON.stringify(issues.filter((i) => i.projectId === projectId).map((i) => i.site ?? null))]
  return new Set(ids.filter((id) => touched.has(id) || rest.some((t) => t.includes(id))))
}

/** The issues that a version opened by itself, asked in the moment it is ready: nobody has had time to write one. */
export const openedBy = async (deliveryId: string): Promise<string[]> => (await allIssues()).filter((i) => i.origin?.deliveryId === deliveryId).map((i) => i.guid)
const untouched = (i: Issue): boolean => i.updated === i.created && !i.comments.length && !i.said?.length
/** Whether somebody has worked on a version. `own`: what it opened by itself, that goes with it while nobody touches it. */
export async function isWorkedOn(projectId: string, deliveryId: string, own: readonly string[]): Promise<boolean> {
  const [log, places, issues] = await Promise.all([decisionsOf(projectId), placesOf(projectId), allIssues()]), about = issues.filter((i) => i.origin?.deliveryId === deliveryId || Object.values(i.clash?.versions ?? {}).includes(deliveryId))
  const back = new Set(log.flatMap((d) => (d.what === 'undo' && d.of ? [d.of] : [])))
  return !places.ok || live(places.rows).includes(deliveryId) || log.some((d) => d.what !== 'undo' && d.deliveryId === deliveryId && !back.has(d.id)) || about.some((i) => !own.includes(i.guid) || !untouched(i))
}
