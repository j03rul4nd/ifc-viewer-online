// ─── All the models of a project, in the viewer ──────────────────────────────
// `/?together=<project>`: the last version of each discipline, from the files
// kept in this browser, each one where it goes, with the look it was saved
// with. `&only=` has the disciplines that were chosen, when all are too much.

import type { FederationManifestV1, ManifestView } from '../federation-manifest'
import { signOf } from '../evidence/positions'
import { placesOf, valueOf, type Row } from '../evidence/rows'
import { seatsNow } from '../evidence/seats'
import type { Look } from '../evidence/together'
import { localCdeStore } from './cde/store'
import { newest } from './projects/lines'
import { streamOf, type Delivery, type Project } from './projects/model'
import { keptFile, loadProjects } from './projects/store'

export { togetherIn } from './together-url'

/** The last look that was saved, and by whom of them it is still good. */
export function lookOf(rows: readonly Row[]): Look | null {
  const l = rows.flatMap((r) => { const v = r.kind === 'look' ? (valueOf(r as unknown as Row<'look'>) as Look | null) : null; return v?.manifest?.models && v.of ? [{ v, at: r.said.reduce((m, s) => (s.at > m ? s.at : m), '') }] : [] })
  return l.sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.v ?? null
}
const own = (projectId: string): string => `pj:${projectId}:`, viewId = (projectId: string, id: string): string => (own(projectId) + id).slice(0, 64)
/** What the viewer is told: today's files, and what was said of each discipline. */
export function togetherOf(project: Pick<Project, 'id' | 'name'>, versions: readonly Delivery[], look: Look | null, moves: ReadonlyMap<string, import('../evidence/fit').Placing>, now = new Date().toISOString()): FederationManifestV1 {
  const refOf = new Map(versions.map((d, i) => [streamOf(d), `m${i + 1}`])), was = new Map(Object.entries(look?.of ?? {}).map(([ref, s]) => [s, look!.manifest.models.find((m) => m.refId === ref)]))
  const map = <V>(r: Record<string, V>): Record<string, V> => Object.fromEntries(Object.entries(r).flatMap(([ref, v]) => { const n = refOf.get(look!.of[ref]); return n ? [[n, v]] : [] }))
  const views = (look?.manifest.presentation.views ?? []).map((v): ManifestView => ({ ...v, id: viewId(project.id, v.id), visible: map(v.visible), opacity: map(v.opacity) }))
  return {
    kind: 'ifcv.federation', version: 1, id: project.id, name: project.name, createdAt: now, updatedAt: now, app: { build: '' },
    models: versions.map((d) => { const m = was.get(streamOf(d)), p = moves.get(streamOf(d)); return { refId: refOf.get(streamOf(d))!, fileName: d.fileName, size: d.size, visible: m?.visible ?? true, parked: false, opacity: m?.opacity ?? 1, ...(m?.discipline ? { discipline: m.discipline } : {}), ...(signOf(p) ? { placing: p } : {}) } }),
    presentation: { colorByDiscipline: look?.manifest.presentation.colorByDiscipline ?? false, views, ...(look?.manifest.presentation.activeViewId ? { activeViewId: viewId(project.id, look.manifest.presentation.activeViewId) } : {}) },
  }
}

export async function openTogether(projectId: string, only: readonly string[] | null): Promise<'ok' | 'none'> {
  const project = loadProjects().find((p) => p.id === projectId), all = project ? newest(project) : [], versions = all.filter((d) => !only || only.includes(streamOf(d)))
  if (!project || !versions.length) return 'none'
  const [{ rows }, { moves }] = [await placesOf(projectId), await seatsNow(project, all)], look = lookOf(rows)
  const files: File[] = [], there = new Map<string, number>()
  for (const d of versions) { const k = await keptFile(d.fileId), b = k ? await localCdeStore.getBlob(k.id) : null; if (b) { files.push(new File([b], d.fileName)); there.set(d.id, b.size) } }
  if (!files.length) return 'none'
  // The one that measured goes first: the viewer draws the others around it.
  const m = togetherOf(project, versions.map((d) => ({ ...d, size: there.get(d.id) ?? d.size })), look, moves)
  const [{ restoreAndReport }, { useFederationStore }] = await Promise.all([import('../federation-restore'), import('../../stores/federationStore')])
  // The list of views is of the viewer, and the ones of this project come in each time: the ones of the last time go out.
  useFederationStore.setState((s) => ({ views: s.views.filter((v) => !v.id.startsWith(own(projectId))) }))
  await restoreAndReport(m, files, 'library')
  return 'ok'
}
