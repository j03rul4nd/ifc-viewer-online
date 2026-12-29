// A BCF comes in: what it would do is worked out and shown first, then it is done
// in one go, and one press leaves everything as it was.

import type { BcfTopic } from '../../../types'
import { fromTopic, type Element, type Issue } from '../issues/model'
import { issueBack } from '../projects/gate'
import { backAgain } from '../share/home'
import { loadProjects } from '../projects/store'
import { dropGone, readGone, type Gone } from '../work/bin'
import { changeIssues, getPictures, storedIssues } from '../issues/store'
import { asksOf, asWritten, cameBack, isNews, joinBack, pictureKey, timesOf, toKeep, type Back } from './back'
import type { Kept, Whole } from './kept'
import { printsOf, withPictures } from './pictures'
import { andKnown, andPictures, putRows, rowsOf, tidyBcf, type Row } from './store'
import { knownOf, undoImport, type Trace } from './undo'

export interface Came { name: string; version: string; topics: BcfTopic[]; kept: Kept[]; whole: Whole | null; /** Files inside that are too big to keep. */ left: Array<{ p: string; size: number }>; /** Files that no issue in it names: nobody would see them here, and they do not go out again. */ nobody?: string[]; /** Folders of issues that are cut in half: nothing of them is read. */ broken?: string[] }
export interface Returned { issue: Issue; topic: BcfTopic; back: Back }
/** Deleted here, and in the file. `row`: what its BCF had. */
export interface Deleted extends Returned { gone: Gone; row?: Row }
export interface Plan { fresh: BcfTopic[]; returned: Returned[]; /** They come in only if somebody says so (`askKey` with `GONE`). */ gone: Deleted[]; rows: ReadonlyMap<string, Row>; wholes: readonly Whole[]; /** Of the pictures of the file, by view. */ prints?: ReadonlyMap<string, string> }

/** `f`: a field, or the comment or the picture of a view (./back). */
export const GONE = 'gone'
export const askKey = (guid: string, f: string): string => `${guid}|${f}`
export const asksIn = (p: Plan): number => p.returned.reduce((n, r) => n + asksOf(r.back).length, 0)
/** The issues with something new that comes in by itself. */
export const newsIn = (p: Plan): Returned[] => p.returned.filter((r) => isNews(r.back))

export function planOf(c: Came, issues: readonly Issue[], rows: ReadonlyMap<string, Row>, wholes: readonly Whole[] = [], bin: readonly Gone[] = []): Plan {
  const here = new Map(issues.map((i) => [i.guid, i])), kept = new Map(c.kept.map((k) => [k.guid, k])), topics = [...new Map(c.topics.map((t) => [t.guid, t])).values()]
  // The same one deleted twice is there once, by its name in the bin.
  const gone = topics.flatMap((topic): Deleted[] => { const g = here.has(topic.guid) ? undefined : bin.find((x) => x.issue?.guid === topic.guid); if (!g?.issue) return []; const row = g.bcf?.rows.find((r) => r.guid === topic.guid); return [{ issue: g.issue, topic, back: cameBack(g.issue, topic, kept.get(topic.guid), row), gone: g, ...(row ? { row } : {}) }] }), off = new Set(gone.map((x) => x.topic.guid))
  return { rows, wholes, gone, fresh: topics.filter((t) => !here.has(t.guid) && !off.has(t.guid)), returned: topics.flatMap((topic) => { const issue = here.get(topic.guid); return issue ? [{ issue, topic, back: cameBack(issue, topic, kept.get(topic.guid), rows.get(topic.guid)) }] : [] }) }
}
/** Null: this browser did not let us read what is here. */
export async function plan(c: Came): Promise<Plan | null> {
  const issues = await storedIssues(); if (!issues) return null
  await tidyBcf(new Set(issues.map((i) => i.guid)))
  // Without what was kept it still comes in: what is different is asked.
  const got = await rowsOf(c.topics.map((t) => t.guid)); const p = planOf(c, issues, got?.rows ?? new Map(), got?.wholes, (await readGone().catch(() => null)) ?? []), prints = await printsOf(c.topics)
  await withPictures(p.returned, p.rows, prints); return { ...p, prints }
}

/** What is kept of each one from now on. `back`: the deleted ones that come in. */
export function rowsAfter(c: Came, p: Plan, back: readonly Deleted[] = []): Row[] {
  const kept = new Map(c.kept.map((k) => [k.guid, k])), old = new Set([...p.returned, ...back].filter((r) => r.back.old).map((r) => r.topic.guid)), its = new Map(back.map((r) => [r.topic.guid, r.row]))
  return [...p.fresh, ...[...p.returned, ...back].map((r) => r.topic)].map((t) => {
    const now = kept.get(t.guid), had = its.get(t.guid) ?? p.rows.get(t.guid), k = toKeep(had?.kept, now, old.has(t.guid)), moment = { at: timesOf(now).at, t }
    // One from before does not become the last thing both sides know.
    return { guid: t.guid, ...(k ? { kept: k } : {}), ...(had?.papers ? { papers: had.papers } : {}), ...(had?.copies ? { copies: had.copies } : {}), ...andPictures(had, t, p.prints ?? new Map()), known: old.has(t.guid) ? had?.known ?? [] : andKnown(had?.known ?? [], moment) }
  })
}

/** Without the new ones that somebody leaves out: nothing of them is kept, and another day they are new again. */
export function without(c: Came, p: Plan, off: ReadonlySet<string>): { came: Came; plan: Plan } {
  const out = new Set(p.fresh.flatMap((t) => (off.has(t.guid) ? [t.guid] : []))), stays = (x: { guid: string }): boolean => !out.has(x.guid)
  return out.size ? { came: { ...c, topics: c.topics.filter(stays), kept: c.kept.filter(stays) }, plan: { ...p, fresh: p.fresh.filter(stays) } } : { came: c, plan: p }
}

export type Done = { ok: false } | { ok: true; fresh: number; /** Deleted, and here again. */ back: number; changed: number; trace: Trace; /** The original could not be kept: they go out again with only what the app understands. */ bare: boolean; undo: () => Promise<boolean> }
export async function bring(c: Came, p: Plan, chosen: ReadonlySet<string>, by: string, projectId?: string, at = new Date().toISOString(), /** Of which model each piece is, and its name, where the file only says a GlobalId (./models). */ pieces?: (g: string) => Partial<Element> | undefined): Promise<Done> {
  const named = (i: Issue): Issue => (pieces && i.elements.some((e) => e.m === undefined && pieces(e.g)) ? { ...i, elements: i.elements.map((e) => (e.m === undefined ? { ...pieces(e.g), ...e } : e)) } : i)
  const pictures = Object.fromEntries(c.topics.flatMap((t) => t.viewpoints.flatMap((v) => (v.snapshotBase64 ? [[v.guid, v.snapshotBase64]] : [])))), back = new Map(p.returned.map((r) => [r.issue.guid, r])), again = p.gone.filter((r) => chosen.has(askKey(r.issue.guid, GONE))), rows = rowsAfter(c, p, again)
  const mine = (g: string): Set<string> => new Set([...chosen].flatMap((k) => (k.startsWith(`${g}|`) ? [k.slice(g.length + 1)] : []))), was = new Map<string, Issue>(), now = new Map<string, Issue>()
  const seen = await getPictures(p.returned.flatMap((r) => r.issue.viewpoints.map((v) => v.guid)))
  const other = new Set(p.returned.flatMap((r) => { const m = mine(r.issue.guid); return r.back.pictures.flatMap((x) => (m.has(pictureKey(x.guid)) ? [x.guid] : [])) }))
  const projects = new Set(loadProjects().map((x) => x.id)), ok = await changeIssues((l, next) => {
    was.clear(); now.clear(); const here = new Set(l.map((i) => i.guid))
    const joined = l.map((i) => {
      const r = back.get(i.guid); if (!r) return i
      // Somebody touched it while this was being looked at: it is compared again with how it is now.
      const b = i.updated === r.issue.updated ? r.back : { ...cameBack(i, r.topic, c.kept.find((k) => k.guid === i.guid), p.rows.get(i.guid)), pictures: r.back.pictures, shots: r.back.shots }, j = joinBack(i, r.topic, b, mine(i.guid), by, c.name, at)
      if (j === i) return i; const k = named(j); was.set(i.guid, i); now.set(i.guid, k); return k
    })
    const fresh = p.fresh.flatMap((t) => { if (here.has(t.guid)) return []; const i = fromTopic(t, next(), by, projectId || undefined, at), x: Issue = { ...named(i), comments: asWritten(i.comments, timesOf(c.kept.find((k) => k.guid === t.guid)).edited), events: [{ at, by, what: 'imported', to: c.name }] }; now.set(x.guid, x); return [x] })
    const taken = new Set(l.map((i) => i.n)), revived = again.flatMap((r) => {
      if (here.has(r.issue.guid)) return []
      // With its number, if nobody has it. Of a project that is gone, without one: in it nobody would see it.
      const { projectId: of, ...rest } = r.issue, old: Issue = { ...rest, n: taken.has(r.issue.n) ? next() : r.issue.n, ...(of && projects.has(of) ? { projectId: of } : {}) }, j = joinBack(old, r.topic, r.back, mine(old.guid), by, c.name, at), x = backAgain(j === old ? { ...old, updated: at, events: [...old.events, { at, by, what: 'imported' as const, to: c.name }] } : j, by)
      now.set(x.guid, x); return [x]
    })
    // The picture of a view that is here is the one of here, unless the other was chosen.
    return { issues: [...joined, ...fresh, ...revived], pictures: { ...Object.fromEntries(Object.entries(pictures).filter(([g]) => !seen[g] || other.has(g))), ...Object.assign({}, ...again.map((r) => r.gone.pictures ?? {})) as Record<string, string> } }
  })
  if (!ok) return { ok: false }
  const kept = await putRows(rows, [...(c.whole ? [c.whole] : []), ...again.flatMap((r) => r.gone.bcf?.wholes ?? [])]), revived = again.filter((r) => now.has(r.issue.guid)), fresh = now.size - was.size - revived.length
  // Where all was left as it was here, that was written down, and it is not news.
  const changed = p.returned.filter((r) => was.has(r.issue.guid) && (isNews(r.back) || mine(r.issue.guid).size)).length
  for (const r of revived) issueBack(r.issue, loadProjects().find((x) => x.id === r.issue.projectId)?.name, by)
  if (revived.length) await dropGone(revived.map((r) => r.gone.id))
  const trace: Trace = { id: `b-${crypto.randomUUID()}`, at, by, file: c.name, fresh, back: revived.length, changed, was: [...was.values()], now: [...now.values()], pictures: Object.fromEntries([...other].flatMap((g) => (seen[g] ? [[g, seen[g]]] : []))), wrote: rows.map((r) => r.guid), rows: rows.flatMap((r) => p.rows.get(r.guid) ?? []), wholes: [...p.wholes], knew: Object.fromEntries(rows.flatMap((r) => (now.has(r.guid) ? [] : [[r.guid, knownOf(r)]]))), gone: revived.map((r) => r.gone), papers: [], until: at }
  return { ok: true, fresh, back: revived.length, changed, trace, bare: !kept || c.kept.length < new Set(c.topics.map((t) => t.guid)).size, undo: async () => (await undoImport(trace)).ok }
}
