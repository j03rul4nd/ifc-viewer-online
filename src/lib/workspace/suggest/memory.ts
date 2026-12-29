// What a person decided about what is recommended: nothing at all, nothing from
// before a day, or not this one this time. The counting itself is not kept: it
// is made each time from the work that is here.

import { addDays, type Entry } from '../work/work-all'
import { gist, type Again } from './history'

const KEY = 'ifc:workspace-suggest'
export const SUGGEST_EVENT = 'ifc:workspace-suggest'
export interface Memory { off?: boolean; /** Only what was written after. */ since?: string; /** Until which day each one was left. */ left?: Record<string, string> }
export function memory(): Memory { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Memory; return v && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} } }
export function setMemory(m: Memory): void { try { if (m.off || m.since || Object.keys(m.left ?? {}).length) localStorage.setItem(KEY, JSON.stringify(m)); else localStorage.removeItem(KEY) } catch { /* private mode */ } if (typeof dispatchEvent === 'function') dispatchEvent(new Event(SUGGEST_EVENT)) }

/** What may be counted. */
export function counted(l: readonly Entry[], m = memory()): readonly Entry[] { return m.off ? [] : m.since ? l.filter((e) => e.created > m.since!) : l }
/** It begins again from now: what was done before is not counted any more. The work stays as it is. */
export const forget = (now = new Date()): void => setMemory({ ...memory(), since: now.toISOString() })

const keyOf = (x: Pick<Again, 'title' | 'projectId'>): string => `${x.projectId}|${gist(x.title)}`
export const left = (x: Pick<Again, 'title' | 'projectId'>, today: string, m = memory()): boolean => (m.left?.[keyOf(x)] ?? '') > today
export function leave(x: Pick<Again, 'title' | 'projectId' | 'every'>, today: string): void {
  const m = memory(), rest = Object.fromEntries(Object.entries(m.left ?? {}).filter(([, d]) => d > today))
  setMemory({ ...m, left: { ...rest, [keyOf(x)]: addDays(today, x.every === 'day' ? 1 : x.every === 'week' ? 5 : 24) } })
}
