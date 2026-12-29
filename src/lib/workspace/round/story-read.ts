// ─── What a story is made of ─────────────────────────────────────────────────
// Reads what `storyOf` needs, all of it from this device: the rounds of the
// chain, the issues, the decisions, the searches for clashes. The models only
// where a round is not enough (ids made again, elements without a name of their
// own), and only the ones kept: no file is opened to tell a story.

import { decisionsOf } from '../decide/log'
import { runBefore, trendOf } from '../decide/open'
import { allIssues } from '../issues/store'
import { isOption, officialOf } from '../projects/lines'
import { streamOf, type Project } from '../projects/model'
import type { ModelSnapshot } from '../../compare/types'
import { loadClashRun } from '../round-clash/store'
import type { ClashRun } from '../round-clash/types'
import { matchElements } from './elements'
import { isStale } from './stale'
import { getRound, getSnapshot } from './store'
import { chainOf, hasNameless, speaksForAll, storyOf, type Story, type StoryInput } from './story'
import type { Round } from './types'

type Way = { now(g: string): string | null; was(g: string): string | null }
/** Of the last models that were opened: only ids, never the model. */
const counts = new Map<string, ReadonlyMap<string, number>>(), ways = new Map<string, Way>()
const MAX_KEPT = 24
/** Models opened for one story, the nearest to where it was pressed: beyond them there is a gap, and it is said. */
const MAX_OPENED = 12
function keep<T>(m: Map<string, T>, k: string, v: T): T { m.set(k, v); for (const x of m.keys()) { if (m.size <= MAX_KEPT) break; m.delete(x) } return v }

function tally(s: ModelSnapshot): ReadonlyMap<string, number> { const m = new Map<string, number>(); for (const e of s.elements) if (e.globalId) m.set(e.globalId, (m.get(e.globalId) ?? 0) + 1); return m }

/** Null when it was stopped. */
export async function readStory(o: { project: Project; stream: string; g: string; at: string; unseen?: true; making?: ReadonlySet<string>; signal?: AbortSignal }): Promise<Story | null> {
  const { project: p, signal } = o, chain = chainOf(p, o.stream), start = chain.findIndex((d) => d.id === o.at), rounds = new Map<string, Round>()
  for (const d of chain) { const r = await getRound(d.id); if (r) rounds.set(d.id, r); if (signal?.aborted) return null }

  // ── The models, where a round does not say it all ──
  const times = new Map<string, (g: string) => number>(), via = new Map<string, Way>()
  const doubt = chain.flatMap((d, i) => { if (!i) return []; const r = rounds.get(d.id), read = !!r && !r.model.failure && !isStale(p, r); return !read || !speaksForAll(r) || hasNameless(r) ? [{ i, match: read && !speaksForAll(r) }] : [] })
    .sort((a, b) => Math.abs(a.i - start) - Math.abs(b.i - start)).slice(0, MAX_OPENED)
  // Where it was pressed, when nobody has seen it there.
  if (o.unseen && start >= 0 && !counts.has(o.at)) { const s = await getSnapshot(o.at); if (s) keep(counts, o.at, tally(s)) }
  if (o.unseen) { const m = counts.get(o.at); if (m) times.set(o.at, (g) => m.get(g) ?? 0) }
  for (const { i, match } of doubt) {
    const two = [chain[i - 1].id, chain[i].id], key = two.join('>')
    const need = two.some((id) => !counts.has(id)) || (match && !ways.has(key)), snaps = need ? [await getSnapshot(two[0]), await getSnapshot(two[1])] : []
    if (signal?.aborted) return null
    snaps.forEach((s, k) => { if (s) keep(counts, two[k], tally(s)) })
    if (match && !ways.has(key) && snaps[0] && snaps[1]) {
      const els = matchElements({ before: snaps[0], after: snaps[1], failedBefore: new Set(), failsNow: new Set(), failure: null }), now = new Map<string, string>(), was = new Map<string, string>()
      for (const e of snaps[0].elements) { const x = e.globalId ? els.now(e.globalId) : null; if (x?.at === 'here' && x.ids.length === 1) now.set(e.globalId!, x.ids[0]) }
      for (const [a, b] of now) was.set(b, a)
      keep(ways, key, { now: (g) => now.get(g) ?? null, was: (g) => was.get(g) ?? null })
    }
    for (const id of two) { const m = counts.get(id); if (m) times.set(id, (g) => m.get(g) ?? 0) }
    const w = ways.get(key); if (w) via.set(chain[i].id, w)
  }

  const input: StoryInput = { ...o, rounds, times, ways: via, issues: await allIssues(), decisions: await decisionsOf(p.id), runs: [] }
  if (signal?.aborted) return null
  const first = storyOf(input)
  if (first.twice) return first

  // ── The searches it is in ──
  const names = new Set([o.g, ...first.ids.values()]), all: ClashRun[] = [], own = officialOf(o.stream)
  // An option is part of its own story, and not of the one of the version it competes with.
  for (const d of p.deliveries.filter((x) => !isOption(streamOf(x)) || streamOf(x) === o.stream)) { const r = await loadClashRun(d.id); if (signal?.aborted) return null; if (r?.sides.some((s) => officialOf(s.stream) === own)) all.push(r) }
  const about = (r: ClashRun): boolean => r.clashes.some((c) => [c.a, c.b].some((e) => names.has(e.g) && officialOf(r.sides[e.d]?.stream ?? '') === own))
  const runs: Array<StoryInput['runs'][number]> = []
  for (const run of all.sort((a, b) => a.at.localeCompare(b.at))) {
    const last = await runBefore(p, run)
    if (signal?.aborted) return null
    if (about(run) || (last && about(last))) runs.push({ run, before: last, trend: await trendOf(p, run) })
  }
  return runs.length ? storyOf({ ...input, runs }) : first
}
