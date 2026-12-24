// ─── The example: a whole project to try the round with ──────────────────────
// It goes the way every version goes: the file is opened, checked, kept in Files
// and compared by the same code (round/prepare). Only the house is made up
// (./house). One click takes it away with all that came from it.

import { children, remove as removeNodes } from '../cde/model'
import { localCdeStore } from '../cde/store'
import { loadFileScenes, saveFileScenes } from '../cde/file-scenes'
import { fromRule, newIssue, patchIssue } from '../issues/model'
import { changeIssues, returnNumbers } from '../issues/store'
import { forgetProjects } from '../projects/gate'
import { removeProject, type Delivery, type Project } from '../projects/model'
import { changeProjects, dropIssues, getFindings, loadProjects } from '../projects/store'
import { forgetVisits } from '../quick-access'
import { dropClashRuns } from '../round-clash/store'
import { openFile, prepareRound, type Step } from '../round/prepare'
import { dropRounds } from '../round/store'
import { dropProofs, dropSiteModels } from '../../evidence/store'
import { dropDecisions } from '../decide/log'
import type { WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { houseIfc, houseName } from './house'

/** In the person's language. The name says that it is an example: it is what lists, folders and searches show. */
export interface ExampleWords { name: string; material: string; unnamed: string; ruleTitle?: (rule: string) => string }

export const examplesIn = (list: readonly Project[]): Project[] => list.filter((p) => p.example)

/** Both versions, one after the other, and between them what a person would have done. Null = it could not be made or was stopped, and nothing is left. */
export async function addExample(w: ExampleWords, o: { signal?: AbortSignal; onStep?: (pct: number, step: Step) => void } = {}): Promise<{ projectId: string; deliveryId: string } | null> {
  const there = examplesIn(loadProjects())[0], last = there?.deliveries[there.deliveries.length - 1]
  if (there && there.deliveries.length > 1 && last) return { projectId: there.id, deliveryId: last.id }
  if (there) await removeExample()
  const file = (v: 1 | 2): File => new File([houseIfc(v)], houseName(v))
  const make = async (v: 1 | 2, to: Parameters<typeof prepareRound>[0]['to']): Promise<{ projectId: string; delivery: Delivery } | null> => {
    const opened = await openFile(file(v), o.signal)
    const r = await prepareRound({ opened, to, by: '', droppedAt: Date.now(), signal: o.signal, ruleTitle: w.ruleTitle, onStep: (s, pct) => o.onStep?.((v - 1) * 50 + pct / 2, s) })
    return r.ok ? { projectId: r.projectId, delivery: r.delivery } : null
  }
  try {
    const first = await make(1, { newProject: { name: w.name, discipline: 'A', check: { kind: 'profile', id: 'quality' }, example: true } })
    if (first && (await twoIssues(first.projectId, first.delivery, w))) {
      const second = await make(2, { projectId: first.projectId, stream: '' })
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

/** The projects of the example and everything made with them. False = the list could not be saved, and nothing changed. */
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
  const work = loadWork()
  if (work?.some((i) => about(i, projects, files))) saveWork(work.filter((i) => !about(i, projects, files)))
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
