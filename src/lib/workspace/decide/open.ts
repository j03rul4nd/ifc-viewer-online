// ─── Everything a review needs, from where it is kept ────────────────────────
// Reads, and works nothing out: the round, the clashes and the ones of the
// version before, the rounds of the other disciplines, the issues and the log.
// Each one says when it could not be read, so an empty review is never an
// accident.

import { localDay, type Issue } from '../issues/model'
import { allIssues, issuesBlocked } from '../issues/store'
import { officialOf } from '../projects/lines'
import { previous, streamOf, type Delivery, type Project } from '../projects/model'
import { loadProjects } from '../projects/store'
import { trailOf, type Trail } from '../round-clash/follow'
import { loadClashRun, loadSeen } from '../round-clash/store'
import { sidesOf } from '../round-clash/run'
import type { ClashRun, ClashSide } from '../round-clash/types'
import { compareRuns } from '../round-clash/versions'
import { getMemory, getRound } from '../round/store'
import type { Round } from '../round/types'
import { contextOf } from './context'
import { logOf } from './log'
import type { Ctx } from './print'
import type { ReviewInput } from './review'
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

type Steps = Array<Pick<Round, 'id' | 'renamed' | 'gone' | 'model'>>
/** The rounds after `from` up to `to`. */
async function steps(p: Project, from: string, to: string): Promise<Steps> {
  const d = p.deliveries.find((x) => x.id === to), back = d ? [d, ...lineage(p, to)] : [], end = back.findIndex((x) => x.id === from), out: Steps = []
  for (const x of (end < 0 ? back : back.slice(0, end)).reverse()) { const r = await wayOf(x.id); if (r) out.push(r) }
  return out
}

const sidesIn = (r: ClashRun): ClashSide[] => [...r.sides, ...r.notChecked.map((x) => x.side)]

/**
 * What is known of the clashes of a version: its own search, or the one asked
 * for from another discipline when it crossed the very same versions. Four
 * disciplines that arrive together are one search and not four, and what was
 * found from one of them is not "nobody has looked" in the others.
 */
export async function runOf(p: Project, deliveryId: string): Promise<ClashRun | null> {
  const own = await loadClashRun(deliveryId), want = sidesOf(p, deliveryId).map((d) => d.id)
  const same = (r: ClashRun): boolean => { const has = sidesIn(r); return has.length === want.length && has.every((s) => want.includes(s.deliveryId)) }
  if (own && same(own)) return own
  for (const id of want) { const r = id === deliveryId ? null : await loadClashRun(id); if (r && same(r)) return r }
  return own
}

/** The search of the nearest version before this one in its chain: its own, or another where it was crossed. Never one with something newer than `run`. */
export async function runBefore(p: Project, run: ClashRun): Promise<ClashRun | null> {
  const now = new Map(sidesIn(run).map((s) => [officialOf(s.stream), s.deliveryId]))
  const earlier = (r: ClashRun): boolean => sidesIn(r).every((s) => { const id = now.get(officialOf(s.stream)); return !id || id === s.deliveryId || lineage(p, id).some((d) => d.id === s.deliveryId) })
  for (const d of lineage(p, run.id)) {
    const own = await loadClashRun(d.id)
    if (own) return own
    for (const x of [...p.deliveries].reverse()) { const r = x.id === run.id || x.id === d.id ? null : await loadClashRun(x.id); if (r && sidesIn(r).some((s) => s.deliveryId === d.id) && earlier(r)) return r }
  }
  return null
}

/** The clashes of a run against the ones of the version before. */
export async function trendOf(p: Project, run: ClashRun): Promise<ClashTrend> {
  const before = await runBefore(p, run)
  if (!before) return compareRuns(null, run, { seen: null, trails: new Map() })
  const trails = new Map<string, Trail>(), was = new Map(before.sides.map((s) => [officialOf(s.stream), s.deliveryId]))
  for (const s of [...run.sides, ...run.notChecked.map((x) => x.side)]) {
    const place = officialOf(s.stream), from = was.get(place)
    if (from && from !== s.deliveryId) trails.set(place, trailOf(await steps(p, from, s.deliveryId), s.deliveryId))
  }
  return compareRuns(before, run, { seen: await loadSeen(run.id), seenBefore: await loadSeen(before.id), trails })
}

/** For standing() and standings(). `run`: its clashes, whose other elements are followed in the rounds of their own disciplines. */
export async function contextFor(p: Project, d: Delivery, round: Round | null, run: ClashRun | null, issues?: readonly Issue[], today = localDay()): Promise<Ctx> {
  const own = officialOf(streamOf(d)), rounds = new Map<string, Round | null>()
  for (const s of [...(run?.sides ?? []), ...(run?.notChecked ?? []).map((x) => x.side)]) { const k = officialOf(s.stream); if (k !== own && !rounds.has(k)) rounds.set(k, await wayOf(s.deliveryId)) }
  return contextOf({ project: p, delivery: d, round, rounds, issues, today })
}

export type Opened =
  | { ok: true; input: ReviewInput; /** Lines of the log this version of the app cannot read: what they say does not hold here. */ unread: number }
  /** 'no-round': the version has to be compared first. 'blocked': this browser does not let us read what was decided, and a list without it would ask everything again. */
  | { ok: false; why: 'gone' | 'no-round' | 'blocked' }

/** All that reviewOf() and checkedOf() ask for. */
export async function openReview(projectId: string, deliveryId: string, today = localDay()): Promise<Opened> {
  const project = loadProjects().find((x) => x.id === projectId), delivery = project?.deliveries.find((x) => x.id === deliveryId)
  if (!project || !delivery) return { ok: false, why: 'gone' }
  const [round, clashes, issues, log] = [await getRound(deliveryId), await runOf(project, deliveryId), await allIssues(), await logOf(projectId)]
  if (!log.ok || issuesBlocked()) return { ok: false, why: 'blocked' }
  if (!round) return { ok: false, why: 'no-round' }
  const trend = clashes && await trendOf(project, clashes), ctx = await contextFor(project, delivery, round, clashes, issues, today)
  return { ok: true, input: { project, delivery, round, clashes, trend, issues, decisions: log.lines, today, ctx }, unread: log.unread }
}
