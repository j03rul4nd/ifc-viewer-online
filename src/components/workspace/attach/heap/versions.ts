// The models of a heap: they go in by the queue of versions, as one that is
// dropped alone, and they can be taken out again.

import { changeIssues, returnNumbers } from '../../../../lib/workspace/issues/store'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { children } from '../../../../lib/workspace/cde/model'
import { versionDeleted } from '../../../../lib/workspace/projects/gate'
import { latestIn, removeDelivery, streamOf } from '../../../../lib/workspace/projects/model'
import { changeProjects, dropIssues, loadProjects } from '../../../../lib/workspace/projects/store'
import { isWorkedOn } from '../../../../lib/workspace/heap/used'
import type { Row } from '../../../../lib/workspace/heap/work'
import { session, type Line } from '../../sections/round/session'

/** Each model to the queue, and which line is of which. A file that is a model and is not called so gets its name. */
export async function takeVersions(projectId: string, rows: readonly Row[], signal?: AbortSignal): Promise<Array<{ row: Row; line: number | null }>> {
  const got: Array<{ row: Row; f: File | null }> = []
  for (const row of rows) {
    const f = signal?.aborted ? null : await row.thing!.open(signal).catch(() => null), name = /\.ifc$/i.test(row.name) ? row.name : `${row.name}.ifc`
    got.push({ row, f: f && f.name !== name ? new File([f], name) : f })
  }
  if (signal?.aborted) return got.map(({ row }) => ({ row, line: null }))
  // In the order the queue puts them: two of one name keep the order they came in.
  const go = got.filter((x) => x.f).sort((a, b) => a.f!.name.localeCompare(b.f!.name, undefined, { numeric: true })), had = new Set(session.get().map((l) => l.id))
  if (go.length) session.take(go.map((x) => x.f!), { into: projectId })
  const mine = session.get().filter((l: Line) => !had.has(l.id))
  return [...go.map(({ row }, i) => ({ row, line: mine[i]?.id ?? null })), ...got.filter((x) => !x.f).map(({ row }) => ({ row, line: null }))]
}

/** Whether the project has its folder in Files: if a version made it, it goes with the last one of them. */
export async function hasFolder(projectId: string): Promise<boolean> {
  const p = loadProjects().find((x) => x.id === projectId), s = p && await localCdeStore.load()
  return !!s && children(s, null).some((n) => n.kind === 'folder' && n.name === p.name.replace(/[\\/]/g, '-'))
}

/** As if it had never come: the version, its file in Files, what was worked out of it and the issues that it opened. `used`: it stays, because somebody has worked on it or another one came after it. */
export async function takeOut(v: { projectId: string; deliveryId: string; issues?: string[] }, hadFolder: boolean): Promise<'ok' | 'used' | 'failed'> {
  const p = loadProjects().find((x) => x.id === v.projectId), d = p?.deliveries.find((x) => x.id === v.deliveryId); if (!p || !d) return 'ok'
  const own = v.issues ?? [], [{ following }, { dropRounds }, { dropClashRuns, loadClashRun }, { unkeep }, { versionGone }] = await Promise.all([import('../../../../lib/workspace/round/stale'), import('../../../../lib/workspace/round/store'), import('../../../../lib/workspace/round-clash/store'), import('../../../../lib/workspace/round/prepare'), import('../../sections/round/again')])
  if (following(p, d.id).length || (await isWorkedOn(p.id, d.id, own).catch(() => true))) return 'used'
  const runs = await Promise.all(p.deliveries.map((x) => loadClashRun(x.id))), crossed = runs.some((r) => r?.sides.some((s) => s.deliveryId === d.id))
  if (!changeProjects((l) => removeDelivery(l, p.id, d.id))) return 'failed'
  // It is written in the history only when it leaves a hole in it.
  if (latestIn(p, streamOf(d))?.id !== d.id) versionDeleted(p, d)
  if (own.length) { const ns: number[] = []; await changeIssues((l) => ({ issues: l.filter((i) => { if (own.includes(i.guid)) ns.push(i.n); return !own.includes(i.guid) }) })); await returnNumbers(ns) }
  await Promise.all([dropIssues([d.id]), dropRounds([d.id]), dropClashRuns([d.id])])
  await versionGone(p, d, crossed); await unkeep(d.fileId, hadFolder)
  return 'ok'
}
