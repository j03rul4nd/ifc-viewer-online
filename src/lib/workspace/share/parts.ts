// ─── A project in parts, to keep it in the company's server ──────────────────
// The same that goes in the file given to a colleague (../projects/full-backup),
// each thing apart and named by its contents: only what changed is sent, and a
// computer asks only for what it does not have. What the server has and this
// browser does not (an IFC, a photo of somebody else) is never taken for deleted.

import { wordsOf } from './waits'
import { talkIn } from '../live/talk'
import { sayMoved } from './moved'
import { bringEntries, gather, unzipped, zipped, type FullResult } from '../projects/full-backup'
import type { Backup } from '../projects/backup'
import { mergeProjects } from '../projects/backup'
import { otherCheck } from '../projects/check-join'
import { findingsKeys, readProjects, type Project } from '../projects/model'
import { getFindings, loadProjects } from '../projects/store'
import { dropRows } from '../bcf/store'
import { getPictures } from '../issues/store'
import type { ApiPart } from '../../cloud/paid-client'
import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import { loadPerson } from '../projects/gate'
import { homeAt } from './home'
import { homesOf, lentTo, relocate } from './places'
import { valuesOf, type Agreed, type Values } from './twice'

/** Not deleted: it is in another project, or in none, of whoever moved it. `k`: `i|guid` or `t|created`, `to`: the other project, when the company has it too. */
export interface Moved { k: string; by: string; at: string; to?: string }
/** What somebody took out of the project: what is deleted in one computer goes in the others. */
export interface Gone { d: string[]; i: string[]; p: string[]; /** Tasks, by when they were written. */ t: string[]; /** Of `i` and `t`, the ones that were moved. A web of before does not know it, and says that they were deleted. */ m?: Moved[]; /** The other ones: since when they are deleted, by `i|guid` or `t|created`. A thing that is where it is since later than this is not deleted. Absent of the ones of before 28 December 2026. */ x?: Record<string, string> }
/** What there was the last time, to know what has been deleted since. */
export type Ids = Gone
type Kind = 'd' | 'i' | 'p' | 't'
export const NONE: Gone = { d: [], i: [], p: [], t: [] }
export const KINDS = ['d', 'i', 'p', 't'] as const
export const joinGone = (a: Gone, b: Gone): Gone => { const of = (k: Kind): string[] => [...new Set([...a[k], ...b[k]])].sort(), x = { ...a.x }; for (const [k, at] of Object.entries(b.x ?? {})) if (at > (x[k] ?? '')) x[k] = at; return withMoved({ d: of('d'), i: of('i'), p: of('p'), t: of('t') }, [...b.m ?? [], ...a.m ?? []], x) }
/** The last thing that was done to each one of the ones that are out: moved, or deleted. */
export function withMoved(g: Gone, m: readonly Moved[], x: Readonly<Record<string, string>> = {}): Gone {
  const has = (k: string): boolean => !!g[k[0] as 'i' | 't']?.includes(k.slice(2)), last = new Map<string, Moved>(), { m: _, x: __, ...bare } = g
  for (const y of m) if (has(y.k) && y.at > (last.get(y.k)?.at ?? '')) last.set(y.k, y)
  const dead = Object.entries(x).filter(([k, at]) => has(k) && at > (last.get(k)?.at ?? '')).sort(([a], [b]) => (a < b ? -1 : 1)); for (const [k] of dead) last.delete(k)
  return { ...bare, ...(last.size ? { m: [...last.values()].sort((a, b) => (a.k < b.k ? -1 : 1)) } : {}), ...(dead.length ? { x: Object.fromEntries(dead) } : {}) }
}
/** Since when each one is out, of the ones that say it. */
export const outSince = (g: Gone): Map<string, string> => new Map([...Object.entries(g.x ?? {}), ...(g.m ?? []).map((y) => [y.k, y.at] as const)])
/** Without these ones, that are not out. */
export function notOut(g: Gone, keys: ReadonlySet<string>): Gone { if (!keys.size) return g; const of = (k: 'i' | 't'): string[] => g[k].filter((y) => !keys.has(`${k}|${y}`)); return withMoved({ d: g.d, p: g.p, i: of('i'), t: of('t') }, g.m ?? [], g.x) }
export const isGone = (g: Gone): boolean => KINDS.some((k) => g[k].length > 0)
export function readGone(v: unknown): Gone {
  const g = v as Partial<Record<keyof Gone, unknown>> | null, of = (k: Kind): string[] => (Array.isArray(g?.[k]) ? (g[k] as unknown[]).filter((x): x is string => typeof x === 'string' && x.length <= 128) : [])
  return withMoved({ d: of('d'), i: of('i'), p: of('p'), t: of('t') }, Array.isArray(g?.m) ? (g.m as Moved[]).filter((x) => x && [x.k, x.by, x.at].every((y) => typeof y === 'string') && (x.to === undefined || typeof x.to === 'string')) : [], g?.x && typeof g.x === 'object' ? Object.fromEntries(Object.entries(g.x).filter((e): e is [string, string] => typeof e[1] === 'string')) : {})
}

const PROJECT = 'projects.gz', REST = 'workspace.gz', GONE = 'gone.json'
const findings = (id: string): string => `findings/${encodeURIComponent(id)}.gz`, picture = (guid: string): string => `pictures/${encodeURIComponent(guid)}`
const site = (id: string): string => `site/${encodeURIComponent(id)}.gz`

export interface Mine { name: string; parts: Map<string, Blob>; ids: Ids; /** Files and pictures that something of the project names, here or not. */ named: ReadonlySet<string>; /** What each thing says (./twice). */ values: Values; /** And its conversation (./waits). */ words: Record<string, string>; /** Since when each one is here (./home). */ homes: Record<string, string> }
/** Null: this browser cannot read all of it (or no longer has it), and half a project is not sent. */
export async function partsOf(id: string, withFiles: boolean): Promise<Mine | null> {
  const got = await gather(undefined, id, Infinity), p = got?.projects.projects[0], lent = await lentTo(id)
  if (!got || !p || got.missing.length || p.example) return null
  // The hour of the copy is not work of anybody, and what was moved elsewhere is of this browser.
  const { at: _, issues, pictures, ...backup } = got.projects, { at: __, ...rest } = got.rest, parts = new Map<string, Blob>()
  // What goes to another project does not leave this one until it is saved there: whoever reads the two finds it in one.
  if (lent.issues.length) backup.tracked = [...backup.tracked ?? [], ...lent.issues]
  if (lent.work.length) rest.work = [...(Array.isArray(rest.work) ? rest.work as WorkItem[] : []), ...lent.work]
  parts.set(PROJECT, zipped(backup)); parts.set(REST, zipped(rest))
  for (const [d, list] of Object.entries(issues)) parts.set(findings(d), zipped(list))
  for (const [g, url] of Object.entries(pictures ?? {})) parts.set(picture(g), new Blob([url]))
  // What was read of a file is made again where the file is, and it is big: it goes in the full copy, and not over the network.
  for (const [name, b] of got.blobs) if ((withFiles || !name.startsWith('files/')) && !/^(ids|snapshots|plans)\//.test(name)) parts.set(name, b)
  const photos = parts.get(site(id)), rows = photos ? unzipped(new Uint8Array(await photos.arrayBuffer())) as { proofs?: Array<{ id?: unknown }> } : null
  const named = new Set([...p.deliveries.flatMap((d) => (d.fileId ? [`files/${d.fileId}`] : [])), ...(backup.tracked ?? []).flatMap((i) => i.viewpoints.map((v) => picture(v.guid)))])
  return { name: p.name, parts, named, values: valuesOf(backup.tracked ?? [], Array.isArray(rest.work) ? rest.work as WorkItem[] : [], loadPerson(), [p]), words: wordsOf(id, backup.tracked ?? [], Array.isArray(rest.work) ? rest.work as WorkItem[] : [], await talkIn(id)), homes: homesOf(backup.tracked ?? [], Array.isArray(rest.work) ? rest.work as WorkItem[] : []), ids: { d: p.deliveries.map((d) => d.id).sort(), i: (backup.tracked ?? []).map((i) => i.guid).sort(), p: (rows?.proofs ?? []).flatMap((x) => (typeof x.id === 'string' ? [x.id] : [])).sort(), t: (Array.isArray(rest.work) ? rest.work as Array<{ created?: unknown }> : []).flatMap((x) => (typeof x?.created === 'string' ? [x.created] : [])).sort() } }
}

const STAMP = /\b20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g
const stampsIn = async (b: Blob): Promise<string[]> => [...JSON.stringify(unzipped(new Uint8Array(await b.arrayBuffer()))).matchAll(STAMP)].map((m) => m[0])
/** Something of here was written after that moment: by hand, while the rest was being joined. `came`: the moments that the others brought in their work, whose clock may be ahead of this one; those of the rest of the parts are read when one of here would be of nobody. Two that took each other's for their own would send the same for ever. */
export async function writtenSince(m: Mine, theirs: readonly ApiPart[], since: string, came: ReadonlySet<string> = new Set(), read?: Read): Promise<boolean> {
  const had = new Map(theirs.map((p) => [p.n, p]))
  for (const [n, b] of m.parts) {
    if (!n.endsWith('.gz') || n.startsWith('findings/')) continue
    if (/^(rounds|clashes)\//.test(n) && !had.has(n)) return true
    const late = (await stampsIn(b)).filter((at) => at >= since && !came.has(at)); if (!late.length) continue
    const its = had.get(n), said = its && read ? new Set(await stampsIn(await read(its))) : null
    if (!said || late.some((at) => !said.has(at))) return true
  }
  return false
}

/** Whose a part is, when it goes with something that can be deleted. */
function ownerOf(name: string): { k: Kind; id: string } | null {
  const m = /^(findings|rounds|clashes|photos|bcf)\/([^/]+?)(?:\.gz)?(?:\/|$)/.exec(name)
  return m ? { k: m[1] === 'photos' ? 'p' : m[1] === 'bcf' ? 'i' : 'd', id: decodeURIComponent(m[2]).split(/[#~]/)[0] } : null
}
/** What the server has and is not here stays there, unless it was deleted. */
export function keepTheirs(mine: ReadonlyMap<string, unknown>, theirs: readonly ApiPart[], gone: Gone, named: ReadonlySet<string>): ApiPart[] {
  const out = { d: new Set(gone.d), i: new Set(gone.i), p: new Set(gone.p), t: new Set(gone.t) }
  return theirs.filter(({ n }) => {
    if (mine.has(n) || n === GONE) return false
    // Of nothing that is in the project any more.
    if (/^(files|pictures)\//.test(n)) return named.has(n.split('/').slice(0, 2).join('/'))
    if (n.startsWith('shots/')) { const key = decodeURIComponent(n.slice(6)); return !gone.d.some((d) => key.startsWith(d)) }
    const o = ownerOf(n)
    return !(o && out[o.k].has(o.id))
  })
}
export const goneBlob = (g: Gone): Blob => new Blob([JSON.stringify(g)])
export const GONE_PART = GONE

type Read = (p: ApiPart) => Promise<Blob>
export async function goneIn(theirs: readonly ApiPart[], read: Read): Promise<Gone> {
  const p = theirs.find((x) => x.n === GONE)
  return p ? readGone(JSON.parse(await (await read(p)).text())) : NONE
}

/** Joined with what is here, as the file of a colleague is. `had`: what was brought before, that has not changed since. */
export async function bring(theirs: readonly ApiPart[], had: Readonly<Record<string, string>>, read: Read, onRead?: (issues: readonly Issue[], work: readonly WorkItem[], person: string, stamps: ReadonlySet<string>, projects: readonly Project[]) => void, /** What each field was the last time that both had the same. */ agreed?: Agreed, /** What is here is what there was the last time: only the others changed it. */ still?: (name: string) => boolean, /** Out of the project, and nobody has it here: it does not come in to go out again. */ skip: (k: string, at: string) => boolean = () => false): Promise<FullResult> {
  const of = new Map(theirs.map((p) => [p.n, p])), open = async (n: string): Promise<unknown> => { const p = of.get(n); if (!p) throw new Error(`without ${n}`); return unzipped(new Uint8Array(await (await read(p)).arrayBuffer())) }
  const [backup, rest] = await Promise.all([open(PROJECT) as Promise<Backup>, open(REST) as Promise<{ work?: unknown; person?: unknown }>]), at = new Date().toISOString()
  onRead?.(backup.tracked ?? [], Array.isArray(rest.work) ? rest.work as WorkItem[] : [], typeof rest.person === 'string' ? rest.person : '', new Set([...JSON.stringify([backup, rest]).matchAll(STAMP)].map((m) => m[0])), backup.projects ?? [])
  backup.tracked = backup.tracked?.filter((i) => !skip(`i|${i.guid}`, homeAt(i))); if (Array.isArray(rest.work)) rest.work = (rest.work as WorkItem[]).filter((w) => !skip(`t|${w.created}`, homeAt(w)))
  // The versions that say another thing now: their problems are here, and they are the ones of the answer of before.
  const here = loadProjects(), other = new Set(otherCheck(here, mergeProjects(here, readProjects(backup), agreed)).map((x) => x.now.id))
  const issues: Backup['issues'] = {}, pictures: Record<string, string> = {}
  for (const k of (backup.projects ?? []).flatMap((p) => p.deliveries).flatMap(findingsKeys)) if (of.has(findings(k)) && (other.has(k) || !(await getFindings(k)))) issues[k] = await open(findings(k)) as never
  const guids = (backup.tracked ?? []).flatMap((i) => i.viewpoints.map((v) => v.guid)), seen = await getPictures(guids)
  for (const g of guids) { const p = seen[g] ? undefined : of.get(picture(g)); if (p) pictures[g] = await (await read(p)).text() }
  const entries = new Map<string, () => Promise<Blob>>([
    ['projects.json', async () => new Blob([JSON.stringify({ ...backup, at, issues, pictures })])],
    ['workspace.json', async () => new Blob([JSON.stringify({ ...rest, at })])],
  ])
  for (const p of theirs) {
    // Asked for only if it is needed: the files that are here are not brought again.
    if (/^(files|photos|views)\//.test(p.n)) entries.set(p.n, () => read(p))
    else if (/^(rounds|clashes|shots|rules|site|bcf|bcf-lists)\//.test(p.n) && (had[p.n] !== p.h || other.has(ownerOf(p.n)?.id ?? ''))) entries.set(p.n, () => read(p))
  }
  return bringEntries(entries, undefined, undefined, undefined, { agreed, still })
}

/** Out of here too. Only what is here: the rest is already nowhere. */
export async function takeOut(id: string, gone: Gone, /** What this browser changed since it last agreed with the company. */ touched?: ReadonlySet<string>): Promise<ReadonlyMap<string, string[]>> {
  const p = loadProjects().find((x) => x.id === id), d = new Set(gone.d)
  for (const x of p?.deliveries.filter((y) => d.has(y.id)) ?? []) {
    const [{ versionGone }, { dropVersion }] = await Promise.all([import('../../../components/workspace/sections/round/again'), import('./drop')])
    const now = loadProjects().find((y) => y.id === id)
    if (now && await dropVersion(id, x.id)) await versionGone(now, x)
  }
  let went: ReadonlyMap<string, string[]> = new Map()
  if (gone.i.length || gone.t.length) {
    const [{ keepTaken }, { storedIssues }, { loadWork }] = await Promise.all([import('./taken'), import('../issues/store'), import('../work/store')]), i = new Set(gone.i), t = new Set(gone.t)
    if (gone.m) sayMoved(id, p?.name ?? '', gone.m, (await storedIssues()) ?? [], loadWork() ?? [])
    // It is in another project that is here: it goes there now, and not when that one is read.
    if (gone.m) went = await relocate(id, gone.m)
    await keepTaken(id, p?.name ?? '', ((await storedIssues()) ?? []).filter((x) => x.projectId === id && i.has(x.guid)), (loadWork() ?? []).filter((x) => x.projectId === id && t.has(x.created)), touched, gone.m).catch((e: unknown) => { console.error('taken', e) })
  }
  if (gone.i.length) {
    const { storedIssues, changeIssues } = await import('../issues/store'), out = new Set(gone.i)
    if ((await storedIssues())?.some((i) => i.projectId === id && out.has(i.guid))) { await changeIssues((l) => ({ issues: l.filter((i) => i.projectId !== id || !out.has(i.guid)) })); await dropRows([...out]) }
  }
  if (gone.t.length) {
    const { loadWork, saveWork } = await import('../work/store'), out = new Set(gone.t), l = loadWork() ?? [], left = l.filter((i) => i.projectId !== id || !out.has(i.created))
    if (left.length < l.length) saveWork(left)
  }
  if (gone.p.length) { const { dropProofs } = await import('../../evidence/store'); await dropProofs(id, gone.p) }
  return went
}
