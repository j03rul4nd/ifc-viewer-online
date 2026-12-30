// ─── From one shared project to another ──────────────────────────────────────
// Each project is read and saved by itself, so a thing that changes project is
// for a while in two at once, and never in none: it stays in the old one until
// the new one is saved, and whoever hears of the old one first moves it here.

import { storedIssues, changeIssues } from '../issues/store'
import type { Issue } from '../issues/model'
import { loadProjects } from '../projects/store'
import type { WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { homeAt, homeBy, putIn } from './home'
import { inCompany } from './number'
import type { Gone, Moved } from './parts'
import { outSince } from './parts'
import { allShared, type Shared } from './state'

export const homesOf = (issues: readonly Issue[], work: readonly WorkItem[]): Record<string, string> => Object.fromEntries([...issues.map((x) => [`i|${x.guid}`, homeAt(x)] as const), ...work.map((x) => [`t|${x.created}`, homeAt(x)] as const)].filter(([, at]) => at))
interface All { issues: readonly Issue[]; work: readonly WorkItem[] }
const now = async (): Promise<All> => ({ issues: await storedIssues() ?? [], work: loadWork() ?? [] })
/** The company has it there, as somebody left it here. */
const saved = (s: Shared | undefined, k: string, at: string): boolean => s?.was?.[k] !== undefined && (s.homes?.[k] ?? '') >= at
interface Way { from: string; to: string; k: string; saved: boolean }
/** What the company still has in one project and here is in another one that it has too. */
function waysOf(all: readonly Shared[], { issues, work }: All): Way[] {
  const of = new Map(all.map((s) => [s.id, s])), out: Way[] = [], ids = all.map((s) => ({ id: s.id, i: new Set(s.ids.i), t: new Set(s.ids.t) }))
  const look = (k: string, to: string | undefined, at: string): void => { if (to && of.has(to) && inCompany(to)) for (const s of ids) if (s.id !== to && s[k[0] as 'i' | 't'].has(k.slice(2))) out.push({ from: s.id, to, k, saved: saved(of.get(to), k, at) }) }
  for (const x of issues) look(`i|${x.guid}`, x.projectId, homeAt(x))
  for (const x of work) look(`t|${x.created}`, x.projectId, homeAt(x))
  return out
}
/** Of what is on its way to another project, what the company does not have there yet: this one goes on having it, as it was. */
export async function lentTo(id: string): Promise<{ issues: Issue[]; work: WorkItem[] }> {
  const all = await allShared(), s = all.find((x) => x.id === id); if (!s) return { issues: [], work: [] }
  const here = await now(), k = new Set(waysOf(all, here).flatMap((w) => (w.from === id && !w.saved ? [w.k] : []))); if (!k.size) return { issues: [], work: [] }
  const was = <T extends Issue | WorkItem>(x: T, key: string): T => { const at = s.homes?.[key]; return putIn(x, id, at ? { at, by: '' } : undefined) }
  return { issues: here.issues.flatMap((x) => (k.has(`i|${x.guid}`) ? [was(x, `i|${x.guid}`)] : [])), work: here.work.flatMap((x) => (k.has(`t|${x.created}`) ? [was(x, `t|${x.created}`)] : [])) }
}
/** Of this browser, what is in another project that the company has and that is not saved there yet: of no other one can it be said that it went. */
export async function onItsWay(id: string): Promise<Set<string>> {
  const of = new Map((await allShared()).map((s) => [s.id, s])), { issues, work } = await now(), is = (k: string, x: Issue | WorkItem): string[] => (x.projectId && x.projectId !== id && of.has(x.projectId) && inCompany(x.projectId) && !saved(of.get(x.projectId), k, homeAt(x)) ? [k] : [])
  return new Set([...issues.flatMap((x) => is(`i|${x.guid}`, x)), ...work.flatMap((x) => is(`t|${x.created}`, x))])
}
/** The projects in the order in which they are sent: first where things go, and then where they were. Of two that change things with each other, any. */
export async function inOrder(ids: readonly string[]): Promise<string[]> {
  const all = await allShared(), ways = all.length > 1 ? waysOf(all, await now()) : [], out: string[] = [], seen = new Set<string>()
  const put = (id: string): void => { if (seen.has(id)) return; seen.add(id); for (const w of ways) if (w.from === id) put(w.to); if (ids.includes(id)) out.push(id) }
  ids.forEach(put); return out
}
/** What was waiting for another project is saved there: these ones do not have to go on having it. */
export async function letGo(): Promise<string[]> { const all = await allShared(); return all.length > 1 ? [...new Set(waysOf(all, await now()).flatMap((w) => (w.saved ? [w.from] : [])))] : [] }

/** Of what is out of this project, what is in it since later: it was moved here, or brought back, after it went. */
export async function backIn(id: string, g: Gone): Promise<Set<string>> {
  const out = outSince(g); if (!out.size) return new Set()
  const { issues, work } = await now(), is = (k: string, x: Issue | WorkItem): string[] => { const at = out.get(k); return at !== undefined && x.projectId === id && homeAt(x) >= at ? [k] : [] }
  return new Set([...issues.flatMap((x) => is(`i|${x.guid}`, x)), ...work.flatMap((x) => is(`t|${x.created}`, x))])
}
/** What came back here without saying since when, as from a copy: from now on it is here. `g`: what this browser knew that is out. `had`: what was here the last time. */
export async function sayBack(id: string, g: Gone, had: Pick<Gone, 'i' | 't'>, me: string): Promise<boolean> {
  const to = new Set((g.m ?? []).flatMap((x) => (x.to ? [x.k] : []))), out = new Map([...outSince(g)].filter(([k]) => !to.has(k))), i = new Set(had.i), t = new Set(had.t), at = new Date().toISOString(), { issues, work } = await now()
  const is = (k: string, x: Issue | WorkItem, known: boolean): boolean => !known && x.projectId === id && homeAt(x) < (out.get(k) ?? ''), later = (last: string): string => (at > last ? at : new Date(Date.parse(last) + 1).toISOString())
  const isI = (x: Issue): boolean => is(`i|${x.guid}`, x, i.has(x.guid)), isT = (x: WorkItem): boolean => is(`t|${x.created}`, x, t.has(x.created))
  const some = [issues.some(isI) && await changeIssues((l) => ({ issues: l.map((x) => (isI(x) ? putIn(x, id, { at: later(out.get(`i|${x.guid}`)!), by: me }) : x)) })), work.some(isT) && saveWork((loadWork() ?? []).map((x) => (isT(x) ? putIn(x, id, { at: later(out.get(`t|${x.created}`)!), by: 'm1' }) : x)))]
  return some.some(Boolean)
}
/** What the company has in this project and here is in another one since later: it is out of this one. `there`: since when it is there. */
export async function strays(id: string, there: Readonly<Record<string, string>>, keys: ReadonlySet<string>, me: string): Promise<Moved[]> {
  const all = await allShared(), of = new Map(all.map((s) => [s.id, s])), { issues, work } = await now()
  const one = (k: string, x: Issue | WorkItem): Moved[] => { const at = homeAt(x), to = x.projectId; if (!keys.has(k) || to === id || !at || at < (there[k] ?? '') || (to && inCompany(to) && !saved(of.get(to), k, at))) return []; const by = homeBy(x); return [{ k, by: by && by !== 'm1' ? by : me, at, ...(to && inCompany(to) ? { to } : {}) }] }
  return [...issues.flatMap((x) => one(`i|${x.guid}`, x)), ...work.flatMap((x) => one(`t|${x.created}`, x))]
}
/** To where somebody put them, of the projects that are here. By project, what went to it. */
export async function relocate(id: string, m: readonly Moved[]): Promise<ReadonlyMap<string, string[]>> {
  const here = new Set(loadProjects().map((p) => p.id)), to = new Map(m.flatMap((x) => (x.to && x.to !== id && here.has(x.to) ? [[x.k, x] as const] : []))), went = new Map<string, string[]>(); if (!to.size) return went
  const { issues, work } = await now(), goes = (k: string, x: Issue | WorkItem): Moved | undefined => { const y = to.get(k); return y && x.projectId === id && homeAt(x) < y.at ? y : undefined }
  const put = <T extends Issue | WorkItem>(k: string, x: T): T => { const y = goes(k, x); if (!y) return x; went.set(y.to!, [...new Set([...went.get(y.to!) ?? [], k])]); return putIn(x, y.to, { at: y.at, by: y.by }) }
  if (issues.some((x) => goes(`i|${x.guid}`, x))) await changeIssues((l) => ({ issues: l.map((x) => put(`i|${x.guid}`, x)) }))
  if (work.some((x) => goes(`t|${x.created}`, x))) saveWork((loadWork() ?? []).map((x) => put(`t|${x.created}`, x)))
  return went
}
