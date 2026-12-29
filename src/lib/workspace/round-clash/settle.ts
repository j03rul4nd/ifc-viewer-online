// ─── What a search for clashes does with the issues ──────────────────────────
// The side of ./follow that writes: the proposals go to the round, where the
// others are, and what is done without asking is what a round does without
// asking (round/prepare): open again what a round had resolved and, when the
// project asked to keep its issues up to date, resolve what is right for certain.

import { isOpen, ofToday, type Issue } from '../issues/model'
import { allIssues, changeIssues } from '../issues/store'
import { inStream, latestIn, type Project } from '../projects/model'
import { officialStreams } from '../projects/lines'
import { loadProjects } from '../projects/store'
import { autoReopen, decide, lastStatus, markDone } from '../round/issues'
import { changeRound, getRound } from '../round/store'
import type { IssueProposal, Round } from '../round/types'
import { proposeClashes, trailOf, withClashes, type Followed, type Seen, type Trail, type Twice } from './follow'
import { streamsOf } from './pairs'
import { keepClashRun, loadClashRun, loadSeen } from './store'
import type { ClashRun } from './types'

async function trailsOf(p: Project, streams: readonly string[]): Promise<Map<string, Trail>> {
  const out = new Map<string, Trail>()
  for (const s of streams) {
    const rounds: Round[] = []
    for (const d of inStream(p, s)) { const r = await getRound(d.id); if (r) rounds.push(r) }
    out.set(s, trailOf(rounds, latestIn(p, s)?.id ?? ''))
  }
  return out
}

/** What the searches before this one saw repeated. */
async function twiceOf(p: Project, streams: readonly string[], but: string): Promise<Twice[]> {
  const out: Twice[] = []
  for (const d of p.deliveries) {
    const run = d.id === but ? null : await loadClashRun(d.id), saw = run && await loadSeen(d.id)
    if (saw) for (const { stream, deliveryId } of run.sides) {
      const ids = new Set([...(saw.files.get(stream)?.times ?? [])].flatMap(([g, n]) => (n > 1 ? [g] : [])))
      if (ids.size && streams.includes(stream)) out.push({ stream, deliveryId, ids })
    }
  }
  return out
}

/** The issues about something that was lost, when all of it is there again in the versions that arrived. */
export function foundAgain(run: ClashRun, issues: readonly Issue[], crossed: Readonly<Record<string, string>>): Followed['proposals'] {
  const again = new Set((run.affected ?? []).flatMap((a) => a.again ?? [])); if (!again.size) return []
  return issues.flatMap((i) => {
    if (i.projectId !== run.projectId || !isOpen(i) || !i.lost?.length || !i.lost.every((l) => again.has(l.pair))) return []
    const pairs = i.lost.map((l) => l.pair), streams = streamsOf(pairs), els = i.elements.map((e) => e.g)
    return [{ at: run.affected!.map((a) => run.sides[a.d]?.deliveryId).find((id) => id === run.id || streams.some((s) => crossed[s] === id)) ?? run.id, p: { guid: i.guid, n: i.n, title: i.title, assignee: i.assignee, suggest: 'resolve' as const, left: 0, of: pairs.length, gone: 0, unknown: 0, now: els, before: els, clash: { with: Object.fromEntries(streams.map((s) => [s, crossed[s] ?? ''])) } } }]
  })
}

/** The ones that were looked at, and some of it is still missing. */
export function stillLost(run: ClashRun, issues: readonly Issue[], crossed: Readonly<Record<string, string>>): Followed['still'] {
  const seen = (run.affected ?? []).filter((a) => !a.failed); if (!seen.length) return []
  const again = new Set(seen.flatMap((a) => a.again ?? []))
  return issues.flatMap((i) => {
    if (i.projectId !== run.projectId || !isOpen(i) || !i.lost?.length) return []
    const pairs = i.lost.map((l) => l.pair), left = pairs.filter((x) => !again.has(x)).length, streams = streamsOf(pairs)
    // Of a version that was not crossed nothing is known.
    if (!left || !streams.every((s) => run.sides.some((x) => x.stream === s))) return []
    return streams.flatMap((s) => (crossed[s] ? [{ at: crossed[s], s: { guid: i.guid, left, of: pairs.length, with: Object.fromEntries(streams.map((x) => [x, crossed[x] ?? ''])) } }] : []))
  })
}

/** The run back, knowing the ids that changed. An old version, or one that is not the last any more, proposes nothing. */
export async function settleClashes(run: ClashRun, seen: Seen): Promise<ClashRun> {
  const p = loadProjects().find((x) => x.id === run.projectId), d = p?.deliveries.find((x) => x.id === run.id)
  const mine = (await allIssues()).filter((i) => i.projectId === run.projectId && ((i.clash && i.status !== 'closed') || (i.lost && isOpen(i))))
  if (!p || !d || !mine.length) return run
  const crossed = Object.fromEntries([...run.sides, ...run.notChecked.map((x) => x.side)].map((s) => [s.stream, s.deliveryId])), streams = officialStreams(p)
  if (streams.some((s) => latestIn(p, s)?.id !== crossed[s])) return run

  const about = [...new Set(mine.flatMap((i) => streamsOf(ofToday(i, p).clash?.pairs ?? [])))].filter((s) => streams.includes(s)), trails = await trailsOf(p, about), twice = await twiceOf(p, about, run.id)
  const propose = (issues: readonly Issue[]): Followed => { const f = proposeClashes({ project: p, delivery: d, run, issues, seen, trails, twice }); return { ...f, proposals: [...f.proposals, ...foundAgain(run, issues, crossed)], still: [...f.still, ...stillLost(run, issues, crossed)] } }
  let said = propose(mine)
  const label = new Map(p.deliveries.map((x) => [x.id, x.label])), sync = !!p.onDelivery?.sync, when = new Map(p.deliveries.map((x) => [x.id, x.at]))
  /** Resolved alone only if nobody has touched it since these versions arrived: another search is not another version. */
  const untouched = (i: Issue, x: IssueProposal): boolean => { const at = lastStatus(i)?.at ?? ''; return Object.values(x.clash!.with).some((id) => (when.get(id) ?? '') > at) }
  if (said.proposals.some(({ p: x }) => x.suggest === 'reopen' || (sync && x.suggest === 'resolve'))) {
    const at = new Date().toISOString()
    let next = said
    const ok = await changeIssues((l) => {
      next = propose(l)
      let issues = l
      for (const home of new Set(next.proposals.map((x) => x.at))) {
        const by = label.get(home) ?? '', here = { proposals: next.proposals.filter((x) => x.at === home).map((x) => x.p) } as Round
        const back = autoReopen(issues, here, by, at), done: string[] = []
        issues = back.issues
        if (sync) issues = issues.map((i) => { const x = here.proposals.find((y) => y.guid === i.guid && y.suggest === 'resolve' && untouched(i, y)), n = x ? decide(i, x, 'resolved', '', by, at) : i; if (n !== i) done.push(i.guid); return n })
        const marked = new Map(markDone(markDone(here, back.reopened, 'reopened', by, at), done, 'resolved', by, at).proposals.map((x) => [x.guid, x]))
        next = { ...next, proposals: next.proposals.map((x) => (x.at === home ? { at: home, p: marked.get(x.p.guid)! } : x)) }
      }
      return { issues }
    })
    if (ok) said = next
  }

  // One search answers for the last version of every discipline: none of them keeps an older answer.
  for (const s of streams) {
    const id = latestIn(p, s)!.id
    await changeRound(id, (r) => withClashes(r, said.proposals.filter((x) => x.at === id).map((x) => x.p), crossed, said.still.filter((x) => x.at === id).map((x) => x.s)))
  }
  if (!Object.keys(said.renamed).length) return run
  const known = { ...run, renamed: said.renamed }
  await keepClashRun(known)
  return known
}
