// ─── What is out of a shared project ──────────────────────────────────────────
// Deleted, or moved to another one: what this browser has to say of it, against
// what it knew the last time, and what the others have said.

import { storedIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { loadProjects } from '../projects/store'
import { loadWork } from '../work/store'
import { after as past } from './home'
import { movedOut, sayMine } from './moved'
import { joinGone, NONE, notOut, outSince, withMoved, type Gone, type Ids } from './parts'
import { onItsWay, strays } from './places'
import { keepShared, sharedOf, type Shared } from './state'

/** What was there the last time and is not now. */
const goneSince = (was: Ids | undefined, now: Ids): Gone => { const of = (k: 'd' | 'i' | 'p' | 't'): string[] => { const n = new Set(now[k]); return (was?.[k] ?? []).filter((x) => !n.has(x)) }; return was ? { d: of('d'), i: of('i'), p: of('p'), t: of('t') } : NONE }
/** Here now and not the last time: somebody took it out and brought it back, and what was said of it before is not true any more. Only of what does not say since when it is out. */
export const without = (g: Gone, was: Ids | undefined, now: Ids | undefined): Gone => { if (!was || !now) return g; const of = (k: 'd' | 'i' | 'p' | 't'): string[] => { const had = new Set(was[k] ?? []), here = new Set(now[k]); return g[k].filter((x) => had.has(x) || !here.has(x) || since.has(`${k}|${x}`)) }, since = outSince(g); return withMoved({ d: of('d'), i: of('i'), p: of('p'), t: of('t') }, g.m ?? [], g.x) }

const LONG_AGO = '1970-01-01T00:00:00.000Z'
/**
 * What is not in the project any more. In another one, or in none, of this browser: it was moved. The rest is deleted, and
 * that is after the last thing that was known of it and before anything that was not: who moved it or brought it back
 * without knowing that somebody was deleting it does not lose it. Null: it went on to another one after `now` was read, and
 * that one does not have it yet: this has to be read again, with it.
 */
export async function goneFrom(id: string, had: Shared | null, now: Ids, theirs: Gone): Promise<Gone | null> {
  const g = goneSince(had?.ids, now); if (!g.i.length && !g.t.length) return g
  const issues = await storedIssues() ?? [], work = loadWork() ?? [], m = movedOut(id, g, issues, work, loadPerson()), moved = new Set(m.map((x) => x.k)), said = outSince(theirs)
  if (m.length) { const way = await onItsWay(id); if (m.some((x) => way.has(x.k))) return null }
  if (m.length) sayMine(id, loadProjects().find((p) => p.id === id)?.name ?? '', m, issues, work)
  return withMoved(g, m, Object.fromEntries([...g.i.map((x) => `i|${x}`), ...g.t.map((x) => `t|${x}`)].flatMap((k) => (moved.has(k) || said.has(k) ? [] : [[k, had?.homes?.[k] ? past(LONG_AGO, had.homes[k]) : LONG_AGO] as const]))))
}

export const lessThe = (ids: Ids, g: Gone): Ids => { const of = (k: 'd' | 'i' | 'p' | 't'): string[] => { const out = new Set(g[k]); return (ids[k] ?? []).filter((x) => !out.has(x)) }; return { ...ids, d: of('d'), i: of('i'), p: of('p'), t: of('t') } }

/** What the company has in it and is here is known from now on, also when here it is in another project since later: gone from here, somebody has taken it out. */
export async function keepIds(id: string, there: Readonly<Record<string, string>>, came: ReadonlySet<string>): Promise<void> {
  const s = await sharedOf(id); if (!s?.ids) return
  const here = new Set([...(await storedIssues() ?? []).map((x) => `i|${x.guid}`), ...(loadWork() ?? []).map((x) => `t|${x.created}`)]), of = (k: 'i' | 't'): string[] => [...new Set([...s.ids[k] ?? [], ...[...came].flatMap((x) => (x[0] === k && here.has(x) ? [x.slice(2)] : []))])].sort()
  await keepShared({ ...s, ids: { ...s.ids, i: of('i'), t: of('t') }, homes: { ...s.homes, ...there } })
}
/** Without what this browser was going to say, when it went on to a project that does not have it yet. */
export async function butOnItsWay(id: string, all: Gone, theirs: Gone): Promise<Gone> { if (!all.i.length && !all.t.length) return all; const way = await onItsWay(id), said = new Set([...theirs.i.map((x) => `i|${x}`), ...theirs.t.map((x) => `t|${x}`)]); return notOut(all, new Set([...way].filter((k) => !said.has(k)))) }
/** And what is here in another project since later than there. Null: there is none. */
export async function strayed(id: string, all: Gone, there: Readonly<Record<string, string>>, came: ReadonlySet<string>): Promise<Gone | null> {
  const m = await strays(id, there, came, loadPerson()), of = (k: 'i' | 't'): string[] => m.flatMap((x) => (x.k[0] === k ? [x.k.slice(2)] : []))
  return m.length ? joinGone(all, withMoved({ ...NONE, i: of('i'), t: of('t') }, m)) : null
}
