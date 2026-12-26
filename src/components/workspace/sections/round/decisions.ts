// What a person decides in a round, written where it belongs: in the issue,
// with the evidence, and next to the proposal, so the round remembers it. Both
// are read again at that moment: another tab may have been faster.

import { addComment, addView, patchIssue, type Issue } from '../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { latestIn, streamOf } from '../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { decide, markDone } from '../../../../lib/workspace/round/issues'
import { changeRound, getRound, getShots } from '../../../../lib/workspace/round/store'
import type { IssueProposal, Round } from '../../../../lib/workspace/round/types'

/** The same id for the same picture, so attaching it twice changes nothing. BCF wants the shape of a UUID. */
export function pictureGuid(key: string): string {
  let out = ''
  for (let k = 0; k < 4; k++) { let h = 0x811c9dc5 ^ (k * 0x9e3779b1); for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0; out += h.toString(16).padStart(8, '0') }
  return `${out.slice(0, 8)}-${out.slice(8, 12)}-4${out.slice(13, 16)}-8${out.slice(17, 20)}-${out.slice(20, 32)}`
}
export const shotKey = (roundId: string, guid: string, side: 'before' | 'after'): string => `${roundId}:${guid}:${side}`

interface Evidence { views: Array<{ guid: string; ids: string[] }>; pictures: Record<string, string> }
function evidence(p: IssueProposal, shots: Readonly<Record<string, string>>): Evidence {
  const out: Evidence = { views: [], pictures: {} }
  for (const side of ['before', 'after'] as const) {
    const key = p.shots?.[side], url = key && shots[key]
    if (!key || !url) continue
    const guid = pictureGuid(key)
    out.views.push({ guid, ids: (side === 'before' ? p.before : p.now).slice(0, 200) }); out.pictures[guid] = url
  }
  return out
}
const withViews = (i: Issue, e: Evidence, at: string): Issue => e.views.reduce((x, v) => (x.viewpoints.some((w) => w.guid === v.guid) ? x : addView(x, { guid: v.guid, componentGuids: v.ids }, undefined, at)), i)

/** A person without a name. What a round did by itself is signed with the version. */
const SOMEBODY = '-'
export const byItself = (p: IssueProposal, label: string): boolean => p.done?.by === label

/** The version that came after this one's, if any: what fails today is said there, and decided there. */
function overtaken(round: Round): boolean {
  const p = loadProjects().find((x) => x.id === round.projectId), d = p?.deliveries.find((x) => x.id === round.id)
  return !!p && !!d && latestIn(p, streamOf(d))?.id !== d.id
}

/** False = not saved, nothing changed. 'taken': the same, because another tab had just decided one of them. `say`: the comment, in the person's language. */
export async function settle(round: Round, label: string, list: readonly IssueProposal[], what: 'resolved' | 'reopened' | 'kept', say: (p: IssueProposal) => string): Promise<boolean | 'taken'> {
  // Another tab may have added a version while this one was being looked at.
  if (overtaken(round)) return false
  const seen = new Map(list.map((p) => [p.guid, p.done?.at])), taken = (r: Round | null): boolean => !!r?.proposals.some((p) => seen.has(p.guid) && !!p.done && p.done.at !== seen.get(p.guid))
  if (taken(await getRound(round.id).catch(() => null))) return 'taken'
  const by = loadPerson(), at = new Date().toISOString(), mine = new Map(list.map((p) => [p.guid, p]))
  if (what !== 'kept') {
    const shots = what === 'resolved' ? await getShots(list.flatMap((p) => [p.shots?.before, p.shots?.after].filter((k): k is string => !!k))) : {}
    const pictures: Record<string, string> = {}
    const ok = await changeIssues((l) => ({
      issues: l.map((i) => {
        const p = mine.get(i.guid), next = p ? decide(i, p, what, by, label, at) : i
        if (!p || next === i) return i
        const e = evidence(p, shots)
        Object.assign(pictures, e.pictures)
        return addComment(withViews(next, e, at), say(p), by || label, at, e.views[e.views.length - 1]?.guid)
      }),
      pictures,
    }))
    if (!ok) return false
  }
  return changeRound(round.id, (r) => markDone(r, mine.keys(), what, by || SOMEBODY, at))
}

/** A person takes it back: their word, not the round's, so no round changes it alone again. */
export async function undo(round: Round, label: string, p: IssueProposal): Promise<boolean> {
  const by = loadPerson() || label, was = p.done?.what, to = was === 'resolved' ? 'open' as const : was === 'reopened' ? 'resolved' as const : null
  if (to && !(await changeIssues((l) => ({ issues: l.map((i) => (i.guid === p.guid && i.status !== 'closed' ? patchIssue(i, { status: to }, by) : i)) })))) return false
  // One that opened by itself and is put back stays decided; the rest are asked again.
  return changeRound(round.id, (r) => (was === 'reopened' ? markDone(r, [p.guid], 'kept', by) : { ...r, proposals: r.proposals.map((x) => { if (x.guid !== p.guid) return x; const { done: _, ...rest } = x; return rest }) }))
}

/** Pictures that arrive after the decision still go with the issue. */
export async function attach(p: IssueProposal): Promise<void> {
  const shots = await getShots([p.shots?.before, p.shots?.after].filter((k): k is string => !!k)), e = evidence(p, shots), at = new Date().toISOString()
  if (e.views.length) await changeIssues((l) => ({ issues: l.map((i) => (i.guid === p.guid && i.status === 'resolved' ? withViews(i, e, at) : i)), pictures: e.pictures }))
}
