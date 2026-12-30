// ─── What came back ──────────────────────────────────────────────────────────
// Pure, but for keepAnswers(). A message is understood against the issues of
// this device and shown whole before anything is kept. Keeping it writes what
// a person says next to the issue, and that is all: only the next version, or
// somebody here, says that a problem is solved.

import type { Said } from '../decide/types'
import { isOpen, joinSaid, type Issue } from '../issues/model'
import { changeIssues } from '../issues/store'
import { inStream, streamOf, type Delivery, type Project } from '../projects/model'
import { readCodes, type AnswerCode, type What } from './answer-code'
import { issueMark, mark } from './mark'
import { personKey } from './send'
import { DICT } from './strings'
import { isTheirs, saidNow } from './talk'

export interface AnswerLine {
  n: number
  /** Its number in the message, when here it has another one. */
  asked?: number
  said: Said
  /**
   * `new` can be kept; `had` was kept already; `older`, there is a later answer
   * here; `closed`, the issue is not open any more; `gone`, there is no such issue here.
   */
  state: 'new' | 'had' | 'older' | 'closed' | 'gone'
  issue?: Issue
  /** In the name of somebody else here. */
  other?: string
  /** The line that people read says another thing than the code: somebody wrote over it. As it is written. */
  reads?: string
}
export interface AnswerGroup {
  /** Null: that project is not on this device. */
  project: Project | null
  who: string
  at: string
  /** The versions it answers. `later`: the one that came after, if any. `delivery`: absent when it is not here any more. */
  versions: Array<{ label: string; delivery?: Delivery; later?: string }>
  lines: AnswerLine[]
}
export type Understood = { ok: true; groups: AnswerGroup[]; damaged: number } | { ok: false; why: 'empty' | 'too-long' | 'none' | 'damaged' }

const WORDS: ReadonlyArray<readonly [What, readonly string[]]> = [
  ['done', ['Done', 'Hecho', 'Fet', 'Fait', 'Erledigt', 'Fatto', 'Feito', '完了', '已完成', 'เสร็จแล้ว']],
  ['not-mine', ['Not mine', ...DICT['Not mine']]], ['question', ['We need to talk', ...DICT['We need to talk']]],
]
/** What the lines "#3 title: Not mine. note" say to who reads them, by number. */
export function readable(message: string): Map<number, Array<{ what: What; word: string }>> {
  const out = new Map<number, Array<{ what: What; word: string }>>()
  for (const m of message.matchAll(/^[ \t>|]*#(\d+) (.*)$/gm)) {
    let last = -1, got: { what: What; word: string } | null = null
    for (const [what, words] of WORDS) for (const word of words) { const at = m[2].lastIndexOf(`: ${word}`), next = m[2][at + 2 + word.length]; if (at > last && (next === undefined || /[.\s]/.test(next))) { last = at; got = { what, word } } }
    if (got) out.set(Number(m[1]), [...out.get(Number(m[1])) ?? [], got])
  }
  return out
}

/** Everything the message says, item by item, whether it can be kept or not. */
export function understand(message: string, o: { projects: readonly Project[]; issues: readonly Issue[]; now?: number }): Understood {
  const r = readCodes(message)
  if (!r.ok) return r
  const by = new Map<string, AnswerCode[]>()
  for (const c of r.codes) { const k = `${c.project}|${personKey(c.who)}`; by.set(k, [...by.get(k) ?? [], c]) }
  const text = readable(message), groups = [...by.values()].map((codes) => groupOf(codes.sort((a, b) => b.at - a.at), o))
  // A mail carries the ones before it: it is only another thing when no line says the same as the code.
  const check = (l: AnswerLine): AnswerLine => { const says = text.get(l.asked ?? l.n); return says?.length && !says.some((x) => x.what === l.said.what) ? { ...l, reads: says[0].word } : l }
  return { ok: true, damaged: r.damaged, groups: groups.map((g) => ({ ...g, lines: g.lines.map(check) })) }
}

/** `codes`: of one person about one project, the last one first: a mail carries the ones before it. */
function groupOf(codes: readonly AnswerCode[], o: { projects: readonly Project[]; issues: readonly Issue[]; now?: number }): AnswerGroup {
  const { project: m, who } = codes[0], project = o.projects.find((p) => mark(p.id) === m) ?? null, mine = project ? o.issues.filter((i) => i.projectId === project.id) : []
  const lines: AnswerLine[] = [], seen = new Set<string>(), versions = new Map<string, AnswerGroup['versions'][number]>()
  for (const c of codes) for (const x of c.items) {
    const key = `${x.n}|${x.g}`
    if (seen.has(key)) continue
    seen.add(key)
    const v = c.versions[x.v], delivery = project?.deliveries.find((d) => mark(d.id) === v.d), chain = delivery && project ? inStream(project, streamOf(delivery)) : [], last = chain[chain.length - 1]
    if (!versions.has(v.d)) versions.set(v.d, { label: delivery?.label ?? v.label, ...(delivery ? { delivery, ...(last && last.id !== delivery.id ? { later: last.label } : {}) } : {}) })
    // The clock of a phone can be wrong: nobody answers in the future.
    const at = new Date(Math.min(c.at, o.now ?? Date.now())).toISOString(), said: Said = { id: `a${mark([m, key, personKey(who), x.what, x.note ?? '', v.d, c.at].join('|'))}`, at, by: who, what: x.what, label: delivery?.label ?? v.label, deliveryId: delivery?.id ?? '', ...(x.note ? { note: x.note } : {}) }
    // The number as well: two copies of a project can have given it to different issues.
    const issue = mine.find((i) => i.n === x.n && issueMark(i.guid) === x.g) ?? mine.find((i) => issueMark(i.guid) === x.g)
    lines.push({ n: issue?.n ?? x.n, ...(issue && issue.n !== x.n ? { asked: x.n } : {}), said, ...(issue ? { issue } : {}), ...(issue?.assignee && personKey(issue.assignee) !== personKey(who) ? { other: issue.assignee } : {}), state: stateOf(issue, said) })
  }
  return { project, who, at: new Date(Math.min(codes[0].at, o.now ?? Date.now())).toISOString(), versions: [...versions.values()], lines: lines.sort((a, b) => a.n - b.n) }
}

const same = (a: Said, b: Said): boolean => a.what === b.what && (a.note ?? '') === (b.note ?? '') && a.deliveryId === b.deliveryId && personKey(a.by) === personKey(b.by)
function stateOf(issue: Issue | undefined, s: Said): AnswerLine['state'] {
  if (!issue) return 'gone'
  const had = issue.said ?? [], mine = had.filter((x) => personKey(x.by) === personKey(s.by)), last = mine[mine.length - 1]
  // The whole list copied again with one answer more says the first ones again: that is not news.
  if (had.some((x) => x.id === s.id) || (last && same(last, s))) return 'had'
  if (!isOpen(issue)) return 'closed'
  return last && last.at > s.at ? 'older' : 'new'
}

/** What is chosen without being asked. */
export const isNews = (l: AnswerLine): boolean => l.state === 'new' && !l.reads
/** Only what a check found can be looked for again: of what somebody wrote by hand, no version ever says a word. */
export const nextTells = (i: Pick<Issue, 'origin' | 'clash' | 'lost'>): boolean => !!(i.origin || i.clash || i.lost?.length)
/** An issue that is not here has nowhere to keep it. */
export const canKeep = (l: AnswerLine): boolean => !!l.issue && l.state !== 'had'

/** False when there was no room to write it. It touches nothing of the issue but what was said about it. */
export const keepAnswers = (lines: readonly AnswerLine[], now = new Date().toISOString()): Promise<boolean> => {
  const by = new Map(lines.flatMap((l) => (canKeep(l) ? [[l.issue!.guid, { ...l.said, kept: now }] as const] : [])))
  return changeIssues((list) => ({ issues: list.map((i) => { const s = by.get(i.guid); return s ? { ...i, said: joinSaid(i.said, [s]) } : i }) }))
}

// ── For the other screens ─────────────────────────────────────────────────────

export interface CameBack { issue: Issue; /** The last thing the person who has it said; nobody has it, the last thing that was said. */ said: Said; /** A version of its discipline came after: the review of that one tells whether it is so. */ checked: boolean }
/** The answers that came in for the open issues of a project, the last one first. They say what a person says, not what is true. */
export function answersOf(p: Project, issues: readonly Issue[]): CameBack[] {
  return issues.flatMap((issue): CameBack[] => {
    const said = issue.projectId === p.id && isOpen(issue) ? saidNow(issue) : null
    // What somebody else said when it was theirs is not an answer of who has it now.
    if (!said || (issue.assignee && !isTheirs(issue, said))) return []
    const d = p.deliveries.find((x) => x.id === said.deliveryId), chain = d ? inStream(p, streamOf(d)) : []
    return [{ issue, said, checked: !!d && chain[chain.length - 1]?.id !== d.id }]
  }).sort((a, b) => b.said.at.localeCompare(a.said.at) || a.issue.n - b.issue.n)
}
