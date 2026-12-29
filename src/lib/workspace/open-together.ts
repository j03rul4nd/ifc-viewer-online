// ─── All the models of a project, in the viewer ──────────────────────────────
// `/?together=<project>`: the last version of each discipline, from the files
// kept in this browser, each one where it goes, with the look it was saved
// with. `&only=` has the disciplines that were chosen, when all are too much;
// `&set=` is a set that somebody saved: its versions, each where it was then.

import type { FederationView } from '../federation'
import type { FederationManifestV1, ManifestView } from '../federation-manifest'
import { signOf } from '../evidence/positions'
import { placesOf, valueOf, type Row } from '../evidence/rows'
import { seatsNow } from '../evidence/seats'
import { movesOf, readSets } from '../evidence/sets'
import type { Look } from '../evidence/together'
import { localCdeStore } from './cde/store'
import { newest } from './projects/lines'
import { streamOf, type Delivery, type Project } from './projects/model'
import { keptFile, loadProjects } from './projects/store'

export { togetherIn } from './together-url'

/** The last look that was saved, and by whom of them it is still good. */
export const lookOf = (rows: readonly Row[]): Look | null => lookRow(rows)?.v ?? null
/** With the name of its row, to say more of it. */
export function lookRow(rows: readonly Row[]): { id: string; v: Look } | null {
  const l = rows.flatMap((r) => { const v = r.kind === 'look' ? (valueOf(r as unknown as Row<'look'>) as Look | null) : null; return v?.manifest?.models && v.of ? [{ id: r.id, v, at: r.said.reduce((m, s) => (s.at > m ? s.at : m), '') }] : [] })
  return l.sort((a, b) => (a.at < b.at ? 1 : -1))[0] ?? null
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

/** The very same view, for whoever looks at it: the figures of a camera to the millimetre. */
const seenAs = (v: FederationView): string => { const r = (l: Record<string, unknown>): unknown => Object.entries(l).sort(([a], [b]) => (a < b ? -1 : 1)), n = (l: readonly number[]): number[] => l.map((x) => Math.round(x * 1000) / 1000 + 0); return JSON.stringify([v.name, r(v.visible), r(Object.fromEntries(Object.entries(v.opacity).filter(([, o]) => o !== 1))), v.colorByDiscipline, v.camera && [n(v.camera.position), n(v.camera.target), v.camera.projection], v.sections?.map((s) => [n(s.point), n(s.normal)])]) }
/** A project saved from the viewer took its views along, and they are still in the viewer too: the same one does not come in twice. The one to open with always does. */
export function withoutTwins(m: FederationManifestV1, there: readonly FederationView[], views: readonly FederationView[]): FederationManifestV1 {
  const have = new Set(there.map(seenAs)), twin = new Set(views.filter((v) => v.id !== m.presentation.activeViewId && have.has(seenAs(v))).map((v) => v.id))
  return twin.size ? { ...m, presentation: { ...m.presentation, views: m.presentation.views.filter((v) => !twin.has(v.id)) } } : m
}

/** The page of the project it was opened from. */
export function homeOf(projectId: string): { name: string; href: string } | null {
  const p = loadProjects().find((x) => x.id === projectId)
  return p ? { name: p.name, href: `${import.meta.env.BASE_URL ?? '/'}workspace/projects/${encodeURIComponent(p.id)}` } : null
}

/** 'said': something was not here, and it is told already. */
export async function openTogether(projectId: string, only: readonly string[] | null, setId?: string): Promise<'ok' | 'none' | 'said'> {
  const project = loadProjects().find((p) => p.id === projectId); if (!project) return 'none'
  const { rows } = await placesOf(projectId), set = setId === undefined ? null : readSets(rows).find((s) => s.id === setId)
  if (set === undefined) { await say((g, lang) => g.noSetText(lang)); return 'said' }
  // `@<delivery>` in `only`: these very versions, not the last ones. One that is not in the project any more is never changed for another.
  const exact = !set && only?.some((x) => x.startsWith('@')) ? only.map((x) => project.deliveries.find((d) => `@${d.id}` === x)) : null
  if (exact?.some((d) => !d)) return 'none'
  // In a set, each one is of the discipline that it had when it was saved.
  const all = newest(project), asked = (set ? set.sides.flatMap(({ stream, delivery }) => { const d = project.deliveries.find((x) => x.id === delivery); return delivery === null ? [] : [{ stream, d: d ? { ...d, stream } : null }] }) : ((exact as Delivery[] | null) ?? all).map((d) => ({ stream: streamOf(d), d }))).filter((x) => !only || exact || only.includes(x.stream))
  if (!asked.length) return 'none'
  const moves = set ? movesOf(set) : (await seatsNow(project, (exact as Delivery[] | null) ?? all)).moves, look = lookOf(rows), files: File[] = [], versions: Delivery[] = [], lost: typeof asked = []
  for (const x of asked) { const k = x.d && (await keptFile(x.d.fileId)), b = k ? await localCdeStore.getBlob(k.id) : null; if (x.d && b) { files.push(new File([b], x.d.fileName, { lastModified: Date.parse(x.d.at) || 0 })); versions.push({ ...x.d, size: b.size }) } else lost.push(x) }
  if (!files.length && !set) return 'none'
  if (lost.length) await say((g, lang) => g.lostText(lang, project, lost))
  if (!files.length) return 'said'
  // The one that measured goes first: the viewer draws the others around it.
  const m = togetherOf(set ? { id: project.id, name: `${project.name} · ${set.name}` } : project, versions, look, moves)
  const [{ restoreAndReport }, { useFederationStore }, { viewsFromManifest }] = await Promise.all([import('../federation-restore'), import('../../stores/federationStore'), import('../federation-session')])
  // The list of views is of the viewer, and the ones of this project come in each time: the ones of the last time go out.
  useFederationStore.setState((s) => ({ views: s.views.filter((v) => !v.id.startsWith(own(projectId))) }))
  // They come to see the models, that were checked already. Only for now: how they like the viewer stays as it was.
  void import('../../stores/uiStore').then(({ useUIStore }) => useUIStore.setState({ validationPanelOpen: false }))
  // With what the project asks for, or the same file has two scores. Before the files, and only for this visit.
  const [{ useValidationStore }, { rulesOf }] = await Promise.all([import('../../stores/validationStore'), import('./projects/check')])
  useValidationStore.getState().setActiveProfile(project.check.kind === 'profile' ? project.check.id : null, false); useValidationStore.setState({ rules: rulesOf(project.check) })
  await restoreAndReport(withoutTwins(m, useFederationStore.getState().views, viewsFromManifest(m)), files, 'library')
  return lost.length ? 'said' : 'ok'
}
type Gone = typeof import('../../components/workspace/sections/site/gone')
/** What is not here, in the words of the site: they only come in when there is something to say. */
async function say(text: (g: Gone, lang: string) => string): Promise<void> {
  const [g, { toast }, { default: i18n }] = await Promise.all([import('../../components/workspace/sections/site/gone'), import('../../stores/toastStore'), import('../../i18n/config')])
  // It stays until it is closed: under it the viewer says that all is loaded, and that is only all that is here.
  toast(text(g, i18n.language || 'en'), 'warning', { duration: 0 })
}
