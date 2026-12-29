// ─── Versions of another building go to a project of their own ───────────────
// A file of another building saved in a project breaks its chain: nothing can be
// compared. This takes those versions out, with everything that is theirs, and
// can put them back exactly as they were.
//
// The versions change project in ONE write of the project list, and with it goes
// the record of the move (Project.split). Everything else — issues, rounds,
// files, clashes, what was published — is then put where its version is now, not
// where a list of steps says. So a step that fails loses nothing, any tab can
// finish it later, and going back is the same work the other way.

import { ensurePath, isInside, move, remove, children, type CdeState } from '../cde/model'
import { localCdeStore } from '../cde/store'
import { allIssues, changeIssues } from '../issues/store'
import type { ClashOrigin, Issue } from '../issues/model'
import { saveText } from '../keep/keep'
import { fileStem } from '../../requirements/iso-naming'
import { renamed } from '../round-clash/pairs'
import { asideId, dropClashRuns, loadClashRun, moveClashRun } from '../round-clash/store'
import { moveDecisions } from '../decide/log'
import { isOption, lineOf, lineParts, newOption, officialOf, optionsOf, relabel, tradeOf, type Line } from '../projects/lines'
import { loadPerson, moveEvents } from '../projects/gate'
import { homeOf as since } from '../share/home'
import { inCompany } from '../share/number'
import { createProject, inStream, latestIn, MAX_DELIVERIES, previous, sameFile, streamOf, type Delivery, type Project, type Split } from '../projects/model'
import { changeProjects, getFindings, keptFile, loadProjects } from '../projects/store'
import { isRealName, readFacts } from './facts'
import { outOfPlace, soundsMoreLike } from './buildings'
import { suggestName } from './intake'
import { makeRound, type Step } from './prepare'
import { isOtherModel, withCounts } from './stale'
import { changeRound, dropRoundBefore, forgetRound, getRound, getRoundBefore, getSnapshot, keepKnownIds, putRound, putRoundBefore } from './store'
import type { FileFacts, Round } from './types'

// ── Which ones go together ────────────────────────────────────────────────────

/** What the rounds say, as they are kept. One that was not compared is told by its name. */
async function strangers(project: Project, deliveryId: string): Promise<(d: Delivery) => boolean> {
  const d = project.deliveries.find((x) => x.id === deliveryId), chain = d ? inStream(project, streamOf(d)) : [], at = d ? chain.indexOf(d) : 0, others = new Set<string>()
  for (let i = 1; i < chain.length; i++) {
    const r = await getRound(chain[i].id), known = r?.fromId === chain[i - 1].id && (!r.model.failure || r.model.failure === 'other-model')
    if (known ? isOtherModel(r) : i > at && soundsMoreLike(chain[i], chain.slice(0, at), chain.slice(at, i))) others.add(chain[i].id)
  }
  return (x) => others.has(x.id)
}
/** The versions that would move, asked from the page of this one: it and the ones after it, or the ones before it when it is the first building again. */
export const versionsTogether = async (project: Project, deliveryId: string): Promise<Delivery[]> => outOfPlace(project, deliveryId, await strangers(project, deliveryId))

// ── The project list, before and after (pure) ─────────────────────────────────

const number = (d: Delivery): number => Number(/^v(\d+)$/.exec(d.label)?.[1] ?? 0)

/** Only the labels the app gave change: v1, v2… with no holes from the ones that left. */
const closeUp = (d: Delivery, gone: readonly Delivery[]): string => (number(d) ? `v${number(d) - gone.filter((x) => number(x) && number(x) < number(d)).length}` : d.label)

export interface Plan { from: string; ids: readonly string[]; to: { projectId: string; /** The chain of that project they go to. Without it, the one they are in. */ stream?: string } | { name: string }; at: string; belongs?: Pick<Split, 'issues' | 'work' | 'scenes'> }
export type Refused = 'gone' | 'alone' | 'twin' | 'no-room'

/** The options that go with these versions: the ones made from them, and all of them when nothing else is left in their chain. One that became a version that stays, stays. */
export function optionsWith(p: Project, moved: readonly Delivery[]): Delivery[] {
  const stream = moved[0] && streamOf(moved[0])
  if (stream === undefined || isOption(stream)) return []
  const ids = new Set(moved.map((d) => d.id)), whole = inStream(p, stream).every((d) => ids.has(d.id))
  const go = new Set(optionsOf(p, stream).filter((s) => { const l = lineOf(p, s); return l?.end?.as && p.deliveries.some((d) => d.id === l.end!.as) ? ids.has(l.end.as) : whole || (!!l?.from && ids.has(l.from)) }))
  return p.deliveries.filter((d) => go.has(streamOf(d)))
}
/** What each of them is called next to the versions they go with. */
function calledThere(options: readonly Delivery[], to: Project, home: string): Array<[string, string]> {
  const out: Array<[string, string]> = []
  for (const s of new Set(options.map(streamOf))) out.push([s, newOption({ ...to, lines: [...(to.lines ?? []), ...out.map(([, id]) => ({ id, at: '' }))] }, home, lineParts(s)!.tag)])
  return out
}
const renamedTo = (d: Delivery, names: ReadonlyMap<string, string>): Delivery => { const s = streamOf(d), to = names.get(s); return to === undefined || to === s ? d : { ...d, stream: to, label: relabel(d.label, s, to) } }
const withLines = <T extends Project>(p: T, lines: readonly Line[]): T => {
  if (lines.length === (p.lines?.length ?? 0) && lines.every((l, i) => l === p.lines![i])) return p
  if (lines.length) return { ...p, lines: [...lines] }
  const { lines: _, ...rest } = p; return rest as T
}
const linesOf = (p: Project, names: ReadonlyMap<string, string>): Line[] => (p.lines ?? []).flatMap((l) => (names.has(l.id) ? [{ ...l, id: names.get(l.id)! }] : []))
const others = (p: Project, names: ReadonlyMap<string, string>): Line[] => (p.lines ?? []).filter((l) => !names.has(l.id))

/** The list with the versions in their new project. The old list and why, when it cannot be. */
export function splitProjects(list: readonly Project[], o: Plan): { list: Project[]; split: Split | null; why?: Refused } {
  const no = (why: Refused): { list: Project[]; split: null; why: Refused } => ({ list: list as Project[], split: null, why })
  const from = list.find((p) => p.id === o.from), ids = new Set(o.ids), moved = from?.deliveries.filter((d) => ids.has(d.id)) ?? []
  if (!from || !moved.length || moved.length !== ids.size) return no('gone')
  const beside = optionsWith(from, moved)
  for (const d of beside) ids.add(d.id)
  // A project of their own is what they have already. To another one they can all go: this one stays, empty.
  if (ids.size === from.deliveries.length && 'name' in o.to) return no('alone')
  const stream = streamOf(moved[0]), made = 'name' in o.to, chosen = 'name' in o.to ? undefined : o.to.stream
  let next = [...list], to: Project
  if ('name' in o.to) {
    // Another discipline of the project says its own; the text is of the project's own chain.
    const [l, p] = createProject(list, { name: o.to.name, client: from.client, discipline: stream ? '' : from.discipline, check: from.check, minScore: from.minScore }, o.at)
    if (!p) return no('no-room')
    to = { ...p, ...(from.onDelivery ? { onDelivery: from.onDelivery } : {}), ...(from.prices ? { prices: from.prices } : {}) }
    next = l.map((x) => (x.id === p.id ? to : x))
  } else {
    const id = o.to.projectId, there = list.find((p) => p.id === id)
    if (!there || there.id === from.id) return no('gone')
    if (there.deliveries.length + ids.size > MAX_DELIVERIES) return no('no-room')
    if ([...moved, ...beside].some((d) => sameFile(there, d.sha256))) return no('twin')
    to = there
  }

  const chain = inStream(from, stream), after = chain.slice(chain.indexOf(moved[0])).filter((d) => !ids.has(d.id)), shifted = new Set(after.map((d) => d.id))
  const home = chosen ?? tradeOf(stream), options = calledThere(beside, to, home), names = new Map(options)
  const left = withCounts([from], { ...withLines(from, others(from, names)), updated: o.at, deliveries: from.deliveries.filter((d) => !ids.has(d.id)).map((d) => (shifted.has(d.id) ? { ...d, label: closeUp(d, moved) } : d)) })

  // By date among the ones already there: an old version never becomes the newest.
  // What was an option or a part there is the model of its discipline here.
  const joined = [...to.deliveries]
  for (const m of [...moved, ...beside]) {
    const d = names.has(streamOf(m)) ? renamedTo(m, names) : home === stream ? m : { ...m, stream: home, label: relabel(m.label, stream, home) }
    const at = joined.findIndex((x) => x.at > d.at); joined.splice(at < 0 ? joined.length : at, 0, d)
  }
  const line = joined.filter((d) => streamOf(d) === home), first = line.findIndex((d) => ids.has(d.id)), label = new Map<string, string>()
  let n = Math.max(0, ...line.slice(0, first).map(number))
  for (const d of line.slice(first)) label.set(d.id, number(d) ? `v${++n}` : d.label)
  const right = withCounts([from, to], { ...withLines(to, [...(to.lines ?? []), ...linesOf(from, names)]), updated: o.at, deliveries: joined.map((d) => (label.has(d.id) ? { ...d, label: label.get(d.id)! } : d)) })

  const was: Split['was'] = {}
  for (const [old, now] of [[from, left], [to, right]] as const) for (const d of old.deliveries) {
    if (ids.has(d.id) || shifted.has(d.id) || label.has(d.id) || previous(old, d.id)?.id !== previous(now, d.id)?.id) was[d.id] = { label: d.label, newIssues: d.newIssues, fixedIssues: d.fixedIssues, ...(d.recount ? { recount: true } : {}), ...(names.has(streamOf(d)) && ids.has(d.id) ? { stream: streamOf(d) } : ids.has(d.id) && home !== stream ? { stream } : {}) }
  }
  const split: Split = {
    from: from.id, to: to.id, ...(made ? { made: true } : {}), ...(home !== stream && chosen !== undefined ? { trade: home } : {}), ...(options.length ? { options } : {}), at: o.at, ids: [...moved, ...beside].map((d) => d.id),
    before: { from: from.deliveries.map((d) => d.id), to: to.deliveries.map((d) => d.id) }, updated: { from: from.updated, to: to.updated }, was, names: [from.name, to.name],
    ...(o.belongs?.issues?.length ? { issues: o.belongs.issues } : {}), ...(o.belongs?.work?.length ? { work: o.belongs.work } : {}), ...(o.belongs?.scenes?.length ? { scenes: o.belongs.scenes } : {}), todo: true,
  }
  return { list: next.map((p) => (p.id === from.id ? left : p.id === to.id ? { ...right, split } : p)), split }
}

/** The list with the versions in another discipline of their own project: a model of the architect that came in as the next one of the structure. */
export function retradeProjects(list: readonly Project[], projectId: string, moving: readonly string[], trade: string, at: string): { list: Project[]; split: Split | null } {
  const p = list.find((x) => x.id === projectId), ids = new Set(moving), moved = p?.deliveries.filter((d) => ids.has(d.id)) ?? [], stream = moved[0] && streamOf(moved[0])
  if (!p || !moved.length || moved.length !== ids.size || !trade || stream === trade) return { list: list as Project[], split: null }
  const beside = optionsWith(p, moved), options = calledThere(beside, p, trade), names = new Map(options)
  const chain = inStream(p, stream), shifted = new Set(chain.slice(chain.indexOf(moved[0])).filter((d) => !ids.has(d.id)).map((d) => d.id))
  const joined = p.deliveries.map((d) => (ids.has(d.id) ? { ...d, stream: trade, label: relabel(d.label, stream, trade) } : names.has(streamOf(d)) ? renamedTo(d, names) : shifted.has(d.id) ? { ...d, label: closeUp(d, moved) } : d))
  // By date among the ones already there, as when they go to another project.
  const line = joined.filter((d) => streamOf(d) === trade), first = line.findIndex((d) => ids.has(d.id)), label = new Map<string, string>()
  let n = Math.max(0, ...line.slice(0, first).map(number))
  for (const d of line.slice(first)) label.set(d.id, number(d) ? `v${++n}` : d.label)
  const next = withCounts([p], { ...withLines(p, [...others(p, names), ...linesOf(p, names)]), updated: at, deliveries: joined.map((d) => (label.has(d.id) ? { ...d, label: label.get(d.id)! } : d)) }), was: Split['was'] = {}
  for (const d of p.deliveries) if (ids.has(d.id) || names.has(streamOf(d)) || shifted.has(d.id) || label.has(d.id) || previous(p, d.id)?.id !== previous(next, d.id)?.id) was[d.id] = { label: d.label, newIssues: d.newIssues, fixedIssues: d.fixedIssues, ...(d.recount ? { recount: true } : {}), ...(ids.has(d.id) || names.has(streamOf(d)) ? { stream: streamOf(d) } : {}) }
  const all = p.deliveries.map((d) => d.id), split: Split = { from: p.id, to: p.id, trade, ...(options.length ? { options } : {}), at, ids: [...moved, ...beside].map((d) => d.id), before: { from: all, to: all }, updated: { from: p.updated, to: p.updated }, was, names: [p.name, p.name], todo: true }
  return { list: list.map((x) => (x.id === p.id ? { ...next, split } : x)), split }
}

export type NoUndo = 'gone' | 'changed' | 'no-room'
const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x))

/** Null when the last versions that came to this project can go back; why not, when they cannot. */
export function whyNoUndo(list: readonly Project[], projectId: string): Exclude<NoUndo, 'no-room'> | null {
  const to = list.find((p) => p.id === projectId), s = to?.split, from = s && list.find((p) => p.id === s.from)
  if (!to || !s || !from) return 'gone'
  const have = (p: Project): string[] => p.deliveries.map((d) => d.id)
  if (s.from === s.to) return sameSet(have(to), s.before.from) && s.ids.every((id) => to.deliveries.some((d) => d.id === id)) ? null : 'changed'
  // A version more or less in either of them, or the new project was given a name, prices… that would be lost.
  if (!sameSet(have(from), s.before.from.filter((x) => !s.ids.includes(x))) || !sameSet(have(to), [...s.before.to, ...s.ids]) || (s.made && to.updated !== s.at)) return 'changed'
  return null
}

/** The list as it was before the move. What a person changed in the first project meanwhile, or wrote on a version, stays. */
export function joinProjects(list: readonly Project[], projectId: string): Project[] {
  const to = list.find((p) => p.id === projectId)!, s = to.split!, all = new Map(list.flatMap((p) => p.deliveries.map((d) => [d.id, d])))
  const back = (ids: readonly string[]): Delivery[] => ids.map((id) => { const { recount: _, ...d } = all.get(id)!, w = s.was[id]; if (!w) return all.get(id)!; const { stream, ...was } = { ...d, ...w }; return stream ? { ...d, ...w } : was })
  // What was said of an option meanwhile goes back with it.
  const names = new Map((s.options ?? []).map(([was, now]) => [now, was])), moved = linesOf(to, names)
  return list.flatMap((p): Project[] => {
    if (s.from === s.to && p.id === s.to) { const { split: _, ...rest } = withLines(p, [...others(p, names), ...moved]); return [{ ...rest, updated: p.updated === s.at ? s.updated.from : p.updated, unsplit: { ...s, todo: true }, deliveries: back(s.before.from) }] }
    if (p.id === s.from) return [{ ...withLines(p, [...(p.lines ?? []), ...moved]), updated: p.updated === s.at ? s.updated.from : p.updated, unsplit: { ...s, todo: true }, deliveries: back(s.before.from) }]
    if (p.id !== s.to) return [p]
    if (s.made) return []
    const { split: _, ...rest } = withLines(p, others(p, names))
    return [{ ...rest, updated: p.updated === s.at ? s.updated.to : p.updated, deliveries: back(s.before.to) }]
  })
}

// ── Everything else, where its version is now ─────────────────────────────────

interface Home { p: Project; d: Delivery }
const homeOf = (id: string): Home | null => { for (const p of loadProjects()) { const d = p.deliveries.find((x) => x.id === id); if (d) return { p, d } } return null }
const exists = (id: string): boolean => loadProjects().some((p) => p.id === id)
/** Where they are now, by the first that is still somewhere. */
const placeOf = (s: Split): string => s.ids.map((id) => homeOf(id)?.p.id).find(Boolean) ?? (exists(s.to) ? s.to : s.from)
/** They are again where they were. */
const isBack = (s: Split): boolean => (s.from === s.to ? s.ids.every((id) => { const d = homeOf(id)?.d; return !d || streamOf(d) === (s.was[id]?.stream ?? '') }) : placeOf(s) !== s.to)
/** The new project was taken away: what was made in it meanwhile goes back too. */
const undone = (s: Split): boolean => !!s.made && !exists(s.to)

/** The same object when nothing in it is of that discipline: done twice, it is done once. */
function called(c: ClashOrigin, from: string, to: string): ClashOrigin {
  const pairs = c.pairs.map((x) => renamed(x, from, to))
  if (pairs.every((x, k) => x === c.pairs[k])) return c
  return { ...c, pairs, ...(c.versions ? { versions: Object.fromEntries(Object.entries(c.versions).map(([k, v]) => [k === from ? to : k, v])) } : {}) }
}
async function settleIssues(s: Split): Promise<boolean> {
  const ids = new Set(s.ids), listed = new Set(s.issues)
  const place = (i: Issue): Issue => {
    if (i.projectId !== s.from && i.projectId !== s.to) return i
    const o = i.origin, at = o && s.was[o.deliveryId] ? homeOf(o.deliveryId) : null
    const to = (o && ids.has(o.deliveryId) ? at : listed.has(i.guid) ? { p: { id: placeOf(s) } } : null)?.p.id ?? (undone(s) ? s.from : i.projectId)
    const label = at?.d.label ?? o?.label
    // Not `updated`: nothing was said about the issue, and in a copy the last word is still a person's.
    // A clash is of two models, called by their discipline: with the old name it would be looked for in the other model, and given up as removed.
    const from = o && s.was[o.deliveryId]?.stream, old = s.trade !== undefined && o && ids.has(o.deliveryId) ? (s.options?.some(([x]) => x === from) ? officialOf(from!) : from ?? '') : null, clash = i.clash && old !== null && at ? called(i.clash, ...(isBack(s) ? [s.trade!, old] : [old, s.trade!]) as [string, string]) : i.clash
    return to === i.projectId && label === o?.label && clash === i.clash ? i : { ...i, projectId: to, ...(to !== i.projectId && (inCompany(i.projectId) || inCompany(to)) ? { home: since(i, new Date().toISOString(), loadPerson()) } : {}), ...(o ? { origin: { ...o, label: label! } } : {}), ...(clash ? { clash } : {}) }
  }
  if (!(await allIssues()).some((i) => place(i) !== i)) return true
  return changeIssues((l) => ({ issues: l.map(place) }))
}

/** What was decided in a version is of that version, wherever it is. What was decided in one deleted since stays where it was. */
const settleDecisions = (s: Split): Promise<boolean> => moveDecisions([s.from, s.to], (x) => {
  const at = s.was[x.deliveryId] || s.ids.includes(x.deliveryId) ? homeOf(x.deliveryId) : null
  return at ? { projectId: at.p.id, stream: streamOf(at.d), label: at.d.label } : undone(s) && x.projectId === s.to ? { projectId: s.from } : null
}, officialOf)

/** `again`: rounds that have to be made with another version before. */
async function settleRounds(s: Split, again: Array<[string, string]>): Promise<boolean> {
  const issues = new Map((await allIssues()).map((i) => [i.guid, i.projectId])), back = isBack(s)
  let ok = true
  for (const [id, was] of Object.entries(s.was)) {
    const at = homeOf(id)
    if (!at) continue
    const { p, d } = at, prev = previous(p, id)?.id ?? null, r = await getRound(id), kept = await getRoundBefore(id)
    if (back && kept?.projectId === p.id && kept.fromId === prev) { if (await putRound(kept)) await dropRoundBefore(id); else ok = false; continue }
    const aside = async (): Promise<void> => { if (!back && r && !kept) await putRoundBefore(r) }
    if (r && r.fromId === prev) {
      const mine = (guid: string): boolean => !issues.has(guid) || issues.get(guid) === p.id
      const next = (x: Round): Round => ({ ...x, projectId: p.id, stream: streamOf(d), proposals: x.proposals.filter((q) => mine(q.guid)).map((q) => (q.done?.by === was.label && !back ? { ...q, done: { ...q.done, by: d.label } } : q)) })
      if (JSON.stringify([r.projectId, r.stream, r.proposals]) === JSON.stringify([p.id, streamOf(d), next(r).proposals])) continue
      await aside()
      if (!(await changeRound(id, next))) ok = false
    } else if (prev && !r && !d.recount) continue
    else {
      await aside()
      // What it said stays, out of date (./stale), until the two are compared: what was decided in it is not lost.
      if (prev) again.push([p.id, id])
      // A first version needs no file: what was found in it is kept.
      else if ((r && !(await forgetRound(id))) || !(await makeRound(p.id, id, { keptOnly: true }).catch(() => null))) ok = false
    }
    if (back) await dropRoundBefore(id)
  }
  // The last of each chain is the one a dropped file is recognised by.
  const here = streamOf(s.ids.map((id) => homeOf(id)?.d).find(Boolean) ?? {})
  for (const p of loadProjects()) if (p.id === s.from || p.id === s.to) { const last = latestIn(p, p.id === s.from ? s.was[s.ids[0]]?.stream ?? here : here); if (last) await keepKnownIds(last.id) }
  return ok
}

const folderName = (name: string): string => name.replace(/[\\/]/g, '-')

async function settleFiles(s: Split): Promise<boolean> {
  const state = await localCdeStore.load()
  if (!state) return true
  const others = new Set(loadProjects().filter((p) => p.id === s.from || p.id === s.to).flatMap((p) => p.deliveries.flatMap((d) => (s.ids.includes(d.id) ? [] : d.fileId ?? []))))
  let next: CdeState = state
  for (const id of s.ids) {
    const at = homeOf(id), n = at?.d.fileId ? next.nodes[at.d.fileId] : undefined, dir = n?.parent ? next.nodes[n.parent] : undefined
    if (!at || !n || dir?.kind !== 'folder' || dir.parent !== null || dir.name === folderName(at.p.name)) continue
    // Somebody may have put the file where they want it: only the folder of a project is left behind.
    if (!s.names.some((x) => folderName(x) === dir.name) && ![...others].some((f) => next.nodes[f] && isInside(next, f, dir.id))) continue
    const [ready, to] = ensurePath(next, null, [folderName(at.p.name)])
    next = move(ready, [n.id], to)
    if (undone(s) && dir.created >= s.at && !children(next, dir.id).length) [next] = remove(next, [dir.id])
  }
  if (next === state) return true
  await localCdeStore.save(next, state)
  tell('ifc:workspace-files')
  const saved = await localCdeStore.load()
  return s.ids.every((id) => { const f = homeOf(id)?.d.fileId; return !f || saved?.nodes[f]?.parent === next.nodes[f]?.parent })
}

const tell = (event: string): void => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(event)) }
type Row = Record<string, unknown> & { projectId?: string }
/** One of the lists kept as plain JSON. Only the rows that change are touched. */
function relist(key: string, event: string, f: (x: Row) => Row): boolean {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!Array.isArray(list)) return true
    const next = list.map((x) => (x && typeof x === 'object' ? f(x as Row) : x))
    if (next.every((x, i) => x === list[i])) return true
    saveText(key, JSON.stringify(next))
  } catch { return false }
  tell(event)
  return true
}
function settleLists(s: Split): boolean {
  const here = placeOf(s), gone = undone(s)
  const to = (x: Row, listed: boolean): Row => { const at = x.projectId !== s.from && x.projectId !== s.to ? x.projectId : listed ? here : gone ? s.from : x.projectId; return at === x.projectId ? x : { ...x, projectId: at } }
  const work = relist('ifc:workspace-work:v1', 'ifc:workspace-work', (x) => to(x, !!s.work?.includes(x.n as number)))
  const scenes = relist('ifc:workspace-file-scenes:v1', 'ifc:workspace-scenes', (x) => to(x, !!s.scenes?.includes(x.id as string)))
  // The page of a client shows the project somebody chose for it. It only changes when that one is taken away.
  const pages = !gone || relist('ifc:client-pages:v1', 'client-pages:changed', (x) => to(x, false))
  return work && scenes && pages
}

/** A search for clashes stays while all its sides are in one project. If not, it is put aside: it crossed two buildings. */
async function settleClashes(s: Split): Promise<boolean> {
  let ok = true
  for (const id of new Set([...s.before.from, ...s.before.to])) {
    const at = homeOf(id), run = at && await loadClashRun(id), aside = at && await loadClashRun(asideId(id))
    if (!at) continue
    const apart = (r: NonNullable<typeof run>): boolean => r.sides.some((x) => { const h = homeOf(x.deliveryId); return !!h && h.p.id !== at.p.id })
    // Taken back: the one from before the move, and not what was searched meanwhile without the others.
    if (run && aside && isBack(s) && !apart(aside)) { if (!(await moveClashRun(aside, id))) ok = false; continue }
    if (run && apart(run)) { if (!(await moveClashRun(run, asideId(id)))) await dropClashRuns([id]); continue }
    if (!run && aside && !apart(aside)) { if (!(await moveClashRun(aside, id))) ok = false; continue }
    if (!run) continue
    const next = { ...run, projectId: at.p.id, sides: run.sides.map((x) => { const h = homeOf(x.deliveryId)?.d; return { ...x, label: h?.label ?? x.label, ...(h && s.trade !== undefined ? { stream: streamOf(h) } : {}) } }) }
    if (JSON.stringify([run.projectId, run.sides]) !== JSON.stringify([next.projectId, next.sides]) && !(await moveClashRun(next, id))) ok = false
  }
  return ok
}

// ── One at a time ─────────────────────────────────────────────────────────────

let last: Promise<unknown> = Promise.resolve()
/** Never two moves at once, in this tab or in another. */
function alone<T>(f: () => Promise<T>): Promise<T> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks, run = (): Promise<T> => (locks ? (locks.request('ifc-workspace-separate', f) as Promise<T>) : f())
  const next = last.then(run, run)
  last = next.catch(() => undefined)
  return next
}

/** Puts everything in its place and, when all of it could be saved, closes the record. */
async function settle(s: Split, again: Array<[string, string]>): Promise<boolean> {
  // The issues and the decisions go first: the rounds look at them.
  const done: boolean[] = []
  for (const f of [() => settleIssues(s), () => settleDecisions(s), () => settleRounds(s, again), () => Promise.resolve(moveEvents((id) => (s.was[id] ? homeOf(id) : null))), () => settleFiles(s), () => Promise.resolve(settleLists(s)), () => settleClashes(s)]) done.push(await f().catch(() => false))
  if (done.includes(false)) return false
  const close = (p: Project): Project => {
    if (p.split?.todo && p.split.at === s.at) { const { todo: _, ...split } = p.split; return { ...p, split } }
    if (p.unsplit?.at === s.at) { const { unsplit: _, ...rest } = p; return rest }
    return p
  }
  return changeProjects((l) => l.map(close))
}

export interface SeparateOptions {
  /** An existing project to go to. Without it, one is made for them. */
  to?: string
  /** The chain of that project: a model of the structure does not become the next one of the architect. */
  stream?: string
  /** The versions that go, when a person has said which. Without it, the ones that are of the same building. */
  ids?: readonly string[]
  /** The name of the new project, when a person wrote it. */
  name?: string
  /** What the file says, when it has just been read: gives the new project its name. */
  facts?: Pick<FileFacts, 'fileName' | 'projectName'>
  /** Until the versions change project; from then on it goes to the end. */
  signal?: AbortSignal
  onStep?: (s: Step, pct: number) => void
  /** Makes the round of a version that has another one before it now. Here and now when it is not given: it may have to open files. */
  remake?: (projectId: string, deliveryId: string) => void | Promise<unknown>
}
export type Separated =
  /** `done`: false when some of it could not be saved yet. Nothing is lost, and finishSeparation() ends it. */
  | { ok: true; projectId: string; /** The one asked about, or the first that moved when that one was in its place. */ deliveryId: string; label: string; ids: string[]; /** Where the one asked about is now. */ home: string; done: boolean }
  | { ok: false; why: Refused | 'stopped' }

const remakeAll = async (again: ReadonlyArray<[string, string]>, o: Pick<SeparateOptions, 'remake' | 'onStep'>): Promise<void> => {
  // One that cannot be made stays without a round, and its page offers to prepare it.
  for (const [p, d] of again) try { await (o.remake ? o.remake(p, d) : makeRound(p, d, { onStep: o.onStep })) } catch { /* said on its page */ }
}
const answer = (s: Split, asked: string, done: boolean): Separated => { const id = s.ids.includes(asked) ? asked : s.ids[0]; return { ok: true, projectId: s.to, deliveryId: id, label: homeOf(id)?.d.label ?? '', ids: s.ids, home: homeOf(asked)?.p.id ?? s.to, done } }

/** What a file says of itself, from the first of these that is still kept. */
async function factsOf(moved: readonly Delivery[]): Promise<Pick<FileFacts, 'fileName' | 'projectName'>> {
  for (const d of moved) {
    const blob = (await keptFile(d.fileId)) ? await localCdeStore.getBlob(d.fileId!) : null
    if (blob) return readFacts({ name: d.fileName, bytes: new Uint8Array(await blob.arrayBuffer()), sha256: d.sha256 })
  }
  return { fileName: moved[0].fileName, projectName: '' }
}
const plain = (s: string): string => s.trim().replace(/\s+/g, ' ').toLowerCase()
/** What the file calls the project, or its code, or its whole name. Never the name of a project that is already there. */
export function nameFor(f: Pick<FileFacts, 'fileName' | 'projectName'>, projects: readonly Project[]): string {
  const taken = new Set(projects.map((p) => plain(p.name))), stem = fileStem(f.fileName), free = (n: string): boolean => isRealName(n) && !taken.has(plain(n))
  const said = [suggestName(f), suggestName({ fileName: f.fileName, projectName: '' }), stem].find(free)
  if (said) return said
  const base = isRealName(stem) ? stem : f.fileName
  for (let n = 2; ; n++) if (free(`${base} (${n})`)) return `${base} (${n})`
}

/** Issues, tasks and scenes of the project that do not name a version, when all they are about is in the ones that go. */
async function belongings(from: Project, moved: readonly Delivery[]): Promise<Pick<Split, 'issues' | 'work' | 'scenes'>> {
  const go = new Set(moved.map((d) => d.id)), stay = from.deliveries.filter((d) => !go.has(d.id))
  const loose = (await allIssues()).filter((i) => i.projectId === from.id && i.elements.length > 0 && !(i.origin && from.deliveries.some((d) => d.id === i.origin!.deliveryId)))
  let issues: string[] = []
  if (loose.length) {
    const elements = async (list: readonly Delivery[], models: readonly Delivery[]): Promise<Set<string>> => {
      const out = new Set<string>()
      for (const d of list) for (const f of (await getFindings(d.id)) ?? []) if (f.g) out.add(f.g)
      for (const d of models) for (const e of (await getSnapshot(d.id))?.elements ?? []) if (e.globalId) out.add(e.globalId)
      return out
    }
    const lasts = [...new Set(stay.map(streamOf))].map((x) => stay.filter((d) => streamOf(d) === x).pop()!)
    const theirs = await elements(moved, moved), ours = await elements(stay, lasts)
    issues = loose.filter((i) => i.elements.every((e) => theirs.has(e.g) && !ours.has(e.g))).map((i) => i.guid)
  }
  const files = new Set(moved.flatMap((d) => d.fileId ?? [])), kept = new Set(stay.flatMap((d) => d.fileId ?? []))
  const about = (ids: readonly unknown[]): boolean => ids.some((x) => files.has(x as string)) && !ids.some((x) => kept.has(x as string))
  const rows = (key: string): Row[] => { try { const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is Row => (x as Row | null)?.projectId === from.id) : [] } catch { return [] } }
  const ids = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  return {
    issues,
    work: rows('ifc:workspace-work:v1').filter((w) => typeof w.n === 'number' && about(ids(w.links).flatMap((l) => ((l as { type?: string } | null)?.type === 'file' ? [(l as { id?: unknown }).id] : [])))).map((w) => w.n as number),
    scenes: rows('ifc:workspace-file-scenes:v1').filter((x) => typeof x.id === 'string' && about(ids(x.fileIds))).map((x) => x.id as string),
  }
}

/**
 * Takes a version, and the ones after it that are of the same building, to a
 * project of their own. Asked about the first building when it came back after
 * another one, it takes that other one. Asked again for one that is already out, it finishes
 * what was left. Never throws for what cannot be saved: it says so.
 */
export async function separate(projectId: string, deliveryId: string, o: SeparateOptions = {}): Promise<Separated> {
  const again: Array<[string, string]> = []
  const r = await alone(async (): Promise<Separated> => {
    for (;;) {
      if (o.signal?.aborted) return { ok: false, why: 'stopped' }
      const list = loadProjects(), from = list.find((p) => p.id === projectId), there = homeOf(deliveryId)
      if (there?.p.split?.from === projectId && there.p.split.to !== projectId && there.p.split.ids.includes(deliveryId)) return answer(there.p.split, deliveryId, !there.p.split.todo || await settle(there.p.split, again))
      if (!from || there?.p.id !== projectId) return { ok: false, why: 'gone' }
      const moved = o.ids ? from.deliveries.filter((d) => o.ids!.includes(d.id)) : await versionsTogether(from, deliveryId)
      if (!moved.length) return { ok: false, why: 'gone' }
      const stream = streamOf(moved[0]), chain = inStream(from, stream).map((d) => d.id).join()
      const name = o.to ? '' : o.name?.trim() || nameFor(o.facts && moved[0].id === deliveryId ? o.facts : await factsOf(moved), list), belongs = await belongings(from, [...moved, ...optionsWith(from, moved)])
      if (o.signal?.aborted) return { ok: false, why: 'stopped' }
      const plan: Plan = { from: projectId, ids: moved.map((d) => d.id), to: o.to ? { projectId: o.to, ...(o.stream !== undefined ? { stream: o.stream } : {}) } : { name }, at: new Date().toISOString(), belongs }, dry = splitProjects(list, plan)
      if (!dry.split) return { ok: false, why: dry.why ?? 'gone' }
      // Copied before anything moves: a page that shows one of them compares it again as soon as the list changes.
      const copies = Object.keys(dry.split.was)
      for (const id of copies) { const x = await getRound(id); if (x) await putRoundBefore(x); else await dropRoundBefore(id) }
      const drop = async (): Promise<void> => { for (const id of copies) await dropRoundBefore(id) }
      const out: { split: Split | null; why?: Refused | 'again' } = { split: null }
      const saved = changeProjects((l) => {
        const now = l.find((p) => p.id === projectId)
        // Another tab was faster: with another list, others may go together.
        if (now && inStream(now, stream).map((d) => d.id).join() !== chain) { out.why = 'again'; return l }
        const x = splitProjects(l, plan)
        out.split = x.split; out.why = x.why
        return x.list
      })
      if (!saved) { await drop(); return { ok: false, why: 'no-room' } }
      if (out.why === 'again') { await drop(); continue }
      const s = out.split
      if (!s) { await drop(); return { ok: false, why: out.why ?? 'gone' } }
      return answer(s, deliveryId, await settle(s, again))
    }
  })
  await remakeAll(again, o)
  return r
}

/** Takes a version, and the ones after it of the same model, to another discipline of its project. Taken back like any other move, with undoSeparate(). */
export async function retrade(projectId: string, deliveryId: string, trade: string, o: Pick<SeparateOptions, 'remake' | 'onStep'> = {}): Promise<Separated> {
  const again: Array<[string, string]> = []
  const r = await alone(async (): Promise<Separated> => {
    const p = loadProjects().find((x) => x.id === projectId)
    if (!p || !p.deliveries.some((d) => d.id === deliveryId)) return { ok: false, why: 'gone' }
    // A move that was cut short is ended before its record is written over.
    if (p.split?.todo && !(await settle(p.split, again))) return { ok: false, why: 'no-room' }
    const ids = (await versionsTogether(p, deliveryId)).map((d) => d.id), at = new Date().toISOString(), dry = retradeProjects(loadProjects(), projectId, ids, trade, at)
    if (!dry.split) return { ok: false, why: 'gone' }
    for (const id of Object.keys(dry.split.was)) { const x = await getRound(id); if (x) await putRoundBefore(x); else await dropRoundBefore(id) }
    const out: { split: Split | null } = { split: null }
    if (!changeProjects((l) => { const x = retradeProjects(l, projectId, ids, trade, at); out.split = x.split; return x.list })) return { ok: false, why: 'no-room' }
    return out.split ? answer(out.split, deliveryId, await settle(out.split, again)) : { ok: false, why: 'gone' }
  })
  await remakeAll(again, o)
  return r
}

/** Ends what was cut short, in a project the versions went to or came back to. True when there is nothing left to do. */
export async function finishSeparation(projectId: string, o: Pick<SeparateOptions, 'remake' | 'onStep'> = {}): Promise<boolean> {
  const again: Array<[string, string]> = []
  const ok = await alone(async () => {
    const p = loadProjects().find((x) => x.id === projectId), s = p?.unsplit ?? (p?.split?.todo ? p.split : undefined)
    return !s || settle(s, again)
  })
  await remakeAll(again, o)
  return ok
}

export type Undone = { ok: true; projectId: string; deliveryId: string; done: boolean } | { ok: false; why: NoUndo }

/** Puts the last versions that came to this project back where they were. Refused when a version was added to either project, or the new one was edited: it would be lost. */
export async function undoSeparate(projectId: string, o: Pick<SeparateOptions, 'remake' | 'onStep'> = {}): Promise<Undone> {
  const again: Array<[string, string]> = []
  const r = await alone(async (): Promise<Undone> => {
    const out: { why: NoUndo | null; split?: Split } = { why: null }
    const saved = changeProjects((l) => { out.why = whyNoUndo(l, projectId); if (out.why) return l; out.split = l.find((p) => p.id === projectId)!.split; return joinProjects(l, projectId) }), s = out.split
    if (!saved) return { ok: false, why: 'no-room' }
    if (!s) return { ok: false, why: out.why ?? 'gone' }
    return { ok: true, projectId: s.from, deliveryId: s.ids[0], done: await settle(s, again) }
  })
  await remakeAll(again, o)
  return r
}
