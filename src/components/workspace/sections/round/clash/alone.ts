// The search that nobody has to ask for: when a version has arrived, clashes
// are looked for in the background, with its progress and its "Stop" on screen.
// Without it a person who followed the main button sent a round where nobody
// had looked. Not when it could choke the computer: then it is still a button.

import { isOption } from '../../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../../lib/workspace/projects/model'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import { getRound } from '../../../../../lib/workspace/round/store'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import type { Line } from '../session'
import { clashes } from './session'

/** All the models of a search together. The Buildwise campus, four disciplines, is 37 MB: 21 s. */
export const MOST = 150 * 1024 * 1024
/** GB, as the browser says it (never more than 8). */
const LEAST_MEMORY = 4

/** A few models, on a computer that can. */
export function fits(project: Project, deliveryId: string, memory?: number): boolean {
  const sides = sidesOf(project, deliveryId)
  return sides.length > 0 && sides.every((d) => !!d.fileId) && (memory === undefined || memory >= LEAST_MEMORY) && sides.reduce((n, d) => n + d.size, 0) <= MOST
}

/** Of what has just arrived, the last version of each project: one search looks at all its disciplines. */
export function toSearch(arrived: ReadonlyArray<NonNullable<Line['result']>>, projects: readonly Project[], memory?: number): Array<{ project: Project; deliveryId: string }> {
  return [...new Map(arrived.map((x) => [x.projectId, x.deliveryId]))].flatMap(([projectId, deliveryId]) => {
    const project = projects.find((p) => p.id === projectId), d = project?.deliveries.find((x) => x.id === deliveryId)
    // An option is looked at when somebody compares it; the example brings its own.
    return project && d && !project.archived && !project.example && !isOption(streamOf(d)) && fits(project, deliveryId, memory) ? [{ project, deliveryId }] : []
  })
}

// ── A page closed half way ────────────────────────────────────────────────
// What was being looked for is written down, and goes on when the app is opened
// again. Once only: a search that closes the tab must not close it every time.

const DUE = 'ifc:workspace-clash-due:v1'
export interface Due { [projectId: string]: { d: string; again?: true } }
export function readDue(raw: string | null): Due {
  try {
    const o = JSON.parse(raw ?? '{}') as Record<string, { d?: unknown; again?: unknown }>
    return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).flatMap(([k, v]) => (typeof v?.d === 'string' ? [[k, { d: v.d, ...(v.again ? { again: true as const } : {}) }]] : [])))
  } catch { return {} }
}
const change = (f: (d: Due) => Due): void => { try { const d = f(readDue(localStorage.getItem(DUE))); if (Object.keys(d).length) localStorage.setItem(DUE, JSON.stringify(d)); else localStorage.removeItem(DUE) } catch { /* it is looked for now all the same */ } }
const settled = (id: string): boolean => { const j = clashes.job(id); return !j || j.state === 'failed' }
const over = (id: string): Promise<void> => new Promise((done) => { const off = clashes.subscribe(() => { if (settled(id)) { off(); done() } }); if (settled(id)) { off(); done() } })

/** Looks, and forgets it when it ends: found, failed or stopped by the person. */
async function look(project: Project, deliveryId: string, again: boolean): Promise<void> {
  change((d) => ({ ...d, [project.id]: { d: deliveryId, ...(again ? { again: true as const } : {}) } }))
  clashes.start(project, deliveryId)
  await over(deliveryId)
  change((d) => { const { [project.id]: mine, ...rest } = d; return mine && mine.d !== deliveryId ? d : rest })
}
// One tab at a time does this: another one that opens does not start the same again.
const mine = (wait: boolean, f: () => Promise<unknown>): Promise<unknown> => (navigator.locks ? navigator.locks.request('ifc-workspace-clash-alone', { ifAvailable: !wait }, (l) => (l ? f() : undefined)) : f())
const memory = (): number | undefined => (navigator as { deviceMemory?: number }).deviceMemory

export const searchArrived = (arrived: ReadonlyArray<NonNullable<Line['result']>>): void => {
  for (const x of toSearch(arrived, loadProjects(), memory())) void mine(true, async () => { if (!(await wrongUnits(x.project, x.deliveryId))) await look(x.project, x.deliveryId, false) })
}
/** Of any of them: a building a thousand times smaller is all in one point, and everything in it crosses. */
async function wrongUnits(project: Project, deliveryId: string): Promise<boolean> {
  for (const d of sidesOf(project, deliveryId)) if ((await getRound(d.id))?.model.scale) return true
  return false
}

/** What is still worth looking for: tried once, and still of the current version. */
export const toResume = (due: Due, projects: readonly Project[], mem?: number): Array<{ project: Project; deliveryId: string }> =>
  toSearch(Object.entries(due).flatMap(([projectId, x]) => (x.again ? [] : [{ projectId, deliveryId: x.d }] as Array<NonNullable<Line['result']>>)), projects, mem)

export function resumeSearch(): void {
  let raw: string | null = null
  try { raw = localStorage.getItem(DUE) } catch { /* nothing was written */ }
  if (!raw) return
  void mine(false, async () => {
    const due = readDue(raw), list = toResume(due, loadProjects(), memory())
    change((d) => Object.fromEntries(Object.entries(d).filter(([p]) => list.some((x) => x.project.id === p))))
    await Promise.all(list.map((x) => look(x.project, x.deliveryId, true)))
  })
}
