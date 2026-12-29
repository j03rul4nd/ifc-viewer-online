// ─── The first steps ──────────────────────────────────────────────────────────
// Four things that somebody new does once, in this order. Nobody ticks them:
// each one is done when it really happened, and it is read from what is kept.

import type { Issue } from './issues/model'
import { previous, type Delivery, type Project } from './projects/model'
import { takenIn } from './round-send/copied'
import { personKey } from './round-send/person'

export type StepId = 'bring' | 'give' | 'tell' | 'next'
export interface FirstStep { id: StepId; done: boolean }
export interface FirstOf {
  /** The person's own: the example teaches nothing about what they did. */
  projects: readonly Project[]
  issues: readonly Issue[]
  /** Who has each task of Work. */
  tasks: ReadonlyArray<{ assignees: readonly string[] }>
  me: string
  /** How `tasks` calls this person. */
  meIn?: string
  /** Something was sent to somebody from an issue or a task: a job without a model has no version to say it of. */
  told?: boolean
}
/** With as many versions as this, nobody has to be told how it begins. */
const KNOWS = 5

const versions = (projects: readonly Project[]): Delivery[] => projects.flatMap((p) => p.deliveries)
/** The issues that another person has. */
export const withOthers = (o: Pick<FirstOf, 'projects' | 'issues' | 'me'>): Issue[] => { const own = new Set(o.projects.map((p) => p.id)), me = personKey(o.me); return o.issues.filter((i) => i.assignee.trim() && personKey(i.assignee) !== me && (!i.projectId || own.has(i.projectId))) }
export function firstSteps(o: FirstOf): FirstStep[] {
  const all = versions(o.projects), done: Record<StepId, boolean> = {
    bring: all.length > 0,
    give: withOthers(o).length > 0 || o.tasks.some((t) => t.assignees.some((a) => a !== o.meIn && personKey(a) !== personKey(o.me))),
    tell: !!o.told || all.some((d) => Object.keys(takenIn(d.id)).length > 0),
    next: o.projects.some((p) => p.deliveries.some((d) => !!previous(p, d.id))),
  }
  return (['bring', 'give', 'tell', 'next'] as const).map((id) => ({ id, done: done[id] }))
}
/** Whether Today has to say them: there is one left, and the person is new. */
export const showsFirst = (steps: readonly FirstStep[], projects: readonly Project[]): boolean => steps[0].done && steps.some((s) => !s.done) && versions(projects).length < KNOWS

const TOLD = 'ifc:workspace-told'
export const hasTold = (): boolean => { try { return !!localStorage.getItem(TOLD) } catch { return false } }
export const putTold = (): void => { try { localStorage.setItem(TOLD, '1') } catch { /* it is asked again */ } }

const KEY = 'ifc:workspace-first-steps'
export const isAway = (): boolean => { try { return localStorage.getItem(KEY) === 'away' } catch { return false } }
export const putAway = (): void => { try { localStorage.setItem(KEY, 'away') } catch { /* they come back next time */ } }
