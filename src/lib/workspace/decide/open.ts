// ─── Everything a review needs, from where it is kept ────────────────────────
// Reads, and works nothing out: the round, the clashes and the ones of the
// version before, the rounds of the other disciplines, the issues and the log.
// Each one says when it could not be read, so an empty review is never an
// accident.

import { ofPresent } from '../round-affected/present'
import { builtIn } from '../round-built/check'
import { localDay, type Issue } from '../issues/model'
import { allIssues, issuesBlocked } from '../issues/store'
import { isOption, lineOf, official, officialOf } from '../projects/lines'
import { latestIn, previous, streamOf, type Delivery, type Project } from '../projects/model'
import { loadProjects } from '../projects/store'
import { parted, trailOf, upToDate, type Trail } from '../round-clash/follow'
import { loadClashRun, loadSeen } from '../round-clash/store'
import { isSiteOn } from '../../evidence/flag'
import type { Signs } from '../../evidence/seats'
import { movedSince, reseat, seatsToday } from '../round-clash/place'
import { crossed, isOfNow, sidesOf } from '../round-clash/run'
import type { ClashRun, ClashSide } from '../round-clash/types'
import { compareRuns } from '../round-clash/versions'
import { getMemory, getRound } from '../round/store'
import type { Round } from '../round/types'
import { backTo, contextOf } from './context'
import { decisionsOf, logOf } from './log'
import { turnBetween, type Ctx } from './print'
import type { ReviewInput } from './review'
import { ofItself } from './itself'
import { scopeRun } from './scope'
import type { ClashTrend } from './types'

/** The version before it and the ones before that, the nearest first: an option goes on in the version it was made from. */
function lineage(p: Project, id: string): Delivery[] {
  const out: Delivery[] = [], seen = new Set([id])
  for (let d = previous(p, id); d && !seen.has(d.id); d = previous(p, d.id)) { seen.add(d.id); out.push(d) }
  return out
}

/** What a copy remembers stands in for a round that is not here: enough to follow an id, and nothing else. */
async function wayOf(id: string): Promise<Round | null> {
  const r = await getRound(id), m = r ? null : await getMemory(id)
  return r ?? (m && ({ ...m, id, items: [], model: { failure: null, changes: [], guidRegenerated: false } } as unknown as Round))
}

/** The round of a version without what a search said of its issues before a model was put in another place. */
export async function roundNow(p: Project, id: string, read: Round | null = null): Promise<Round | null> {
  const r = read ?? await getRound(id)
  return r && isSiteOn() && (r.still?.length || r.proposals.some((x) => x.clash && !x.done)) && (await runOf(p, id))?.elsewhere ? upToDate(r, p, true) : r
}

type Steps = Array<Pick<Round, 'id' | 'renamed' | 'gone' | 'model'>>
/** The rounds after `from` up to `to`. */
async function steps(p: Project, from: string, to: string): Promise<Steps> {
  const d = p.deliveries.find((x) => x.id === to), back = d ? [d, ...lineage(p, to)] : [], end = back.findIndex((x) => x.id === from), out: Steps = []
  for (const x of (end < 0 ? back : back.slice(0, end)).reverse()) { const r = await wayOf(x.id); if (r) out.push(r) }
  return out
}


/** Where the models are moved to today. Nothing, and nothing opened, with the site off. */
const signsOf = async (p: Project, sides: readonly Delivery[]): Promise<Signs> => (isSiteOn() && sides.length > 1 ? (await import('../../evidence/seats')).signsNow(p, sides).catch(() => new Map()) : new Map())

/**
 * What is known of the clashes of a version: its own search, or the one asked
 * for from another discipline when it crossed the very same versions. Four
 * disciplines that arrive together are one search and not four, and what was
 * found from one of them is not "nobody has looked" in the others.
 */
export async function runOf(p: Project, deliveryId: string): Promise<ClashRun | null> {
  return ofPresent(await searchOf(p, deliveryId), p)
}
async function searchOf(p: Project, deliveryId: string): Promise<ClashRun | null> {
  const own = await loadClashRun(deliveryId), sides = sidesOf(p, deliveryId), want = sides.map((d) => d.id), signs = await signsOf(p, sides)
  if (own && isOfNow(own, want, signs)) return reseat(own, signs)
  let same = own && crossed(own, want) ? own : null
  for (const id of want) { const r = id === deliveryId ? null : await loadClashRun(id); if (r && isOfNow(r, want, signs)) return reseat(r, signs); if (r && crossed(r, want)) same ??= r }
  // These versions, and one of them is not where it was: of before, and nobody has looked at them as they are.
  const away = (r: ClashRun): ClashRun => { const today = seatsToday(r, signs); return { ...r, elsewhere: true, ...(today ? { today } : {}) } }
  if (same) return away(same)
  const d = own ? undefined : p.deliveries.find((x) => x.id === deliveryId)
  if (!d || latestIn(p, streamOf(d))?.id === d.id) return own && movedSince(own, want, signs) ? away(own) : own
  // Another version has come since: the last search it was part of, that nobody can repeat for it now.
  let last: ClashRun | null = null
  // What was looked for with an option speaks of the option.
  for (const x of isOption(streamOf(d)) ? p.deliveries : official(p)) { const r = x.id === d.id ? null : await loadClashRun(x.id); if (r?.sides.some((s) => s.deliveryId === d.id) && (!last || r.at > last.at)) last = r }
  return last
}

/**
 * The search before, whoever asked for it: the one of the pipes also crossed the
 * structure. It has an earlier version of this discipline, and of the others none
 * newer than the ones of now. The nearest version first; then the one that crossed
 * more of the same models, the one with the nearest versions of them, the last.
 */
export async function runBefore(p: Project, run: Pick<ClashRun, 'id' | 'sides'>, load: typeof loadClashRun = loadClashRun): Promise<ClashRun | null> {
  const back = new Map(lineage(p, run.id).map((d, i) => [d.id, i + 1])), own = officialOf(streamOf(p.deliveries.find((d) => d.id === run.id) ?? { stream: '' }))
  if (!back.size) return null
  const mine = new Map(run.sides.map((s) => { const m = new Map([[s.deliveryId, 0]]); lineage(p, s.deliveryId).forEach((d, i) => m.set(d.id, i + 1)); return [officialOf(s.stream), m] }))
  // A version that was deleted has no place in the list: what was searched before this one arrived is older than it.
  const here = new Set(p.deliveries.map((d) => d.id)), since = Date.parse(p.deliveries.find((d) => d.id === run.id)?.at ?? ''), was = (r: ClashRun, id: string): boolean => !here.has(id) && Date.parse(r.at) < since
  let best: { run: ClashRun; rank: number[] } | null = null
  for (const d of p.deliveries) {
    if (d.id === run.id) continue
    const r = await load(d.id), at = r?.sides.find((s) => officialOf(s.stream) === own), near = at && (back.get(at.deliveryId) ?? (r && was(r, at.deliveryId) ? back.size + 1 : undefined))
    if (!r || !near) continue
    let shared = 0, far = 0, newer = false
    for (const s of r.sides) { const m = mine.get(officialOf(s.stream)); if (!m) continue; const n = m.get(s.deliveryId); if (n !== undefined) { shared++; far += n } else if (was(r, s.deliveryId)) { shared++; far += m.size } else newer = true }
    if (newer) continue
    const rank = [near, -shared, far, -Date.parse(r.at)]
    if (!best || rank.some((v, i) => v < best!.rank[i] && rank.slice(0, i).every((x, k) => x === best!.rank[k]))) best = { run: r, rank }
  }
  return best?.run ?? null
}

/**
 * The clashes of a run against the ones of the version before: the one before
 * `of`, whose page it is. A search asked for by Structure says what came with the
 * new structure; read from Architecture, what came with its own last version is
 * still new, and "it was there before" would be of another version than the one said.
 * A first version has none before it: what the others brought is not said of it.
 */
export async function trendOf(p: Project, run: ClashRun, of: string = run.id): Promise<ClashTrend> {
  const kept = new Map<string, ClashRun | null>(), load: typeof loadClashRun = async (id) => { if (!kept.has(id)) kept.set(id, await loadClashRun(id)); return kept.get(id)! }
  const whose = run.sides.some((s) => s.deliveryId === of) ? of : run.id, before = await runBefore(p, { id: whose, sides: run.sides }, load)
  if (!before) return compareRuns(null, run, { seen: null, trails: new Map() })
  const t = compareRuns(before, run, { seen: await loadSeen(run.id), seenBefore: await loadSeen(before.id), trails: await trailsFrom(p, before, run) })
  return ofItself(run, t.counts.new ? await comeBack(p, run, before, t, load, whose) : t, whose, previous(p, whose)?.id)
}
async function trailsFrom(p: Project, before: ClashRun, run: ClashRun): Promise<Map<string, Trail>> {
  const trails = new Map<string, Trail>(), was = new Map(before.sides.map((s) => [officialOf(s.stream), s.deliveryId]))
  for (const s of [...run.sides, ...run.notChecked.map((x) => x.side)]) {
    const place = officialOf(s.stream), from = was.get(place)
    if (from && from !== s.deliveryId) trails.set(place, trailOf(await steps(p, from, s.deliveryId), s.deliveryId))
  }
  return trails
}
/** What is new against the version before may have been there in one before that: it is back, and not new. */
async function comeBack(p: Project, run: ClashRun, before: ClashRun, t: ClashTrend, load: typeof loadClashRun, whose: string): Promise<ClashTrend> {
  const key = (r: ClashRun, c: ClashRun['clashes'][number], now = (_: string, g: string): string => g): string => [c.a, c.b].map((e) => { const s = officialOf(r.sides[e.d]?.stream ?? ''); return `${s}|${e.g && now(s, e.g)}` }).sort().join('~')
  const own = officialOf(streamOf(p.deliveries.find((d) => d.id === whose) ?? { stream: '' })), labelOf = (r: ClashRun): string => r.sides.find((s) => officialOf(s.stream) === own)?.label ?? ''
  const left = new Map(t.now.flatMap((x, i) => (x.state === 'new' && run.clashes[i].a.g && run.clashes[i].b.g ? [[key(run, run.clashes[i]), i] as const] : []))), now = [...t.now], seen = new Set<string>(), looked = new Set(before.sides.map((s) => s.deliveryId))
  const counts = { ...t.counts }
  let whole = !before.cut && !before.notChecked.length
  for (let r: ClashRun | null = await runBefore(p, before, load); r && !seen.has(r.id); r = await runBefore(p, r, load)) {
    seen.add(r.id); r.sides.forEach((s) => looked.add(s.deliveryId))
    whole &&= !r.cut && !r.notChecked.length
    const trails = await trailsFrom(p, r, run), then = await trailsFrom(p, r, before), file = new Set(run.clashes.flatMap((c) => [c.a.g, c.b.g]))
    for (const c of r.clashes) {
      const k = key(r, c, (s, g) => (file.has(g) ? g : trails.get(s)?.now(g) ?? g)), i = left.get(k)
      if (i === undefined) continue
      left.delete(k)
      // It went only because one model moved before the other did: together again, it is the same one and nobody made it.
      const two = [c.a, c.b].map((e) => officialOf(r!.sides[e.d]?.stream ?? '')), way = (t: Map<string, Trail>): boolean => two[0] !== two[1] && parted(t.get(two[0])?.moved(), t.get(two[1])?.moved())
      if (way(then) && !way(trails)) { const a = run.clashes[i].depth; now[i] = { state: 'same', ...(a !== undefined && c.depth !== undefined ? { deeper: Math.round((a - c.depth) * 1000) / 1000 + 0 } : {}) }; counts.new--; counts.same++ }
      else now[i] = { ...now[i], back: labelOf(r) }
    }
  }
  // Every version that came before the ones of this search, of every discipline in it.
  const all = whole && run.sides.every((s) => lineage(p, s.deliveryId).every((d) => looked.has(d.id)))
  return { ...t, now, counts, against: { label: labelOf(before), ...(all ? { all: true as const } : {}) } }
}

/** For standing() and standings(). `run`: its clashes, whose other elements are followed in the rounds of their own disciplines. */
export async function contextFor(p: Project, d: Delivery, round: Round | null, run: ClashRun | null, issues?: readonly Issue[], today = localDay()): Promise<Ctx> {
  const own = officialOf(streamOf(d)), rounds = new Map<string, Round | null>()
  for (const s of [...(run?.sides ?? []), ...(run?.notChecked ?? []).map((x) => x.side)]) { const k = officialOf(s.stream); if (k !== own && !rounds.has(k)) rounds.set(k, await wayOf(s.deliveryId)) }
  // Of an option made from v1, what v2 did to the ids is in no round of its own.
  const line = p.deliveries.filter((x) => streamOf(x) === own), from = isOption(streamOf(d)) ? line.findIndex((x) => x.id === lineOf(p, streamOf(d))?.from) : -1
  const back = from < 0 ? undefined : backTo((await Promise.all(line.slice(from + 1).map((x) => getRound(x.id).catch(() => null)))).filter((r): r is Round => !!r))
  const ctx = contextOf({ project: p, delivery: d, round, rounds, issues, today, back })
  if (!run) return ctx
  // A building that turned as a whole: seen in everything two searches have in common, one accepted crossing says nothing.
  const turns = new Map<string, number>()
  for (const id of new Set((await decisionsOf(p.id)).flatMap((x) => (x.what === 'accept' && x.deliveryId !== d.id && x.prints.some((q) => q.k === 'clash') ? [x.deliveryId] : [])))) {
    const then = await loadClashRun(id), by = then && turnBetween(then, run, ctx.rename)
    if (by) turns.set(id, by)
  }
  return turns.size ? { ...ctx, turns } : ctx
}

export type Opened =
  | { ok: true; input: ReviewInput; /** Lines of the log this version of the app cannot read: what they say does not hold here. */ unread: number }
  /** 'no-round': the version has to be compared first. 'blocked': this browser does not let us read what was decided, and a list without it would ask everything again. */
  | { ok: false; why: 'gone' | 'no-round' | 'blocked' }

/** All that reviewOf() and checkedOf() ask for. */
export async function openReview(projectId: string, deliveryId: string, today = localDay()): Promise<Opened> {
  const project = loadProjects().find((x) => x.id === projectId), delivery = project?.deliveries.find((x) => x.id === deliveryId)
  if (!project || !delivery) return { ok: false, why: 'gone' }
  const [round, found, issues, log] = [await getRound(deliveryId), await runOf(project, deliveryId), await allIssues(), await logOf(projectId)]
  if (!log.ok || issuesBlocked()) return { ok: false, why: 'blocked' }
  if (!round) return { ok: false, why: 'no-round' }
  // Measured with a model in another place, it is of before: nobody is asked about it as if it were there.
  const clashes = found?.elsewhere ? null : found, trend = clashes && await trendOf(project, clashes, deliveryId), ctx = await contextFor(project, delivery, round, clashes, issues, today), own = clashes && scopeRun(clashes, trend, deliveryId)
  const built = isSiteOn() ? await builtIn(project, delivery).catch(() => 'blocked' as const) : null
  return { ok: true, input: { project, delivery, round, ...(built === 'blocked' ? { unbuilt: true as const } : built ? { built } : {}), clashes: own?.run ?? null, trend: own?.trend ?? null, ...(own?.others ? { others: own.others } : {}), ...(own?.unseen ? { unseen: true as const } : {}), ...(found?.elsewhere ? { elsewhere: true as const } : {}), issues, decisions: log.lines, today, ctx }, unread: log.unread }
}
