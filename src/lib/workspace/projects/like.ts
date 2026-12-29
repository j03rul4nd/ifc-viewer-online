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
