// The search that nobody has to ask for: when a version has arrived, clashes
// are looked for in the background, with its progress and its "Stop" on screen.
// Without it a person who followed the main button sent a round where nobody
// had looked. Not when it could choke the computer: then it is still a button.

import { isOption } from '../../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../../lib/workspace/projects/model'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { getRound } from '../../../../../lib/workspace/round/store'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { changeRow, doing, DUE_ROW } from '../doing'
import type { Line } from '../session'
import { expectLook } from '../viewer/first-look'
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

export interface Due { [projectId: string]: { d: string; again?: true } }
export function readDue(v: unknown): Due {
  return Object.fromEntries(Object.entries(v && typeof v === 'object' ? (v as Record<string, { d?: unknown; again?: unknown }>) : {}).flatMap(([k, x]) => (typeof x?.d === 'string' ? [[k, { d: x.d, ...(x.again ? { again: true as const } : {}) }]] : [])))
}
interface Row { id: string; due: Due }
const change = (f: (d: Due) => Due): Promise<void> => changeRow<Row>(DUE_ROW, (was) => { const due = f(readDue(was?.due)); return Object.keys(due).length ? { id: DUE_ROW, due } : null })
const settled = (id: string): boolean => { const j = clashes.job(id); return !j || j.state === 'failed' }
const over = (id: string): Promise<void> => new Promise((done) => { const off = clashes.subscribe(() => { if (settled(id)) { off(); done() } }); if (settled(id)) { off(); done() } })

/** Looks, and forgets it when it ends: found, failed or stopped by the person. */
async function look(project: Project, deliveryId: string, again: boolean): Promise<void> {
  await change((d) => ({ ...d, [project.id]: { d: deliveryId, ...(again ? { again: true as const } : {}) } }))
  clashes.start(project, deliveryId)
  await over(deliveryId)
  await change((d) => { const { [project.id]: mine, ...rest } = d; return mine && mine.d !== deliveryId ? d : rest })
}
// One tab at a time does this: another one that opens does not start the same again.
const mine = (wait: boolean, f: () => Promise<unknown>): Promise<unknown> => (navigator.locks ? navigator.locks.request('ifc-workspace-clash-alone', { ifAvailable: !wait }, (l) => (l ? f() : undefined)) : f())
const memory = (): number | undefined => (navigator as { deviceMemory?: number }).deviceMemory

export const searchArrived = (arrived: ReadonlyArray<NonNullable<Line['result']>>): void => {
  expectLook()
  for (const x of toSearch(arrived, loadProjects(), memory())) void mine(true, async () => { if (!(await wrongUnits(x.project, x.deliveryId))) await look(x.project, x.deliveryId, false) })
}
/** Of any of them: a building a thousand times smaller is all in one point, and everything in it crosses. With the site on, the search looks at which one it is, says so and goes on with the others; and the version that mends it, which also changes its size, is looked at. */
async function wrongUnits(project: Project, deliveryId: string): Promise<boolean> {
  if (isSiteOn()) return false
  for (const d of sidesOf(project, deliveryId)) if ((await getRound(d.id))?.model.scale) return true
  return false
}

/**
 * Somebody put a model in its place, or took that back: what was found is of before,
 * and it is looked for again as when a version arrives. A moment later, because two
 * of them are often placed one after the other. Where nobody had looked, nobody does.
 */
const placing = new Map<string, ReturnType<typeof setTimeout>>()
export function searchPlaced(projectId: string, deliveryId: string, wait = 3000): void {
  clearTimeout(placing.get(projectId))
  // Written down at once: a page that is loaded again before the moment is over goes on with it.
  const forget = (): Promise<void> => change((d) => { const { [projectId]: its, ...rest } = d; return its && its.d === deliveryId ? rest : d })
  const here = loadProjects().find((p) => p.id === projectId)
  if (here && toSearch([{ projectId, deliveryId, kept: true }], [here], memory()).length) void import('../../../../../lib/workspace/decide/open').then(async ({ runOf }) => { if (placing.has(projectId) && (await runOf(here, deliveryId))?.elsewhere) await change((d) => ({ ...d, [projectId]: { d: deliveryId } })) }).catch(() => undefined)
  placing.set(projectId, setTimeout(() => {
    placing.delete(projectId)
    const project = loadProjects().find((p) => p.id === projectId); if (!project || !toSearch([{ projectId, deliveryId, kept: true }], [project], memory()).length) return
    const busy = sidesOf(project, deliveryId).map((d) => d.id).filter((id) => { const j = clashes.job(id); return !!j && j.state !== 'failed' })
    void import('../../../../../lib/workspace/decide/open').then(async ({ runOf }) => {
      if (!(await runOf(project, deliveryId))?.elsewhere) {
        // The first one may be going on, begun before the model was put there: what it finds is looked at when it ends.
        if (!busy.length) return forget()
        await Promise.all(busy.map(over))
        if (!(await runOf(project, deliveryId))?.elsewhere) return forget()
      } else busy.forEach((id) => clashes.stop(id))
      searchArrived([{ projectId, deliveryId, kept: true }])
    }).catch(() => undefined)
  }, wait))
}

/** What is still worth looking for: tried once, and still of the current version. */
export const toResume = (due: Due, projects: readonly Project[], mem?: number): Array<{ project: Project; deliveryId: string }> =>
  toSearch(Object.entries(due).flatMap(([projectId, x]) => (x.again ? [] : [{ projectId, deliveryId: x.d }] as Array<NonNullable<Line['result']>>)), projects, mem)

export async function resumeSearch(): Promise<void> {
  const due = readDue((await doing<Row>('readonly', (os) => os.get(DUE_ROW)))?.due)
  if (!Object.keys(due).length) return
  void mine(false, async () => {
    const list = toResume(due, loadProjects(), memory())
    await change((d) => Object.fromEntries(Object.entries(d).filter(([p]) => list.some((x) => x.project.id === p))))
    await Promise.all(list.map((x) => look(x.project, x.deliveryId, true)))
  })
}
