// ─── What a round says about the issues of its project ───────────────────────
// Suggestions only. "Solve it" needs every element it was about to be here and
// right; one deleted or impossible to compare, and a person has to look. The one
// thing done alone is to open again what a round had closed too soon.

import { isOpen, ofToday, originStream, patchIssue, type Event, type Issue } from '../issues/model'
import { latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import { idsIn, renamed as pairAs, streamsOf } from '../round-clash/pairs'
import type { IssueProposal, Round, UnknownWhy } from './types'

/** GlobalIds kept to frame an issue in each version: more than a camera can show apart. */
export const MAX_FRAMED = 1000

/** What compute.ts knows about this version, asked by rule and element. */
export interface Verdict {
  /** Why the list of this rule proves nothing, or null. */
  blind(rule: string): UnknownWhy | null
  count(rule: string): number | null
  isProperty(rule: string): boolean
  /** `c`: the class it had when the issue was made, which is the one the check looked at. */
  element(rule: string, g: string, c: string): { state: 'fixed' | 'left' | 'gone' | 'unknown'; ids: string[] }
  key(rule: string, key: string): 'fixed' | 'left' | 'gone' | 'unknown'
  /** Of an issue that knows every element of its empty fields: what this one says in them now. */
  field(rule: string, keys: readonly string[], g: string): { state: 'fixed' | 'left' | 'gone' | 'unknown'; ids: string[] }
  /** The GlobalId an element of the version before has now; null when it is not sure. */
  follow(g: string): string | null
  isGone(g: string): boolean
  isHere(g: string): boolean
}

export const lastStatus = (i: Issue): Event | undefined => i.events.filter((e) => e.what === 'status').pop()
/** Resolved from a round, and nobody touched its status since. */
export const byRound = (i: Issue): boolean => { const e = lastStatus(i); return i.status === 'resolved' && e?.via === 'round' && e.to === 'resolved' }

export function proposeIssues(o: { project: Project; delivery: Delivery; issues: readonly Issue[]; verdict: Verdict; renamed: Readonly<Record<string, string>>; /** Seen deleted in a round before. */ gone?: readonly string[] }): { proposals: IssueProposal[]; renamed: Record<string, string>; gone: string[]; doubts: Record<string, number> } {
  const { project, delivery: d, verdict: v } = o, stream = streamOf(d), order = new Map(project.deliveries.map((x, n) => [x.id, n]))
  const at = order.get(d.id) ?? Infinity, renamed: Record<string, string> = {}, before = new Set(o.gone), lost = new Set<string>(), doubts: Record<string, number> = {}
  // Deleted now, or deleted earlier and still not back.
  const isGone = (g: string): boolean => v.isGone(g) || (before.has(g) && !v.isHere(g))
  // An old delivery says nothing about an issue of today.
  const newest = !project.deliveries.some((x, n) => n > at && streamOf(x) === stream)
  const proposals = o.issues.flatMap((x): IssueProposal[] => {
    const i = ofToday(x, project), from = i.origin
    if (i.projectId !== project.id || i.status === 'closed') return []
    if (!from && i.clash) {
      // Whether two models still clash is not in one file. Its elements are followed, and until somebody looks for clashes it is asked.
      const { pairs, versions } = i.clash, mine = idsIn(pairs, stream), streams = streamsOf(pairs)
      for (const g of mine) { const was = o.renamed[g] ?? g, now = v.follow(was) ?? was; if (now !== g) renamed[g] = now; if (isGone(was)) lost.add(was) }
      if (!newest || !isOpen(i) || !streams.includes(stream) || (versions ? versions[stream] === d.id : i.created >= d.at)) return []
      const others = Object.fromEntries(streams.filter((s) => s !== stream).map((s) => [s, latestIn(project, s)?.id ?? '']))
      return [{ guid: i.guid, n: i.n, title: i.title, assignee: i.assignee, suggest: 'ask', left: 0, of: pairs.length, gone: 0, unknown: pairs.length, now: [], before: [], clash: { with: others, why: { 'not-searched': pairs.length } } }]
    }
    if (!from || originStream(from, project) !== stream) return []
    const ids = new Map(i.elements.map((e) => [e.g, o.renamed[e.g] ?? e.g]))
    for (const [g, was] of ids) { const now = v.follow(was) ?? was; if (now !== g) renamed[g] = now; if (isGone(was)) lost.add(was) }
    if (!newest || from.checkKey !== d.checkKey || from.deliveryId === d.id || (order.get(from.deliveryId) ?? -1) > at) return []

    const classes = new Map(i.elements.map((e) => [ids.get(e.g)!, e.c ?? '']))
    // With all its elements written down, they decide; without them they are examples, and the field does.
    const keys = from.keys ?? [], each = !!from.all && v.isProperty(from.rule), states: string[] = each ? [] : keys.map((k) => v.key(from.rule, k))
    const now: string[] = [], was: string[] = [], late: string[] = []
    // Two exports later the same element can be twice in the issue, with its old id and the new one.
    for (const g of new Set(ids.values())) {
      const x = each ? v.field(from.rule, keys, g) : v.element(from.rule, g, classes.get(g) ?? '')
      ;(x.state === 'left' ? now : late).push(...x.ids); was.push(g)
      // The elements of an empty property are examples: the property decides.
      if (v.isProperty(from.rule) && !each) { if (!keys.length) states.push(x.state === 'left' ? 'left' : 'unknown') } else states.push(x.state === 'unknown' && lost.has(g) ? 'gone' : x.state)
    }
    // Made without its elements: that the rule finds nothing now does not say whether they are still there.
    if (!states.length) states.push('unknown')
    const n = (s: string): number => states.filter((x) => x === s).length, left = n('left'), gone = n('gone'), unknown = n('unknown')
    // While something still fails the issue is simply open: there is nothing to decide about the rest yet. But "5 of 12 left" would say that 7 are right.
    if (isOpen(i) && left && unknown) doubts[i.guid] = unknown
    const suggest = isOpen(i) ? (left ? null : gone || unknown ? 'ask' : 'resolve') : left && (lastStatus(i)?.at ?? '') < d.at ? 'reopen' : null
    if (!suggest) return []
    return [{ guid: i.guid, n: i.n, title: i.title, assignee: i.assignee, suggest, left, of: states.length, gone, unknown, now: [...now, ...late].slice(0, MAX_FRAMED), before: was.slice(0, MAX_FRAMED) }]
  })
  return { proposals, renamed, gone: [...lost], doubts }
}

/** Writes a person's answer in the issue. The same issue back when there is nothing to write: it was kept, closed, or somebody was faster. */
export function decide(issue: Issue, _p: IssueProposal, what: 'resolved' | 'reopened' | 'kept', by: string, label: string, at = new Date().toISOString()): Issue {
  if (what === 'resolved' && isOpen(issue)) return patchIssue(issue, { status: 'resolved' }, by || label, at, 'round')
  if (what === 'reopened' && issue.status === 'resolved') return patchIssue(issue, { status: 'open' }, by || label, at, 'round')
  return issue
}

/** Opens again the ones a round resolved and whose problem is back. What a person resolved is only suggested. */
export function autoReopen(issues: readonly Issue[], r: Round, label: string, at = new Date().toISOString()): { issues: Issue[]; reopened: string[] } {
  const back = new Map(r.proposals.filter((p) => p.suggest === 'reopen').map((p) => [p.guid, p])), reopened: string[] = []
  const out = issues.map((i) => {
    const p = back.get(i.guid)
    if (!p || !byRound(i)) return i
    reopened.push(i.guid)
    return decide(i, p, 'reopened', '', label, at)
  })
  return { issues: out, reopened }
}

/**
 * A version that is deleted takes with it what it had opened or resolved: the issue goes back to how it was.
 * Only while that is the last thing that happened to it. `now`: the version that is the last one then.
 */
export function withoutVersion(issues: readonly Issue[], p: Project, d: Delivery, now: string, at = new Date().toISOString()): Issue[] {
  const stream = streamOf(d)
  return issues.map((i) => {
    const said = i.events.filter((e) => e.what === 'status'), last = said[said.length - 1]
    if (i.projectId !== p.id || !last || last.via !== 'round' || last.by !== d.label || last.at < d.at || last.to !== i.status) return i
    if (!(i.clash ? streamsOf(ofToday(i, p).clash!.pairs).includes(stream) : i.origin && originStream(i.origin, p) === stream)) return i
    return patchIssue(i, { status: (said[said.length - 2]?.to as Issue['status'] | undefined) ?? 'open' }, now, at, 'round')
  })
}

/** Where what was said of a version goes on, when its choice does not stand: the option it was. */
export interface BackTo { deliveryId: string; label: string; stream: string }
/**
 * Another copy decided something else later, and the version that an option had become is not there. An issue
 * opened on it is of that option again: it is the same file. It is not lost, and it is not of the version that counts.
 */
export function ofItsOption(i: Issue, to: ReadonlyMap<string, BackTo>): Issue {
  const o = i.origin && to.get(i.origin.deliveryId), c = i.clash, crossed = Object.entries(c?.versions ?? {}).filter(([, id]) => to.has(id))
  if (!o && !crossed.length) return i
  return {
    ...i, ...(o ? { origin: { ...i.origin!, ...o } } : {}),
    ...(c && crossed.length ? { clash: crossed.reduce((x, [s, id]) => {
      const t = to.get(id)!, keys = (m: Record<string, string>, v: (y: string) => string): Record<string, string> => Object.fromEntries(Object.entries(m).map(([k, y]) => (k === s ? [t.stream, v(y)] : [k, y])))
      return { ...x, pairs: x.pairs.map((y) => pairAs(y, s, t.stream)), versions: keys(x.versions!, () => t.deliveryId), ...(x.placed ? { placed: keys(x.placed, (y) => y) } : {}) }
    }, c) } : {}),
  }
}

/** The answer kept next to the proposal, so the round remembers it. */
export const markDone = (r: Round, guids: Iterable<string>, what: 'resolved' | 'reopened' | 'kept', by: string, at = new Date().toISOString()): Round => {
  const set = new Set(guids)
  return set.size ? { ...r, proposals: r.proposals.map((p) => (set.has(p.guid) ? { ...p, done: { what, at, by } } : p)) } : r
}

/** A round made again keeps what was already decided and drawn in it. */
export function carryDecisions(old: Round | null, next: Round): Round {
  if (!old) return next
  if (old.sameProject && old.fromId === next.fromId) next = { ...next, sameProject: true }
  // What a search for clashes said is still so: the two files are the same.
  const same = old.fromId === next.fromId, { searched, still } = old, again = searched ? next.proposals.filter((p) => !p.clash) : next.proposals, stays = (p: IssueProposal): boolean => !!p.done || (!!searched && !!p.clash)
  const before = new Map(old.proposals.filter((p) => stays(p) || p.shots).map((p) => [p.guid, p])), have = new Set(again.map((p) => p.guid))
  const kept = again.map((p) => { const b = before.get(p.guid); return b ? { ...p, ...(b.done ? { done: b.done } : {}), ...(b.shots && same ? { shots: b.shots } : {}) } : p })
  return { ...next, ...(searched ? { searched, ...(still ? { still } : {}) } : {}), proposals: [...kept, ...[...before.values()].filter((p) => stays(p) && !have.has(p.guid))] }
}
