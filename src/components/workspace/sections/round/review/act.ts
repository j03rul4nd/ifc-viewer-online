// What a person decides, written where it belongs, and how to take it back.
// Nothing here moves the screen: it says if it was saved, and what to undo.

import { decide, undoDecision } from '../../../../../lib/workspace/decide/log'
import { familyOf, printOfClash } from '../../../../../lib/workspace/decide/print'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { Decision, ProblemPrint, ReviewAction, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { addView, fromRule, isOpen, newIssue, patchIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { allIssues, changeIssues } from '../../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { emptyProperty, isRequirement, streamOf, type StoredIssue } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import type { ClashCause } from '../../../../../lib/workspace/round-clash/types'
import { personKey, people } from '../../../../../lib/workspace/round-send/send'
import type { IssueProposal } from '../../../../../lib/workspace/round/types'
import { elementsOf, originOf } from '../clash/view'
import { settle, undo as undoProposal } from '../decisions'

/** How to leave it as it was. */
export type Back = { log: string; issue?: { guid: string; /** Made for this: it goes. If not, whose it was. */ made: true; who: string } | { guid: string; made: false; who: string; was: Pick<Issue, 'assignee' | 'due'> } } | { proposal: IssueProposal }
export interface Done { id: string; what: ReviewAction; back: Back; /** To whom, until when. */ who?: string; day?: string; n?: number }
/** `null`: it was not saved, and nothing changed. */
export type Result = Done | null

const groupOf = (i: ReviewItem, input: ReviewInput): Decision['group'] => {
  if (i.about === 'cause') { const c = input.clashes!.causes[i.cause!]; return { kind: 'cause', family: familyOf(c, input.clashes!), cause: c.kind } }
  return i.rule ? { kind: 'rule', rule: i.rule } : undefined
}
const draft = (i: ReviewItem, input: ReviewInput, by: string): Omit<Parameters<typeof decide>[0][number], 'what'> => {
  const { delivery: d } = input, group = groupOf(i, input)
  return { projectId: input.project.id, stream: streamOf(d), deliveryId: d.id, label: d.label, by, prints: i.prints, ...(group ? { group } : {}) }
}

export async function accept(i: ReviewItem, input: ReviewInput, by: string, why: string): Promise<Result> {
  const made = await decide([{ ...draft(i, input, by), what: 'accept', why: why.trim() }])
  return made && { id: i.id, what: 'accept', back: { log: made[0].id } }
}
/** `day` absent: until the next version. */
export async function later(i: ReviewItem, input: ReviewInput, by: string, day?: string): Promise<Result> {
  const made = await decide([{ ...draft(i, input, by), what: 'later', ...(day ? { day } : {}) }])
  return made && { id: i.id, what: 'later', back: { log: made[0].id }, ...(day ? { day } : {}) }
}

/** Only the crossings that are in this decision: the others of its cause may be accepted. */
export function partOf(i: ReviewItem, input: ReviewInput): ClashCause {
  const run = input.clashes!, cause = run.causes[i.cause!]
  if (cause.clashes.length === i.size) return cause
  const mine = new Set(i.prints.map((p) => JSON.stringify(p))), clashes = cause.clashes.filter((k) => mine.has(JSON.stringify(printOfClash(run, k))))
  return clashes.length ? { ...cause, clashes, show: clashes.includes(cause.show) ? cause.show : clashes[0] } : cause
}
/** The findings this decision is about, as they were checked; from its prints when the list is not here any more. */
async function findingsOf(i: ReviewItem, input: ReviewInput): Promise<StoredIssue[]> {
  const ids = new Set(i.prints.flatMap((p) => (p.k === 'problem' && p.g) || [])), props = new Set(i.prints.flatMap((p) => (p.k === 'problem' && emptyProperty({ m: `${p.m}` })) || []))
  const all = ((await getFindings(input.delivery.id).catch(() => null)) ?? []).filter((f) => f.r === i.rule), mine = all.filter((f) => { const prop = emptyProperty(f); return prop ? !props.size || props.has(prop) : !f.g || ids.has(f.g) })
  if (mine.length) return mine
  return i.prints.flatMap((p) => (p.k === 'problem' ? [{ r: p.rule, s: i.severity, g: p.g, c: p.c, n: p.n, m: p.m }] : []))
}

/** Elements an issue keeps of its empty fields: more than this and an example of each is enough. */
const MAX_WRITTEN = 2000
/**
 * The checker gives one example of each empty field; the round knows them all.
 * Written in the issue, the next version can say whether these were filled in,
 * and not only whether somebody has that field empty.
 */
function withAll<T extends Pick<Issue, 'elements'> & { origin: NonNullable<Issue['origin']> }>(x: T, i: ReviewItem, input: ReviewInput): T {
  const fields = i.prints.filter((p) => p.k === 'problem' && !!emptyProperty({ m: p.m })) as ProblemPrint[]
  if (!fields.length || fields.length < i.prints.length || !fields.every((p) => p.ids?.length)) return x
  const all = new Map(x.elements.map((e) => [e.g, e])), known = new Map(input.round.items.flatMap((l) => (l.rule === i.rule ? l.some ?? [] : []).map((e) => [e.g, e] as const)))
  // The example of the checker may be one that somebody else has.
  const ids = new Set(fields.flatMap((p) => p.ids!)), elements = [...ids].map((g) => { const e = known.get(g); return all.get(g) ?? { g, ...(e?.c ? { c: e.c } : {}), ...(e?.n ? { n: e.n } : {}) } })
  return elements.length > MAX_WRITTEN ? x : { ...x, elements, origin: { ...x.origin, all: true } }
}

/** Makes the issue, or gives the one there is to that person, and writes the line. Both or none. */
export async function assign(i: ReviewItem, input: ReviewInput, by: string, o: { who: string; due?: string; title: string; description?: string }): Promise<Result> {
  const { project: p, delivery: d } = input, who = o.who.trim(), at = new Date().toISOString()
  const found = i.about === 'problems' ? await findingsOf(i, input) : []
  let issue: Issue | null = null, was: Issue | undefined
  const ok = await changeIssues((l, next) => {
    issue = null; was = undefined
    const cause = i.about === 'cause' ? originOf(input.clashes!, partOf(i, input)) : null, pairs = new Set(cause?.pairs)
    // Another tab may have made it a moment ago.
    const have = l.find((x) => x.projectId === p.id && isOpen(x) && (cause ? x.clash?.pairs.length === cause.pairs.length && x.clash.pairs.every((y) => pairs.has(y)) : x.origin?.rule === i.rule && x.origin?.deliveryId === d.id && found.every((f) => !f.g || x.elements.some((e) => e.g === f.g)) && !!found[0]?.g))
    if (have) { was = have; issue = patchIssue(have, { assignee: who, ...(o.due ? { due: o.due } : {}) }, by, at); return { issues: l.map((x) => (x === have ? issue! : x)) } }
    const base = { title: o.title, auto: true as const, assignee: who, ...(o.due ? { due: o.due } : {}), ...(o.description ? { description: o.description } : {}) }
    issue = newIssue(cause ? { ...base, projectId: p.id, elements: elementsOf(input.clashes!, partOf(i, input)), clash: cause, type: 'Clash' } : { ...base, ...withAll(fromRule(p, d, i.rule!, found), i, input) }, next(), by, at)
    return { issues: issue ? [...l, issue] : l }
  })
  const mine = issue as Issue | null, before = was as Issue | undefined
  if (!ok || !mine) return null
  const made = await decide([{ ...draft(i, input, by), what: 'assign', issue: mine.guid }]), undoing: NonNullable<Extract<Back, { log: string }>['issue']> = before ? { guid: mine.guid, made: false, who, was: { assignee: before.assignee, due: before.due } } : { guid: mine.guid, made: true, who }
  if (!made) { await putBack(undoing, by); return null }
  return { id: i.id, what: 'assign', back: { log: made[0].id, issue: undoing }, who, n: mine.n, ...(o.due ? { day: o.due } : {}) }
}
/** Nobody has touched it since it was made: it can go as if it had never been. */
export const untouched = (i: Issue): boolean => !i.comments.length && !i.said?.length && i.status === 'open' && i.events.length <= 1
/** One that somebody has worked on or answered since is not thrown away: it stays, closed, with what was said in it. */
async function putBack(x: NonNullable<Extract<Back, { log: string }>['issue']>, by: string): Promise<boolean> {
  return changeIssues((l) => ({
    // Given to somebody else since, in another tab: that is another decision, and undoing this one does not touch it.
    issues: l.some((i) => i.guid === x.guid && i.assignee !== x.who) ? l : x.made ? l.flatMap((i) => (i.guid !== x.guid ? [i] : untouched(i) ? [] : [patchIssue(i, { status: 'closed' }, by)])) : l.map((i) => (i.guid === x.guid ? patchIssue(i, { assignee: x.was.assignee, due: x.was.due }, by) : i)),
  }))
}

/** Closes, opens again or leaves an issue. False also when there is a newer version: it is decided there. */
export async function settleIssue(i: ReviewItem, input: ReviewInput, what: 'close' | 'reopen' | 'keep', say: (p: IssueProposal) => string): Promise<Result> {
  const p = input.round.proposals.find((x) => x.guid === i.issue!.guid)
  if (!p || !(await settle(input.round, input.delivery.label, [p], what === 'close' ? 'resolved' : what === 'reopen' ? 'reopened' : 'kept', say))) return null
  return { id: i.id, what, back: { proposal: { ...p, done: { what: what === 'close' ? 'resolved' : what === 'reopen' ? 'reopened' : 'kept', by: loadPerson(), at: new Date().toISOString() } } }, n: i.issue!.n }
}

export async function takeBack(b: Back, input: ReviewInput): Promise<boolean> {
  const by = loadPerson()
  if ('proposal' in b) return undoProposal(input.round, input.delivery.label, b.proposal)
  if (!(await undoDecision(b.log, by))) return false
  return b.issue ? putBack(b.issue, by) : true
}
/** What was decided some time ago, from the list: its line, and the issue it made. */
export async function backOf(i: ReviewItem, input: ReviewInput): Promise<Back | null> {
  if (!i.done) return null
  if (i.about === 'issue') { const p = input.round.proposals.find((x) => x.guid === i.issue!.guid); return p?.done ? { proposal: p } : null }
  const line = input.decisions.find((d) => d.id === i.done!.decision)
  if (!line) return null
  const issue = line.what === 'assign' && line.issue ? (await allIssues()).find((x) => x.guid === line.issue) : undefined
  return { log: line.id, ...(issue && issue.created >= new Date(Date.parse(line.at) - 5000).toISOString() ? { issue: { guid: issue.guid, made: true as const, who: issue.assignee } } : {}) }
}

// ── What is proposed ──────────────────────────────────────────────────────────

/** The last reasons that were given for the same: the same rule, or a group of clashes between the same two. The newest first and each once. A reason for something else is only noise. */
export function reasonsOf(log: readonly Decision[], same: (d: Decision) => boolean, first?: string, most = 3): string[] {
  const out = first ? [first] : []
  for (const d of [...log].reverse()) if (out.length < most && d.what === 'accept' && d.why && !out.includes(d.why) && same(d)) out.push(d.why)
  return out
}

/** Was it about the same thing as this? */
export function sameThing(i: ReviewItem, input: ReviewInput): (d: Decision) => boolean {
  const cause = i.about === 'cause' ? input.clashes?.causes[i.cause!] : undefined, family = cause && input.clashes ? familyOf(cause, input.clashes) : ''
  // Without its storey: the same pipes through the same walls, one floor up.
  const bare = (f: string): string => f.split('|').slice(0, 2).join('|')
  return (d) => (i.rule ? d.group?.kind === 'rule' ? d.group.rule === i.rule : d.prints.length > 0 && d.prints.every((p) => p.k === 'problem' && p.rule === i.rule) : d.group?.kind === 'cause' && !!family && bare(d.group.family) === bare(family))
}

/** It takes this many to say that somebody has the most of a discipline: after the first one it says nothing. */
const ENOUGH = 3
/** Who could take it, and why: who had the same the last time, or who has the most of this discipline. A tie is nobody. */
export function suggestFor(i: ReviewItem, input: ReviewInput): { who: string; why: 'same-rule' | 'same-discipline' } | null {
  const mine = input.issues.filter((x) => x.projectId === input.project.id && x.assignee), stream = streamOf(input.delivery)
  const kind = i.about === 'cause' ? input.clashes!.causes[i.cause!].classes.map((c) => c.toUpperCase()).sort().join() : ''
  const same = mine.filter((x) => (i.about === 'cause' ? !!x.clash && [...new Set(x.elements.map((e) => (e.c ?? '').toUpperCase()))].sort().join() === [...new Set(kind.split(','))].join() : x.origin?.rule === i.rule && (!isRequirement(i.rule!) || (x.origin?.stream ?? '') === stream)))
  const last = [...same].sort((a, b) => b.created.localeCompare(a.created) || b.n - a.n)[0]
  if (last) return { who: last.assignee, why: 'same-rule' }
  const [a, b] = people(mine.filter((x) => (i.about === 'cause' ? !!x.clash : x.origin && (x.origin.stream ?? '') === stream)))
  return a && a.list.length >= ENOUGH && a.list.length > (b?.list.length ?? 0) ? { who: a.who, why: 'same-discipline' } : null
}
export const samePerson = (a: string, b: string): boolean => personKey(a) === personKey(b)

/** The picture of what was on the screen, added when it is ready: nobody waits for it. */
export async function addPicture(guid: string, url: string, ids: readonly string[]): Promise<void> {
  const id = crypto.randomUUID()
  await changeIssues((l) => ({ issues: l.map((i) => (i.guid === guid ? addView(i, { guid: id, componentGuids: ids.filter(Boolean).slice(0, 200) }, undefined) : i)), pictures: l.some((i) => i.guid === guid) ? { [id]: url } : {} }))
}
