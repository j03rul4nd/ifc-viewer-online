// A new project that starts like another one: what that one has decided, and its
// tasks with their days counted from the start. Not its models, papers, issues,
// hours or decisions, nor what was written inside a task: those are of one job.

import type { PriceList } from '../round/cost-types'
import { createWork, localDay, type NewWork, type WorkItem } from '../work/model'
import type { FollowUp, Project } from './model'

export interface LikeTask {
  /** Number of the task it comes from. */
  n: number
  title: string
  labels: string[]
  checklist: string[]
  assignees: string[]
  high: boolean
  /** Days from the start of that project to its day; null when it had none, or one before the start. */
  after: number | null
}
export interface Brings { discipline: string; check: Project['check']; minScore: number | null; follow: FollowUp | null; prices: PriceList | null; tasks: LikeTask[] }

/** The ones another can start like, the last used first. The example is not a job of anybody. */
export const canBeLike = (list: readonly Project[]): Project[] => list.filter((p) => !p.example).sort((a, b) => b.updated.localeCompare(a.updated))

const noon = (day: string): Date => new Date(`${day}T12:00:00`)
const weekend = (d: Date): boolean => d.getDay() % 6 === 0

export function bringsOf(p: Project, items: readonly WorkItem[]): Brings {
  const start = noon(localDay(new Date(p.created))).getTime(), seen = new Set<string>()
  const tasks = items.filter((i) => i.projectId === p.id && i.kind === 'task' && !i.ask).sort((a, b) => a.n - b.n).flatMap((i): LikeTask[] => {
    // One that comes back every week is one job, not twenty.
    const key = i.title.trim().toLowerCase()
    if (!key || seen.has(key)) return []
    seen.add(key)
    const after = i.due ? Math.round((noon(i.due).getTime() - start) / 864e5) : null
    return [{ n: i.n, title: i.title, labels: i.labels, checklist: i.checklist.map((c) => c.text), assignees: i.assignees, high: i.priority === 'high', after: after !== null && after >= 0 ? after : null }]
  })
  return { discipline: p.discipline, check: p.check, minScore: p.minScore, follow: p.onDelivery ?? null, prices: p.prices ?? null, tasks }
}

/** Its day in a project that starts today. One that falls on a weekend goes to the Monday after. */
export function dayFrom(today: string, after: number | null): string | undefined {
  if (after === null) return undefined
  const d = noon(today)
  d.setDate(d.getDate() + after)
  while (after > 0 && weekend(d)) d.setDate(d.getDate() + 1)
  return localDay(d)
}

export const newTasks = (tasks: readonly LikeTask[], projectId: string, author: string, today: string): NewWork[] => tasks.map((t) => {
  const due = dayFrom(today, t.after)
  return { title: t.title, author, projectId, labels: t.labels, assignees: t.assignees, priority: t.high ? 'high' : 'normal', checklist: t.checklist.map((text) => ({ text, done: false })), ...(due ? { due } : {}) }
})
/** All of them, one after another. */
export const addAll = (items: WorkItem[], list: readonly NewWork[]): WorkItem[] => list.reduce((l, w) => createWork(l, w)[0], items)

// ── The same, in a project that already exists ───────────────────────────────

export type Setting = 'check' | 'minScore' | 'onDelivery' | 'prices'
export const SETTINGS: readonly Setting[] = ['check', 'minScore', 'onDelivery', 'prices']
export type Kept = Pick<Project, Setting>
export const settingsOf = (p: Project): Kept => ({ check: p.check, minScore: p.minScore, onDelivery: p.onDelivery, prices: p.prices })

const none = (v: unknown): boolean => v === null || v === undefined
/** The order in which something was written does not make it another. */
const flat = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)) ?? ''
const same = (k: Setting, a: Kept[Setting], b: Kept[Setting]): boolean => (none(a) && none(b)) || (!none(a) && !none(b) && (k === 'prices' ? flat({ ...(a as PriceList), updated: '' }) === flat({ ...(b as PriceList), updated: '' }) : flat(a) === flat(b)))

/** What would be another here; `takes`: the other one has none, so it would only take away the one of here. */
export const changesFrom = (from: Kept, to: Kept): Array<{ what: Setting; takes: boolean }> => SETTINGS.filter((k) => !same(k, from[k], to[k])).map((what) => ({ what, takes: none(from[what]) }))

/** Only those, and nothing else of the project. */
export function putSettings(list: readonly Project[], id: string, from: Kept, what: readonly Setting[], now = new Date().toISOString()): Project[] {
  return list.map((p) => {
    if (p.id !== id || !what.length) return p
    const next = { ...p, updated: now }
    if (what.includes('check')) next.check = from.check
    if (what.includes('minScore')) next.minScore = from.minScore
    // Absent and not empty: it is written as the ones that never had it.
    for (const k of ['onDelivery', 'prices'] as const) if (what.includes(k)) { if (none(from[k])) delete next[k]; else Object.assign(next, { [k]: from[k] }) }
    return next
  })
}
/** What can still be put back: not what somebody changed again since. */
export const stillPut = (now: Kept, put: Kept, what: readonly Setting[]): Setting[] => what.filter((k) => same(k, now[k], put[k]))
