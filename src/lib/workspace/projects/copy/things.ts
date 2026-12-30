// ─── What a full copy is made of ─────────────────────────────────────────────
// Each thing with its name in the ZIP, how a person calls it, what it is and how
// big. The files (models, photos, documents, videos, scans) are counted from what
// is kept of them, without reading one: with gigabytes it takes no longer.

import { proofsOut, type ProofsOut } from '../../../evidence/copy'
import { tagOf } from '../../share/number'
import { isSiteOn } from '../../../evidence/flag'
import { siteModelKept } from '../../../evidence/store'
import { viewsOut } from '../../../covers/store'
import { siteOut } from '../../../site/site-copy'
import type { CdeNode, CdeState } from '../../cde/model'
import type { CdeStore } from '../../cde/store'
import { bcfOut } from '../../bcf/store'
import { withoutDeleted } from '../../issues/papers'
import { lastNumber } from '../../issues/store'
import { canOpen } from '../../keep/state'
import { clashRow, clashRows } from '../../round-clash/store'
import { getRound, getRoundBefore, getShots, getSnapshotBlob, keptRows, keptRules, knownIdsText, roundRows } from '../../round/store'
import { viewThumbKey } from '../../scenes/views'
import { NO_PROJECT } from '../../work/extra'
import type { WorkItem } from '../../work/model'
import { makeBackup, onlyProject, type Backup, type Lacking } from '../backup'
import { loadPerson, namesIn, personNames } from '../gate'
import type { Project } from '../model'
import { loadProjects } from '../store'
import { json, LISTS, logOut, policyOut, rows, WORK, type Row } from '../written'
import { zipped } from './zip'

export const KIND = 'ifc-viewer-online/workspace'
/** `heavy`: videos and scans. `rest`: what is not a file of anybody: rounds, clashes, pictures, rules, topics. */
export type Sort = 'model' | 'photo' | 'document' | 'heavy' | 'rest'
export const SORTS: readonly Sort[] = ['model', 'photo', 'document', 'heavy', 'rest']
export interface Named { sort: Sort; name: string; size: number }
export interface Thing { /** In the ZIP. */ name: string; sort: Sort; size: number; /** As a person calls it. */ label: string; /** What goes together: the three sizes of a photo. */ of?: string; /** The original of a photo that goes with its working picture too. */ spare?: true; get: () => Promise<Blob | null> }

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
export const safe = (n: string): string => n.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(0, 120) || 'file'
/** `rounds/<delivery>.gz`, `clashes/<row>.gz` and `shots/<key>`: their names can have anything but a slash. */
export const named = (dir: string, key: string, end = ''): string => `${dir}/${encodeURIComponent(key)}${end}`
/** What says that two names are the same thing: a file may have another name there. */
export const keyOf = (name: string): string => (name.startsWith('files/') ? name.split('/').slice(0, 2).join('/') : name)
const isModel = (name: string): boolean => /\.(ifc|ifczip|ifcxml|ifcx)$/i.test(name)

/** The files of the versions of a project, with the folders they are in. */
export function treeOf(tree: CdeState | null, files: ReadonlySet<string>): CdeState {
  const nodes: CdeState['nodes'] = {}
  for (const id of files) for (let n: CdeNode | undefined = tree?.nodes[id]; n && !has(nodes, n.id); n = n.parent ? tree?.nodes[n.parent] : undefined) nodes[n.id] = n
  return { nodes }
}

export interface Files { things: Thing[]; tree: CdeState; /** In the list, and their contents are not in this browser. */ hollow: Named[]; /** The ones whose contents are here. */ full: ReadonlySet<string>; proofs: ProofsOut | null }
/** Fast: nothing is opened. */
export async function filesOf(store: CdeStore, projects: readonly Project[], one?: string): Promise<Files> {
  const all = await store.load(), tree = one ? treeOf(all, new Set(projects.flatMap((p) => p.deliveries.flatMap((d) => d.fileId ?? [])))) : all ?? { nodes: {} }
  const things: Thing[] = [], hollow: Named[] = [], full = new Set<string>()
  const nodes = Object.values(tree.nodes).flatMap((n) => (n.kind === 'file' ? [n] : [])), sizes = await Promise.all(nodes.map(async (n) => (await store.getBlob(n.id))?.size))
  nodes.forEach((n, i) => {
    const size = sizes[i], sort = isModel(n.name) ? 'model' as const : 'document' as const
    if (size === undefined) hollow.push({ sort, name: n.name, size: n.size }); else { full.add(n.id); things.push({ name: `files/${n.id}/${safe(n.name)}`, sort, size, label: n.name, get: () => store.getBlob(n.id) }) }
  })
  const proofs = await proofsOut([...projects.map((p) => p.id), ...(one ? [] : [NO_PROJECT])])
  for (const f of proofs?.files ?? []) things.push({ name: f.name, sort: f.sort, size: f.size, label: f.label, of: f.id, ...(f.spare ? { spare: true as const } : {}), get: f.get })
  return { things, tree, hollow, full, proofs }
}

export interface Collected extends Files { projects: Backup; /** The rest of the workspace that is text. */ rest: Record<string, unknown>; /** The rows of the site, by project: without them no photo has its place. */ base: Array<[string, Blob]>; missing: Lacking[] }
/** All of it, or of one project. The texts are read whole; the files, not. */
export async function collect(store: CdeStore, one?: string): Promise<Collected> {
  // The texts go once, in `rest` and in the rows of the site.
  const whole = await makeBackup(undefined, false), projects = one ? onlyProject(whole, one) : whole, files = await filesOf(store, projects.projects, one), { things, tree, proofs, full } = files
  const missing: Lacking[] = [...(projects.missing ?? []), ...((await canOpen('ifc-workspace-round-clash')) ? [] : ['clashes' as const]), ...((await canOpen('ifc-workspace-cde')) ? [] : ['files' as const])]
  // The older site work of the viewer goes by the name of a file and not by project: it is not known whose it is.
  const viewer = isSiteOn() && !one ? await siteOut() : { rows: [], pictures: [] }
  if (!proofs || !viewer) missing.push('photos')
  const deliveries = projects.projects.flatMap((p) => p.deliveries.map((d) => ({ ...d, label: `${p.name} · ${d.label}` }))), of = new Map(deliveries.map((d) => [d.id, d.label]))
  const rest = (name: string, b: Blob, label: string, of?: string): void => { things.push({ name, sort: 'rest', size: b.size, label, ...(of ? { of } : {}), get: async () => b }) }

  const lists = Object.fromEntries(LISTS.map((k) => [k, one ? [] : rows(json(k))])), work = json(WORK) ?? []
  for (const s of lists['ifc:workspace-file-scenes:v1'] as Array<Row & { name?: string; views?: Array<Row & { name?: string }> }>) for (const v of rows(s.views) as Array<Row & { name?: string }>) { const id = viewThumbKey(v.id), b = await store.getBlob(id); if (b) things.push({ name: `views/${id}`, sort: 'rest', size: b.size, label: [s.name, v.name].filter(Boolean).join(' · '), get: () => store.getBlob(id) }) }
  // The pictures in the same part as the rows that name them: one without the other cannot be put back.
  const base = (n: string): string => `viewer/${n.slice(7).split('/')[0].replace(/\.gz$/, '')}`
  for (const [name, r] of viewer?.rows ?? []) rest(name, zipped(r), name.slice(7, -3), base(name))
  for (const [name, b] of viewer?.pictures ?? []) rest(name, b, name.slice(7), base(name))
  // The topics that came in a BCF, as they came: nobody can make them again. In one part, with the lists they share: those are kept only with a topic that names them.
  const titles = new Map((projects.tracked ?? []).map((i) => [`bcf/${encodeURIComponent(i.guid)}`, `BCF · ${tagOf(i)}${i.title}`])), topics = await bcfOut((projects.tracked ?? []).map((i) => i.guid), isSiteOn() ? (r, w) => withoutDeleted(projects.tracked ?? [], r, w) : undefined)
  if (topics) for (const [name, b] of topics) rest(name, b, titles.get(name) ?? 'BCF', 'bcf'); else if (!missing.includes('issues')) missing.push('issues')

  const { rounds, shots } = await roundRows(), kept = await keptRows(), home = (key: string): string | undefined => of.get(key.split('#')[0])
  // The rules that were asked for before: of one project, the ones its versions were checked with.
  const asked = new Set(deliveries.flatMap((d) => [d.checkKey, ...(d.was ?? []).map((w) => w.checkKey)]))
  for (const key of kept.rules) { const r = !one || asked.has(key) ? await keptRules(key) : null; if (r) rest(named('rules', key, '.gz'), zipped(r), r.name) }
  for (const key of rounds) { const at = home(key), r = at && (key.endsWith('#was') ? await getRoundBefore(key.slice(0, -4)) : await getRound(key)); if (at && r) rest(named('rounds', key, '.gz'), zipped(r), at) }
  for (const key of await clashRows()) { const at = home(key), r = at && await clashRow(key); if (at && r) rest(named('clashes', key, '.gz'), zipped(r), at) }
  for (const key of shots) { const d = deliveries.find((x) => key.startsWith(x.id)), s = d && (await getShots([key]))[key]; if (d && s) rest(named('shots', key), new Blob([s]), d.label) }
  for (const key of kept.ids) { const at = home(key), t = at && await knownIdsText(key); if (at && t) rest(named('ids', key, '.gz'), zipped(t), at) }
  // What was read of a file: the names of its pieces, that nobody would read again. The plan of the site is made again from the file; without it, it goes too.
  for (const d of deliveries) {
    const s = kept.snapshots.includes(d.id) ? await getSnapshotBlob(d.id) : null, m = (!d.fileId || !full.has(d.fileId)) && proofs && proofs.rows.length ? await siteModelKept(d.id) : null
    if (s) rest(named('snapshots', d.id), s, d.label)
    if (m) rest(named('plans', d.id, '.gz'), zipped(flat(m)), d.label)
  }

  const covers = await viewsOut(one ? (o) => o === `project:${one}` || deliveries.some((d) => !!d.fileId && o === `file:${d.fileId}`) : undefined), number = one ? null : await lastNumber(), grounds = one ? [] : json(GROUNDS), tasks = one && Array.isArray(work) ? work.filter((w) => (w as WorkItem | null)?.projectId === one) : work, names = one ? namesIn(personNames(), loadPerson(), [tasks, tree]) : personNames()
  if (missing.length) projects.missing = missing
  return {
    ...files, projects, missing, base: (proofs?.rows ?? []).map(([name, r]) => [name, zipped(r)]),
    rest: { kind: KIND, v: 1, at: projects.at, person: loadPerson(), tree, work: tasks, lists, log: logOut(one), policy: policyOut(one ? new Set(deliveries.map((d) => d.sha256)) : undefined), ...(Object.keys(covers).length ? { covers } : {}), ...(number ? { number } : {}), ...(Array.isArray(grounds) && grounds.length ? { grounds } : {}), ...(names.length ? { names } : {}), ...(one ? { one } : {}) },
  }
}
/** Grounds that somebody wants in all the projects: their address, that has no key in it. The keys are never in a copy. */
export const GROUNDS = 'ifc-ws-own-grounds'

// ── Lists of numbers, as text ─────────────────────────────────────────────────

const ARRAYS = { Float32Array, Uint16Array, Uint32Array } as const
type Arrays = keyof typeof ARRAYS
export function flat(v: unknown): unknown {
  for (const k of Object.keys(ARRAYS) as Arrays[]) if (v instanceof ARRAYS[k]) return { '#': k, l: Array.from(v as Float32Array) }
  return Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, flat(x)])) : v
}
export function unflat(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(unflat)
  if (!v || typeof v !== 'object') return v
  const a = v as { '#'?: Arrays; l?: unknown }
  return a['#'] && has(ARRAYS, a['#']) && Array.isArray(a.l) ? ARRAYS[a['#']].from(a.l as number[]) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unflat(x)]))
}

export const projectsHere = (one?: string): Project[] => loadProjects().filter((p) => !one || p.id === one)
