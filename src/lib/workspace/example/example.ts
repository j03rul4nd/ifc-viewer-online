// ─── The example: a whole project to try the round with ──────────────────────
// The corner building comes with its work done (./corner/pack), and opens at once.
// Without the network, or without the site, it is the small house (./house): it goes
// the way every version goes, opened, checked, kept in Files and compared by the
// same code (round/prepare). One click takes it away with all that came from it.

import { children, remove as removeNodes } from '../cde/model'
import { localCdeStore } from '../cde/store'
import { loadFileScenes, saveFileScenes } from '../cde/file-scenes'
import { fromRule, newIssue, patchIssue } from '../issues/model'
import { changeIssues, returnNumbers } from '../issues/store'
import { forgetProjects } from '../projects/gate'
import { removeProject, type Delivery, type Project } from '../projects/model'
import { changeProjects, dropIssues, getFindings, loadProjects } from '../projects/store'
import { forgetVisits } from '../quick-access'
import { dropCovers } from '../../covers/store'
import { runRoundClash } from '../round-clash/run'
import { dropClashRuns } from '../round-clash/store'
import { openFile, prepareRound, type Step } from '../round/prepare'
import { dropRounds } from '../round/store'
import { isSiteOn } from '../../evidence/flag'
import { positionId } from '../../evidence/positions'
import { tellRows } from '../../evidence/rows'
import { dropProofs, dropSiteModels } from '../../evidence/store'
import { dropDecisions } from '../decide/log'
import { dropAgendas } from '../meeting/kept'
import { dropBuilds } from '../build/store'
import { changeRuleSets, loadRuleSets, projectsUsing } from '../rules/store'
import type { WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { RULES_ID } from './corner/asks'
import { AIR_NAME, airIfc, houseIfc, houseName } from './house'

/** In the person's language. The name says that it is an example: it is what lists, folders and searches show. */
export interface ExampleWords { name: string; material: string; unnamed: string; ruleTitle?: (rule: string) => string; /** For the building that comes made. */ locale?: string }

export const examplesIn = (list: readonly Project[]): Project[] => list.filter((p) => p.example)

/** The house, its air conditioning and the second version of the house, and between them what a person would have done. Null = it could not be made or was stopped, and nothing is left. */
export async function addExample(w: ExampleWords, o: { signal?: AbortSignal; onStep?: (pct: number, step: Step) => void } = {}): Promise<{ projectId: string; deliveryId: string; /** What comes behind, that nobody waits for. */ rest?: () => Promise<void> } | null> {
  const there = examplesIn(loadProjects())[0], last = there?.deliveries[there.deliveries.length - 1]
  if (there && there.deliveries.length > 1 && last) return { projectId: there.id, deliveryId: last.id }
  if (there) await removeExample()
  if (isSiteOn() && w.locale && typeof indexedDB !== 'undefined') {
    const made = await import('./corner/pack').then((m) => m.putCorner(w.locale!, { signal: o.signal })).catch(() => null)
    if (made) return made
    await removeExample(); if (o.signal?.aborted) return null
  }
  const make = async (file: File, to: Parameters<typeof prepareRound>[0]['to'], from: number, till: number): Promise<{ projectId: string; delivery: Delivery } | null> => {
    const opened = await openFile(file, o.signal)
    const r = await prepareRound({ opened, to, by: '', droppedAt: Date.now(), signal: o.signal, ruleTitle: w.ruleTitle, onStep: (s, pct) => o.onStep?.(from + ((till - from) * pct) / 100, s) })
    return r.ok ? { projectId: r.projectId, delivery: r.delivery } : null
  }
  // Without it the example is still an example: what fails and what became of it.
  const crossed = async (projectId: string, deliveryId: string): Promise<void> => { const project = loadProjects().find((p) => p.id === projectId); if (project && !o.signal?.aborted) await runRoundClash({ project, deliveryId, signal: o.signal }).catch(() => undefined) }
  try {
    const first = await make(new File([houseIfc(1)], houseName(1)), { newProject: { name: w.name, discipline: 'A', check: { kind: 'profile', id: 'quality' }, example: true } }, 0, 40)
    if (first && (await twoIssues(first.projectId, first.delivery, w))) {
      const air = await make(new File([airIfc()], AIR_NAME), { projectId: first.projectId, stream: 'M' }, 40, 55)
      // Four things of an installation say nothing of where they go: somebody looked, as in any job.
      if (air) await tellRows(air.projectId, '', 'person', [{ id: positionId('M'), kind: 'position', set: { stream: 'M', from: air.delivery.id, why: 'seen', dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] } }])
      if (air) await crossed(air.projectId, air.delivery.id)
      const second = air && await make(new File([houseIfc(2)], houseName(2)), { projectId: first.projectId, stream: '' }, 55, 95)
      if (second) await crossed(second.projectId, second.delivery.id)
      if (second && !o.signal?.aborted) return { projectId: second.projectId, deliveryId: second.delivery.id }
    }
  } catch { /* the same as if it could not be made */ }
  await removeExample()
  return null
}

/** One left open, which the second version fixes; and one marked as done, which it does not. */
async function twoIssues(projectId: string, d: Delivery, w: ExampleWords): Promise<boolean> {
  const p = loadProjects().find((x) => x.id === projectId), found = await getFindings(d.id)
  if (!p || !found) return false
  return changeIssues((l, next) => {
    const material = newIssue({ title: w.material, ...fromRule(p, d, 'RULE_MISSING_MATERIAL', found) }, next(), '')!, unnamed = newIssue({ title: w.unnamed, ...fromRule(p, d, 'RULE_EMPTY_NAME', found) }, next(), '')!
    return { issues: [...l, material, patchIssue(unnamed, { status: 'resolved' }, '')] }
  })
}

const about = (i: WorkItem, projects: ReadonlySet<string>, files: ReadonlySet<string>): boolean =>
  projects.has(i.projectId ?? '') || (i.links ?? []).some((l) => (l.type === 'project' ? projects.has(l.id) : l.type === 'file' && files.has(l.id)))

/** The people of the corner building. A person is never written by name in what they do here. */
const CAST = new Set(['Marta', 'Jonas', 'Leila'])
const cameWith = (i: WorkItem, projects: ReadonlySet<string>): boolean => projects.has(i.projectId ?? '') && CAST.has(i.author)

/** A task without what is not here any more. */
function alone(i: WorkItem, projects: ReadonlySet<string>, files: ReadonlySet<string>): WorkItem {
  const { projectId, ...rest } = i
  return { ...rest, ...(projectId && !projects.has(projectId) ? { projectId } : {}), links: (i.links ?? []).filter((l) => !(l.type === 'project' ? projects.has(l.id) : l.type === 'file' && files.has(l.id))) }
}

/** The projects of the example and what was made with them, but for the tasks that a person wrote. False = the list could not be saved, and nothing changed. */
export async function removeExample(): Promise<boolean> {
  const mine = examplesIn(loadProjects())
  if (!mine.length) return true
  const projects = new Set(mine.map((p) => p.id)), versions = mine.flatMap((p) => p.deliveries.map((d) => d.id))
  if (!changeProjects((l) => mine.reduce((x, p) => removeProject(x, p.id), l))) return false
  await Promise.all([dropIssues(versions), dropRounds(versions), dropClashRuns(versions), dropDecisions([...projects]), dropSiteModels(versions), ...[...projects].map((id) => dropProofs(id))])

  const numbers: number[] = []
  await changeIssues((l) => ({ issues: l.filter((i) => { const out = projects.has(i.projectId ?? ''); if (out) numbers.push(i.n); return !out }) }))
  // The first issue of a person is the number 1, and not the one after the example's.
  await returnNumbers(numbers)

  const files = await dropFiles(mine)
  await dropCovers({ projects: [...projects], files: [...files] })
  dropAgendas([...projects]); await dropBuilds(mine.flatMap((p) => p.deliveries.map((d) => d.sha256)))
  if (loadRuleSets().some((s) => s.id === RULES_ID) && !projectsUsing(RULES_ID, loadProjects()).length) changeRuleSets((l) => l.filter((s) => s.id !== RULES_ID))
  const all = loadWork(), work = all?.filter((i) => !cameWith(i, projects))
  // The ones about it that a person wrote stay, without it.
  if (work && (work.length < all!.length || work.some((i) => about(i, projects, files)))) saveWork(work.map((i) => (about(i, projects, files) ? alone(i, projects, files) : i)))
  const scenes = loadFileScenes(), kept = scenes.filter((s) => !s.fileIds.length || !s.fileIds.every((id) => files.has(id)))
  if (kept.length !== scenes.length) saveFileScenes(kept)
  forgetProjects(projects)
  forgetVisits([...[...projects].map((id) => `project:${id}`), ...[...files].map((id) => `file:${id}`)])
  try {
    const seen: unknown = JSON.parse(localStorage.getItem('ifc:workspace-rounds-seen') ?? '[]')
    if (Array.isArray(seen) && seen.some((x) => versions.includes(x))) localStorage.setItem('ifc:workspace-rounds-seen', JSON.stringify(seen.filter((x) => !versions.includes(x))))
  } catch { /* it is only what was put away */ }
  // A screen that is open has its files read.
  if (typeof dispatchEvent === 'function') dispatchEvent(new Event('ifc:workspace-files'))
  return true
}

/** The files of its versions and the folder made for them, unless something else was put in it. Gives the ids that are gone. */
async function dropFiles(mine: readonly Project[]): Promise<Set<string>> {
  const ids = mine.flatMap((p) => p.deliveries.flatMap((d) => d.fileId ?? [])), s = await localCdeStore.load().catch(() => null)
  if (s) {
    const folders = new Set(ids.flatMap((id) => s.nodes[id]?.parent ?? []))
    let [next] = removeNodes(s, ids)
    for (const f of folders) if (!children(next, f).length) [next] = removeNodes(next, [f])
    await localCdeStore.save(next, s)
  }
  await localCdeStore.deleteBlobs(ids)
  return new Set(ids)
}
