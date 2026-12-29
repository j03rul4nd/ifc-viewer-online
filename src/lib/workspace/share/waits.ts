// What was written here and the company does not have yet: each issue and task
// against what both had the last time (`was`). Nothing is asked to anybody.

import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import type { Shared } from './state'
import { shortOf, valuesOf } from './twice'

export interface Waiting { /** `i|guid` or `t|when it was written`. */ thing: string; title: string }
/** Null: what the company has is not known here, as in one shared before 27 December 2026. */
export function waitingOf(s: Pick<Shared, 'id' | 'was'>, issues: readonly Issue[], work: readonly WorkItem[], me: string): Waiting[] | null {
  if (!s.was) return null
  const i = issues.filter((x) => x.projectId === s.id), w = work.filter((x) => x.projectId === s.id), now = shortOf(valuesOf(i, w, me)), titles = new Map<string, string>([...i.map((x) => [`i|${x.guid}`, x.title] as [string, string]), ...w.map((x) => [`t|${x.created}`, x.title] as [string, string])])
  return Object.entries(now).flatMap(([thing, h]) => (same(s.was![thing], h) ? [] : [{ thing, title: titles.get(thing) ?? '' }]))
}
/** One remembered with fewer fields is only compared in the ones that it has. */
const same = (was: string | undefined, now: string): boolean => { if (was === undefined) return false; const a = was.split('.'), b = now.split('.'); return a.every((h, k) => !h || h === b[k]) }
