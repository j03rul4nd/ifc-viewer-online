// What a person decides, written where it belongs, and how to take it back.
// Nothing here moves the screen: it says if it was saved, and what to undo.

import { liveOf, partsOf } from '../../../../../lib/workspace/decide/line'
import { decide, decisionsOf, undoDecisions } from '../../../../../lib/workspace/decide/log'
import { familyOf, printOfClash } from '../../../../../lib/workspace/decide/print'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import { whoFor, type Who } from '../../../../../lib/workspace/decide/who'
import type { Decision, ProblemPrint, ReviewAction, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { addView, fromRule, isOpen, newIssue, patchIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { allIssues, changeIssues } from '../../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { emptyProperty, streamOf, type StoredIssue } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import type { ClashCause } from '../../../../../lib/workspace/round-clash/types'
import { personKey } from '../../../../../lib/workspace/round-send/send'
import { lastStatus } from '../../../../../lib/workspace/round/issues'
import type { IssueProposal } from '../../../../../lib/workspace/round/types'
import { elementsOf, originOf } from '../clash/view'
import { settle, undo as undoProposal } from '../decisions'

/** Made for this: it goes. If not, whose it was. */
type Given = { guid: string; made: true; who: string } | { guid: string; made: false; who: string; was: Pick<Issue, 'assignee' | 'due'> }
/** How to leave it as it was. */
export type Back = { lines: Array<{ log: string; issue?: Given; /** Issues that accepting it closed. */ closed?: string[] }> } | { proposal: IssueProposal }
/** `ids`: the decisions it was about, one or several at once. */
export interface Done { ids: string[]; what: ReviewAction; back: Back; /** To whom, until when. */ who?: string; day?: string; /** The issue, when it is one. */ n?: number }
/** `null`: it was not saved, and nothing changed. 'taken': nothing changed either, because it had just been decided in another tab. */
export type Result = Done | null

const groupOf = (i: ReviewItem, input: ReviewInput): Decision['group'] => {
  if (i.about === 'cause') { const c = input.clashes!.causes[i.cause!]; return { kind: 'cause', family: familyOf(c, input.clashes!), cause: c.kind } }
  return i.rule ? { kind: 'rule', rule: i.rule } : undefined
}
const draft = (i: ReviewItem, input: ReviewInput, by: string): Omit<Parameters<typeof decide>[0][number], 'what'> => {
  const { delivery: d } = input, group = groupOf(i, input)
  return { projectId: input.project.id, stream: streamOf(d), deliveryId: d.id, label: d.label, by, prints: i.prints, ...(group ? { group } : {}) }
}

const put = async (l: readonly ReviewItem[], input: ReviewInput, by: string, x: { what: 'accept'; why: string } | { what: 'later'; day?: string }): Promise<Result> => {
  const made = await decide(l.map((i) => ({ ...draft(i, input, by), ...x })))
  if (!made) return null
  // One line for each, or several when it is very big: any of them takes back the others.
  const first = made.filter((d) => partsOf(d.id)[0] === d.id), closed = x.what === 'accept' ? await nobodysJob(l, input.project.id, by, made[0].at) : []
  return { ids: l.map((i) => i.id), what: x.what, back: { lines: first.map((d, k) => ({ log: d.id, ...(k === 0 && closed.length ? { closed } : {}) })) } }
}
/**
 * Another tab had just given this same thing to somebody. The last word is the one
 * that counts, and it is accepted: nobody is asked for it any more.
 */
async function nobodysJob(l: readonly ReviewItem[], projectId: string, by: string, at: string): Promise<string[]> {
  const mine = new Set(l.flatMap((i) => i.prints.map((p) => JSON.stringify(p)))), prints = new Map<string, string[]>()
  for (const d of liveOf(await decisionsOf(projectId))) if (d.what === 'assign' && d.issue && d.at < at) prints.set(d.issue, [...(prints.get(d.issue) ?? []), ...d.prints.map((p) => JSON.stringify(p))])
  const done = new Set([...prints].flatMap(([guid, x]) => (x.length && x.every((p) => mine.has(p)) ? [guid] : [])))
  if (!done.size) return []
  let closed: string[] = []
  const ok = await changeIssues((all) => { closed = all.flatMap((i) => (done.has(i.guid) && isOpen(i) ? [i.guid] : [])); return { issues: all.map((i) => (closed.includes(i.guid) ? patchIssue(i, { status: 'closed' }, by, at) : i)) } })
  return ok ? closed : []
}
/** All of them with one reason, or none. */
export const accept = (l: readonly ReviewItem[], input: ReviewInput, by: string, why: string): Promise<Result> => put(l, input, by, { what: 'accept', why: why.trim() })
/** `day` absent: until the next version. */
export const later = async (l: readonly ReviewItem[], input: ReviewInput, by: string, day?: string): Promise<Result> => { const x = await put(l, input, by, { what: 'later', ...(day ? { day } : {}) }); return x && { ...x, ...(day ? { day } : {}) } }

/** Only the crossings that are in this decision: the others of its cause may be accepted. */
export function partOf(i: ReviewItem, input: ReviewInput): ClashCause {
  const run = input.clashes!, cause = run.causes[i.cause!]
  if (cause.clashes.length === i.size) return cause
  const mine = new Set(i.prints.map((p) => JSON.stringify(p))), clashes = cause.clashes.filter((k) => mine.has(JSON.stringify(printOfClash(run, k))))
  return clashes.length ? { ...cause, clashes, show: clashes.includes(cause.show) ? cause.show : clashes[0] } : cause
}
/** The findings this decision is about, as they were checked; from its prints when the list is not here any more. */
function findingsOf(i: ReviewItem, of: readonly StoredIssue[]): StoredIssue[] {
  const ids = new Set(i.prints.flatMap((p) => (p.k === 'problem' && p.g) || [])), props = new Set(i.prints.flatMap((p) => (p.k === 'problem' && emptyProperty({ m: `${p.m}` })) || []))
  const mine = of.filter((f) => { if (f.r !== i.rule) return false; const prop = emptyProperty(f); return prop ? !props.size || props.has(prop) : !f.g || ids.has(f.g) })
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

export interface ToGive { i: ReviewItem; title: string; description?: string }
/** One issue for each, or the one there is, given to that person, and its line. All of them or none. */
export async function assign(l: readonly ToGive[], input: ReviewInput, by: string, o: { who: string; due?: string }): Promise<Result> {
  const { project: p, delivery: d } = input, who = o.who.trim(), at = new Date().toISOString()
  const all = l.some((x) => x.i.about === 'problems') ? (await getFindings(d.id).catch(() => null)) ?? [] : [], found = l.map(({ i }) => (i.about === 'problems' ? findingsOf(i, all) : []))
  let given: Array<{ now: Issue; was?: Issue }> = []
  const ok = await changeIssues((there, next) => {
    given = []
    let now = [...there]
    for (const [k, { i, title, description }] of l.entries()) {
      const cause = i.about === 'cause' ? originOf(input.clashes!, partOf(i, input)) : null, pairs = new Set(cause?.pairs)
      // Another tab may have made it a moment ago.
      const have = there.find((x) => x.projectId === p.id && isOpen(x) && (cause ? x.clash?.pairs.length === cause.pairs.length && x.clash.pairs.every((y) => pairs.has(y)) : x.origin?.rule === i.rule && x.origin?.deliveryId === d.id && found[k].every((f) => !f.g || x.elements.some((e) => e.g === f.g)) && !!found[k][0]?.g))
      if (have) { const mine = patchIssue(have, { assignee: who, ...(o.due ? { due: o.due } : {}) }, by, at); given.push({ now: mine, was: have }); now = now.map((x) => (x.guid === have.guid ? mine : x)); continue }
      const base = { title, auto: true as const, assignee: who, ...(o.due ? { due: o.due } : {}), ...(description ? { description } : {}) }
      const made = i.about === 'built' ? newIssue({ ...base, projectId: p.id, model: streamOf(d), elements: i.els.map((e) => ({ g: e.g, ...(e.n ? { n: e.n } : {}), ...(e.c ? { c: e.c } : {}) })) }, next(), by, at) : newIssue(cause ? { ...base, projectId: p.id, elements: elementsOf(input.clashes!, partOf(i, input)), clash: cause, type: 'Clash' } : { ...base, ...withAll(fromRule(p, d, i.rule!, found[k]), i, input) }, next(), by, at)
      if (!made) { given = []; return { issues: [...there] } }
      given.push({ now: made }); now.push(made)
    }
    return { issues: now }
  })
  if (!ok || !given.length) return null
  const undoing = given.map(({ now, was }): Given => (was ? { guid: now.guid, made: false, who, was: { assignee: was.assignee, due: was.due } } : { guid: now.guid, made: true, who }))
  const made = await decide(l.map(({ i }, k) => ({ ...draft(i, input, by), what: 'assign' as const, issue: given[k].now.guid })))
  if (!made) { await putBack(undoing, by); return null }
  const lines = made.filter((x) => partsOf(x.id)[0] === x.id).map((x, k) => ({ log: x.id, issue: undoing[k] }))
  return { ids: l.map((x) => x.i.id), what: 'assign', back: { lines }, who, ...(given.length === 1 ? { n: given[0].now.n } : {}), ...(o.due ? { day: o.due } : {}) }
}
/** Nobody has touched it since it was made: it can go as if it had never been. */
export const untouched = (i: Issue): boolean => !i.comments.length && !i.said?.length && i.status === 'open' && i.events.length <= 1
/** One that somebody has worked on or answered since is not thrown away: it stays, closed, with what was said in it. */
async function putBack(all: readonly Given[], by: string): Promise<boolean> {
  return changeIssues((l) => ({
    issues: all.reduce<Issue[]>((now, x) => now.flatMap((i) => {
      // Given to somebody else since, in another tab: that is another decision, and undoing this one does not touch it.
      if (i.guid !== x.guid || i.assignee !== x.who) return [i]
      return !x.made ? [patchIssue(i, { assignee: x.was.assignee, due: x.was.due }, by)] : untouched(i) ? [] : [patchIssue(i, { status: 'closed' }, by)]
    }), [...l]),
  }))
}

/** Closes, opens again or leaves an issue. False also when there is a newer version: it is decided there. */
export async function settleIssue(i: ReviewItem, input: ReviewInput, what: 'close' | 'reopen' | 'keep', say: (p: IssueProposal) => string): Promise<Result | 'taken'> {
  const p = input.round.proposals.find((x) => x.guid === i.issue!.guid)
  const ok = !!p && await settle(input.round, input.delivery.label, [p], what === 'close' ? 'resolved' : what === 'reopen' ? 'reopened' : 'kept', say)
  if (!p || ok !== true) return ok === 'taken' ? ok : null
  return { ids: [i.id], what, back: { proposal: { ...p, done: { what: what === 'close' ? 'resolved' : what === 'reopen' ? 'reopened' : 'kept', by: loadPerson(), at: new Date().toISOString() } } }, n: i.issue!.n }
}

export async function takeBack(b: Back, input: ReviewInput): Promise<boolean> {
  const by = loadPerson()
  if ('proposal' in b) return undoProposal(input.round, input.delivery.label, b.proposal)
  if (!(await undoDecisions(b.lines.map((x) => x.log), by))) return false
  const given = b.lines.flatMap((x) => x.issue ?? []), closed = new Set(b.lines.flatMap((x) => x.closed ?? []))
  if (closed.size && !(await changeIssues((l) => ({ issues: l.map((i) => (closed.has(i.guid) && i.status === 'closed' ? patchIssue(i, { status: 'open' }, by) : i)) })))) return false
  return given.length ? putBack(given, by) : true
}
/** What was decided some time ago, also in another version: its line, and the issue it made. */
export async function backOfLine(line: Decision): Promise<Back> {
  if (line.what === 'accept') {
    // What it closed has the very hour of the line.
    const closed = (await allIssues()).flatMap((i) => (i.projectId === line.projectId && i.status === 'closed' && lastStatus(i)?.at === line.at ? [i.guid] : []))
    return { lines: [{ log: line.id, ...(closed.length ? { closed } : {}) }] }
  }
  const issue = line.what === 'assign' && line.issue ? (await allIssues()).find((x) => x.guid === line.issue) : undefined
  return { lines: [{ log: line.id, ...(issue && issue.created >= new Date(Date.parse(line.at) - 5000).toISOString() ? { issue: { guid: issue.guid, made: true as const, who: issue.assignee } } : {}) }] }
}
export async function backOf(i: ReviewItem, input: ReviewInput): Promise<Back | null> {
  if (!i.done) return null
  if (i.about === 'issue') { const p = input.round.proposals.find((x) => x.guid === i.issue!.guid); return p?.done ? { proposal: p } : null }
  const line = input.decisions.find((d) => d.id === i.done!.decision)
  return line ? backOfLine(line) : null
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

/** Who could take it. `issues`: the ones of now: right after giving one, the review has not been read again yet. */
export const suggestFor = (i: ReviewItem, input: ReviewInput, issues: readonly Issue[] = input.issues): Who | null =>
  // Who had this very one is told apart: "another one like this" would be of itself.
  whoFor({ issues: i.shut ? issues.filter((x) => x.guid !== i.shut!.guid) : issues, project: input.project, stream: streamOf(input.delivery), what: i.about === 'cause' ? { prints: i.prints } : { rule: i.rule! } })
export const samePerson = (a: string, b: string): boolean => personKey(a) === personKey(b)

/** The picture of what was on the screen, added when it is ready: nobody waits for it. */
export async function addPicture(guid: string, url: string, ids: readonly string[]): Promise<void> {
  const id = crypto.randomUUID()
  await changeIssues((l) => ({ issues: l.map((i) => (i.guid === guid ? addView(i, { guid: id, componentGuids: ids.filter(Boolean).slice(0, 200) }, undefined) : i)), pictures: l.some((i) => i.guid === guid) ? { [id]: url } : {} }))
}
