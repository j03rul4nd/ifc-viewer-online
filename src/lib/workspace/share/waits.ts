// What was written here and the company does not have yet: each issue and task
// against what both had the last time (`was`). Nothing is asked to anybody.

import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import type { Shared } from './state'
import type { Message } from '../threads/model'
import type { GateEvent } from '../projects/gate'
import { short, shortOf, valuesOf } from './twice'

/** The conversation of each issue, of each task and of the project (`p|id`), in short. */
export function wordsOf(id: string, issues: readonly Issue[], work: readonly WorkItem[], talk: readonly Message[]): Record<string, string> {
  const say = (l: string[]): string => (l.length ? short(l.sort().join('\n')) : '')
  return Object.fromEntries([...issues.map((x) => [`i|${x.guid}`, say(x.comments.map((c) => `${c.guid}:${c.text}`))]), ...work.map((x) => [`t|${x.created}`, say(x.events.flatMap((e) => (e.what === 'comment' ? [`${e.id ?? e.at}:${e.body ?? ''}`] : [])))]), [`p|${id}`, say(talk.map((m) => m.id))]].filter(([, h]) => h))
}
export interface Waiting { /** `i|guid` or `t|when it was written`. */ thing: string; title: string; /** It was deleted here. */ gone?: true }
/** Null: what the company has is not known here, as in one shared before 27 December 2026. */
export function waitingOf(s: Pick<Shared, 'id' | 'was' | 'words'> & Partial<Pick<Shared, 'ids'>>, issues: readonly Issue[], work: readonly WorkItem[], me: string, talk: { said: readonly Message[]; title: string } = { said: [], title: '' }, /** Newest first. */ log: readonly GateEvent[] = []): Waiting[] | null {
  if (!s.was) return null
  const i = issues.filter((x) => x.projectId === s.id), w = work.filter((x) => x.projectId === s.id), now = shortOf(valuesOf(i, w, me)), titles = new Map<string, string>([...i.map((x) => [`i|${x.guid}`, x.title] as [string, string]), ...w.map((x) => [`t|${x.created}`, x.title] as [string, string])])
  titles.set(`p|${s.id}`, talk.title)
  const said = s.words && wordsOf(s.id, i, w, talk.said), out = new Set(Object.entries(now).flatMap(([thing, h]) => (same(s.was![thing], h) ? [] : [thing])))
  for (const [thing, h] of Object.entries(said ?? {})) if (s.words![thing] !== h) out.add(thing)
  // Deleted here, and the company still has it. The last thing that was said of each: brought back, it is not deleted.
  const has = new Set([...(s.ids?.i ?? []).map((x) => `i|${x}`), ...(s.ids?.t ?? []).map((x) => `t|${x}`)]), alive = new Set([...issues.map((x) => `i|${x.guid}`), ...work.map((x) => `t|${x.created}`)]), heard = new Set<string>(), gone: Waiting[] = []
  for (const e of log) { if (!e.thing || e.projectId !== s.id || heard.has(e.thing)) continue; heard.add(e.thing); const thing = e.thing.replace('-', '|'); if (/_deleted$/.test(e.type) && has.has(thing) && !alive.has(thing)) gone.push({ thing, title: (e.label ?? '').replace(e.type === 'issue_deleted' ? /^#\d+ / : /^$/, ''), gone: true }) }
  return [...[...out].map((thing) => ({ thing, title: titles.get(thing) ?? '' })), ...gone]
}
/** One remembered with fewer fields is only compared in the ones that it has. */
const same = (was: string | undefined, now: string): boolean => { if (was === undefined) return false; const a = was.split('.'), b = now.split('.'); return a.every((h, k) => !h || h === b[k]) }
